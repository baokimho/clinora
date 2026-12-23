import { useCallback, useEffect, useLayoutEffect, useRef, type MutableRefObject } from 'react'
import { useThree } from '@react-three/fiber'
import { Box3, Group, Mesh, PerspectiveCamera, Texture, Vector3, type Material, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { assetUrl, isDisplayed, layers, sharedPlacements, type LayerId, type LayerStates } from './layers'

export type View = 'front' | 'back' | 'left' | 'right'
export type CameraAction = View | 'reset' | 'in' | 'out' | 'pan-left' | 'pan-right' | 'pan-up' | 'pan-down'

const directions: Record<View, [number, number, number]> = {
  front: [0, 0, 1], back: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0],
}

function surfaceMaterials(model: Object3D) {
  const materials = new Set<Material>()
  model.traverse(object => {
    if (object instanceof Mesh) {
      for (const material of [object.material].flat()) materials.add(material)
    }
  })
  return materials
}

function disposeModel(model: Object3D) {
  const geometries = new Set<Mesh['geometry']>()
  const textures = new Set<Texture>()
  model.removeFromParent()
  model.traverse(object => {
    if (object instanceof Mesh) geometries.add(object.geometry)
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of surfaceMaterials(model)) {
    for (const value of Object.values(material)) {
      if (value instanceof Texture) textures.add(value)
    }
    material.dispose()
  }
  const bitmaps = new Set<ImageBitmap>()
  for (const texture of textures) {
    texture.dispose()
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) bitmaps.add(texture.image)
  }
  for (const bitmap of bitmaps) bitmap.close()
}

type LoadCallback = (id: LayerId, attempt: number, state: 'ready' | 'error') => void
type BoundsCallback = (id: LayerId, box: Box3 | null) => void

function LayerAsset({ id, layerStates, onLoad, onBounds }: {
  id: LayerId
  layerStates: LayerStates
  onLoad: LoadCallback
  onBounds: BoundsCallback
}) {
  const { gl, invalidate } = useThree()
  const host = useRef<Group>(null)
  const applyLayer = useRef<(() => void) | null>(null)
  const state = layerStates[id]
  const current = useRef(layerStates)
  const { attempt, opacity, visible } = state

  useLayoutEffect(() => {
    current.current = layerStates
    applyLayer.current?.()
  }, [layerStates])

  useEffect(() => {
    const group = host.current
    if (!group) return
    const controller = new AbortController()
    let owned: Object3D | undefined
    const load = async () => {
      // StrictMode's rehearsal cleans up before the fetch starts.
      await Promise.resolve()
      if (controller.signal.aborted) return
      try {
        const response = await fetch(assetUrl(id), { signal: controller.signal })
        if (!response.ok) throw new Error('Layer request failed')
        const bytes = await response.arrayBuffer()
        if (controller.signal.aborted) return
        const asset = await new GLTFLoader().parseAsync(bytes, '/atlas-assets/')
        if (controller.signal.aborted) {
          disposeModel(asset.scene)
          return
        }
        owned = asset.scene
        const box = new Box3().setFromObject(owned)
        if (box.isEmpty()) throw new Error('Layer has no renderable bounds')
        const materials = Array.from(surfaceMaterials(owned), material => ({
          material, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite,
        }))
        const shared = sharedPlacements.flatMap(({ name, owners }) => {
          const placement = owners.some(owner => owner === id) && owned?.getObjectByName(name)
          return placement ? [{ placement, owners }] : []
        })
        applyLayer.current = () => {
          const alpha = current.current[id].opacity / 100
          for (const original of materials) {
            const { material } = original
            material.opacity = original.opacity * alpha
            material.depthWrite = alpha === 1 && original.depthWrite
            const transparent = alpha < 1 || original.transparent
            if (material.transparent !== transparent) {
              material.transparent = transparent
              material.needsUpdate = true
            }
          }
          for (const { placement, owners } of shared) {
            // One visible copy, using the highest active opacity. Ties follow the verified owner order.
            const winner = owners.reduce<LayerId | undefined>((best, owner) => {
              const candidate = current.current[owner]
              return isDisplayed(candidate) && (!best || candidate.opacity > current.current[best].opacity) ? owner : best
            }, undefined)
            placement.visible = winner === id
          }
          if (import.meta.env.DEV && shared.length) {
            gl.domElement.setAttribute(`data-${id}-shared`, String(shared.filter(({ placement }) => placement.visible).length))
          }
          invalidate()
        }
        group.add(owned)
        applyLayer.current()
        onBounds(id, box)
        if (import.meta.env.DEV) {
          let triangles = 0
          owned.traverse(object => {
            if (object instanceof Mesh) {
              triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3
            }
          })
          gl.domElement.setAttribute(`data-${id}-triangles`, String(triangles))
        }
        onLoad(id, attempt, 'ready')
      } catch {
        if (owned) {
          disposeModel(owned)
          owned = undefined
          onBounds(id, null)
        }
        if (!controller.signal.aborted) onLoad(id, attempt, 'error')
      }
    }
    void load()
    return () => {
      controller.abort()
      applyLayer.current = null
      gl.domElement.removeAttribute(`data-${id}-triangles`)
      gl.domElement.removeAttribute(`data-${id}-shared`)
      if (owned) {
        disposeModel(owned)
        onBounds(id, null)
      }
    }
  }, [attempt, gl, id, invalidate, onBounds, onLoad])

  return <group ref={host} visible={state.status === 'ready' && visible && opacity > 0} />
}

type SceneProps = {
  navigation: MutableRefObject<((action: CameraAction) => void) | null>
  layerStates: LayerStates
  onLoad: LoadCallback
  onContextLost: () => void
}

export function AtlasScene({ navigation, layerStates, onLoad, onContextLost }: SceneProps) {
  const { camera: currentCamera, gl, invalidate } = useThree()
  const camera = currentCamera as PerspectiveCamera
  const layerBounds = useRef(new Map<LayerId, Box3>())
  const fitBounds = useRef<Box3 | null>(null)
  const onBounds = useCallback<BoundsCallback>((id, box) => {
    const first = fitBounds.current === null
    if (box) layerBounds.current.set(id, box)
    else layerBounds.current.delete(id)
    const defaults = new Box3()
    for (const layer of layers) {
      const bounds = layerBounds.current.get(layer.id)
      if (layer.defaultVisible && bounds) defaults.union(bounds)
    }
    fitBounds.current = defaults.isEmpty() ? layerBounds.current.values().next().value ?? null : defaults
    if (first && box) navigation.current?.('reset')
  }, [navigation])


  useLayoutEffect(() => {
    const canvas = gl.domElement
    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = false
    controls.minDistance = 0.08
    controls.maxDistance = 12
    let view: View = 'front'
    const changed = () => {
      if (import.meta.env.DEV) {
        canvas.dataset.camera = camera.position.toArray().join(',')
        canvas.dataset.target = controls.target.toArray().join(',')
      }
      invalidate()
    }
    const lost = (event: Event) => {
      event.preventDefault()
      onContextLost()
    }
    controls.addEventListener('change', changed)
    canvas.addEventListener('webglcontextlost', lost)

    const frame = () => {
      if (!fitBounds.current) return
      const center = fitBounds.current.getCenter(new Vector3())
      const half = fitBounds.current.getSize(new Vector3()).multiplyScalar(0.5)
      const vertical = camera.fov * Math.PI / 360
      const horizontal = Math.atan(Math.tan(vertical) * camera.aspect)
      const side = view === 'left' || view === 'right'
      const width = side ? half.z : half.x
      const depth = side ? half.x : half.z
      const distance = 1.22 * Math.max(half.y / Math.tan(vertical), width / Math.tan(horizontal)) + depth
      controls.target.copy(center)
      camera.position.copy(center).addScaledVector(new Vector3(...directions[view]), distance)
      controls.update()
      changed()
    }
    navigation.current = action => {
      if (!fitBounds.current) return
      if (action === 'reset' || action in directions) {
        view = action === 'reset' ? 'front' : action as View
        frame()
        return
      }
      const offset = camera.position.clone().sub(controls.target)
      if (action === 'in' || action === 'out') {
        const distance = Math.max(controls.minDistance, Math.min(
          controls.maxDistance, offset.length() * (action === 'in' ? 0.8 : 1.25),
        ))
        camera.position.copy(controls.target).add(offset.setLength(distance))
      } else {
        const horizontal = action === 'pan-left' || action === 'pan-right'
        const direction = new Vector3().setFromMatrixColumn(camera.matrixWorld, horizontal ? 0 : 1)
        const sign = action === 'pan-left' || action === 'pan-down' ? -1 : 1
        direction.multiplyScalar(sign * offset.length() * 0.055)
        controls.target.add(direction)
        camera.position.add(direction)
      }
      controls.update()
      changed()
    }
    return () => {
      canvas.removeEventListener('webglcontextlost', lost)
      controls.removeEventListener('change', changed)
      controls.dispose()
      navigation.current = null
    }
  }, [camera, gl, invalidate, navigation, onContextLost])

  return (
    <>
      <hemisphereLight args={['#fcfdff', '#8f929d', 2.1]} />
      <directionalLight position={[2, 4, 3]} intensity={2.35} color="#fff5e5" />
      <directionalLight position={[-3, 1, -2]} intensity={1.25} color="#d8e8ff" />
      {layers.map(({ id, revision }) => layerStates[id].status !== 'idle' && (
        <LayerAsset key={revision} id={id} layerStates={layerStates} onLoad={onLoad} onBounds={onBounds} />
      ))}
    </>
  )
}
