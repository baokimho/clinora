import { useCallback, useEffect, useLayoutEffect, useRef, type MutableRefObject } from 'react'
import { useThree } from '@react-three/fiber'
import { Box3, Group, MathUtils, Mesh, PerspectiveCamera, Spherical, Texture, Vector3, type Material, type Object3D } from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  assetResources, assetUrl, cardiovascularResources, isDisplayed, layers, sharedPlacements,
  type AssetResource, type CardiovascularLayerId, type LayerId, type LayerStates,
} from './layers'

export type View = 'front' | 'back' | 'left' | 'right'
export type CameraAction = View | 'reset' | 'in' | 'out' | 'pan-left' | 'pan-right' | 'pan-up' | 'pan-down'

export type CameraPose = {
  position: [number, number, number]
  target: [number, number, number]
  orientation: [number, number, number, number]
}
export type CameraNavigation = {
  move: (action: CameraAction) => void
  focus: (id: LayerId, front?: boolean) => void
  focusLayers: (ids: readonly LayerId[]) => void
  capture: () => CameraPose
  restore: (pose: CameraPose) => void
}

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

function disposeModels(models: readonly Object3D[]) {
  const geometries = new Set<Mesh['geometry']>()
  const materials = new Set<Material>()
  for (const model of models) {
    model.removeFromParent()
    model.traverse(object => {
      if (object instanceof Mesh) geometries.add(object.geometry)
    })
    for (const material of surfaceMaterials(model)) materials.add(material)
  }
  for (const geometry of geometries) geometry.dispose()
  const textures = new Set<Texture>()
  for (const material of materials) {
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

type NetworkMembership = { asset_sha256: string; groups: Record<'arteries' | 'veins', number[]> }

function membershipFrom(value: unknown): NetworkMembership {
  if (!value || typeof value !== 'object' || !('asset_sha256' in value) || !('groups' in value)) {
    throw new Error('Cardiovascular group mapping is invalid')
  }
  const groups = value.groups
  if (!groups || typeof groups !== 'object' || !('arteries' in groups) || !('veins' in groups)) {
    throw new Error('Cardiovascular group mapping is incomplete')
  }
  const arteries = groups.arteries
  const veins = groups.veins
  const validIndices = (indices: unknown): indices is number[] =>
    Array.isArray(indices) && indices.every(index => Number.isInteger(index) && index >= 0 && index < 414)
  if (typeof value.asset_sha256 !== 'string' || !validIndices(arteries) || !validIndices(veins) ||
    arteries.length !== 283 || veins.length !== 131 ||
    new Set(arteries).size !== arteries.length || new Set(veins).size !== veins.length ||
    arteries.some(index => veins.includes(index)) ||
    new Set([...arteries, ...veins]).size !== 414) {
    throw new Error('Cardiovascular group mapping failed integrity checks')
  }
  return { asset_sha256: value.asset_sha256, groups: { arteries, veins } }
}

function cloneGroupMaterials(model: Object3D) {
  const clones = new Map<Material, Material>()
  model.traverse(object => {
    if (!(object instanceof Mesh)) return
    const clone = (material: Material) => {
      let result = clones.get(material)
      if (!result) {
        result = material.clone()
        clones.set(material, result)
      }
      return result
    }
    object.material = Array.isArray(object.material) ? object.material.map(clone) : clone(object.material)
  })
}

function groupViews(asset: GLTF, resource: AssetResource, membership?: NetworkMembership) {
  const roots = new Map<LayerId, Group>(resource.layerIds.map(id => [id, new Group()]))
  if (!membership) {
    if (resource.layerIds.length !== 1) throw new Error('Shared asset lacks group membership')
    roots.get(resource.layerIds[0])!.add(asset.scene)
    return roots
  }
  if (membership.asset_sha256 !== cardiovascularResources['vascular-network'].revision) {
    throw new Error('Cardiovascular group mapping targets a different asset revision')
  }
  const nodeGroups = new Map<number, CardiovascularLayerId>()
  for (const id of ['arteries', 'veins'] as const) {
    for (const index of membership.groups[id]) {
      if (nodeGroups.has(index)) throw new Error('Cardiovascular group mappings overlap')
      nodeGroups.set(index, id)
    }
  }
  const counts = new Map<CardiovascularLayerId, number>([['arteries', 0], ['veins', 0]])
  try {
    for (const placement of asset.scene.children) {
      const nodeIndex = asset.parser.associations.get(placement)?.nodes
      const groupId = typeof nodeIndex === 'number' ? nodeGroups.get(nodeIndex) : undefined
      if (!groupId) throw new Error('Vascular asset contains an unmapped placement')
      const clone = placement.clone(true)
      cloneGroupMaterials(clone)
      roots.get(groupId)!.add(clone)
      counts.set(groupId, counts.get(groupId)! + 1)
    }
    if (counts.get('arteries') !== 283 || counts.get('veins') !== 131) {
      throw new Error('Vascular asset placement counts differ from the approved mapping')
    }
  } catch (error) {
    disposeModels([asset.scene, ...roots.values()])
    throw error
  }
  return roots
}

function LayerAsset({ resource, layerStates, onLoad, onBounds }: {
  resource: AssetResource
  layerStates: LayerStates
  onLoad: LoadCallback
  onBounds: BoundsCallback
}) {
  const { gl, invalidate } = useThree()
  const host = useRef<Group>(null)
  const applyLayer = useRef<(() => void) | null>(null)
  const current = useRef(layerStates)
  const owner = useRef<{
    status: 'idle' | 'loading' | 'ready' | 'error'
    controller?: AbortController
    models: Object3D[]
    roots: Map<LayerId, Group>
  }>({ status: 'idle', models: [], roots: new Map() })
  const requestKey = resource.layerIds.map(id =>
    `${id}:${layerStates[id].status}:${layerStates[id].attempt}`).join('|')

  useLayoutEffect(() => {
    current.current = layerStates
    if (owner.current.status === 'ready') {
      applyLayer.current?.()
      for (const id of resource.layerIds) {
        const state = layerStates[id]
        if (state.status === 'loading') onLoad(id, state.attempt, 'ready')
      }
    }
  }, [layerStates])

  useEffect(() => {
    if (!resource.layerIds.some(id => layerStates[id].status === 'loading') ||
      owner.current.status === 'loading' || owner.current.status === 'ready') return
    const group = host.current
    if (!group) return
    const controller = new AbortController()
    owner.current.status = 'loading'
    owner.current.controller = controller
    const load = async () => {
      await Promise.resolve()
      if (controller.signal.aborted) return
      let decoded: GLTF | undefined
      try {
        const [response, membershipResponse] = await Promise.all([
          fetch(assetUrl(resource.id), { signal: controller.signal }),
          resource.membershipUrl
            ? fetch(resource.membershipUrl, { signal: controller.signal })
            : Promise.resolve(undefined),
        ])
        if (!response.ok) throw new Error('Layer request failed')
        let membership: NetworkMembership | undefined
        if (resource.membershipUrl) {
          if (!membershipResponse?.ok) throw new Error('Cardiovascular group mapping failed to load')
          membership = membershipFrom(await membershipResponse.json())
        }
        const bytes = await response.arrayBuffer()
        if (controller.signal.aborted) return
        decoded = await new GLTFLoader().parseAsync(bytes, '/atlas-assets/')
        if (controller.signal.aborted) {
          disposeModels([decoded.scene])
          return
        }
        const roots = groupViews(decoded, resource, membership)
        const models = [decoded.scene, ...roots.values()]
        owner.current.models = models
        owner.current.roots = roots
        for (const [id, root] of roots) {
          group.add(root)
          const box = new Box3().setFromObject(root)
          if (box.isEmpty()) throw new Error(`Layer group has no renderable bounds: ${id}`)
          onBounds(id, box)
        }
        const materials = new Map<LayerId, Array<{
          material: Material; opacity: number; transparent: boolean; depthWrite: boolean
        }>>()
        for (const [id, root] of roots) {
          materials.set(id, Array.from(surfaceMaterials(root), material => ({
            material, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite,
          })))
        }
        const shared = resource.layerIds.flatMap(id => sharedPlacements.flatMap(({ name, owners }) => {
          const placement = owners.some(ownerId => ownerId === id) && roots.get(id)?.getObjectByName(name)
          return placement ? [{ id, placement, owners }] : []
        }))
        applyLayer.current = () => {
          for (const [id, root] of roots) {
            const state = current.current[id]
            const alpha = state.opacity / 100
            root.visible = isDisplayed(state)
            for (const original of materials.get(id) ?? []) {
              const { material } = original
              material.opacity = original.opacity * alpha
              material.depthWrite = alpha === 1 && original.depthWrite
              const transparent = alpha < 1 || original.transparent
              if (material.transparent !== transparent) {
                material.transparent = transparent
                material.needsUpdate = true
              }
            }
          }
          for (const { id, placement, owners } of shared) {
            // One visible copy, using the highest active opacity. Ties follow the verified owner order.
            const winner = owners.reduce<LayerId | undefined>((best, owner) => {
              const candidate = current.current[owner]
              return isDisplayed(candidate) && (!best || candidate.opacity > current.current[best].opacity) ? owner : best
            }, undefined)
            placement.visible = winner === id
          }
          if (import.meta.env.DEV) {
            for (const id of resource.layerIds) {
              const idShared = shared.filter(item => item.id === id)
              if (idShared.length) {
                gl.domElement.setAttribute(`data-${id}-shared`, String(idShared.filter(({ placement }) => placement.visible).length))
              }
            }
          }
          invalidate()
        }
        for (const id of resource.layerIds) {
          if (import.meta.env.DEV) {
            let triangles = 0
            const root = roots.get(id)
            root?.traverse(object => {
              if (object instanceof Mesh) {
                triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3
              }
            })
            gl.domElement.setAttribute(`data-${id}-triangles`, String(triangles))
            const placements = resource.membershipUrl ? root?.children.length : root?.children[0]?.children.length
            gl.domElement.setAttribute(`data-${id}-placements`, String(placements ?? 0))
          }
        }
        owner.current.status = 'ready'
        applyLayer.current()
        for (const id of resource.layerIds) {
          const state = current.current[id]
          if (state.status === 'loading') onLoad(id, state.attempt, 'ready')
        }
      } catch {
        if (owner.current.models.length) {
          disposeModels(owner.current.models)
          owner.current.models = []
          owner.current.roots.clear()
        }
        for (const id of resource.layerIds) onBounds(id, null)
        if (!controller.signal.aborted) {
          owner.current.status = 'error'
          for (const id of resource.layerIds) {
            const state = current.current[id]
            if (state.status === 'loading') onLoad(id, state.attempt, 'error')
          }
        }
      }
    }
    void load()
  }, [gl, invalidate, layerStates, onBounds, onLoad, requestKey, resource])

  useEffect(() => () => {
    owner.current.controller?.abort()
    owner.current.status = 'idle'
    applyLayer.current = null
    for (const id of resource.layerIds) {
      gl.domElement.removeAttribute(`data-${id}-triangles`)
      gl.domElement.removeAttribute(`data-${id}-placements`)
      gl.domElement.removeAttribute(`data-${id}-shared`)
      onBounds(id, null)
    }
    if (owner.current.models.length) {
      disposeModels(owner.current.models)
      owner.current.models = []
      owner.current.roots.clear()
    }
  }, [gl, onBounds, resource])

  return <group ref={host} />
}

type SceneProps = {
  navigation: MutableRefObject<CameraNavigation | null>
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
    if (first && box) navigation.current?.move('reset')
  }, [navigation])

  useLayoutEffect(() => {
    const canvas = gl.domElement
    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = false
    controls.zoomToCursor = true
    controls.minDistance = 0.08
    controls.maxDistance = 12
    let animation = 0
    let resize = 0
    let pristine = true

    const changed = () => {
      if (import.meta.env.DEV) {
        canvas.dataset.camera = camera.position.toArray().join(',')
        canvas.dataset.target = controls.target.toArray().join(',')
        canvas.dataset.orientation = camera.quaternion.toArray().join(',')
      }
      invalidate()
    }
    const stop = () => {
      cancelAnimationFrame(animation)
      animation = 0
      if (import.meta.env.DEV) delete canvas.dataset.transitioning
    }
    const manual = () => { pristine = false; stop() }
    const lost = (event: Event) => { event.preventDefault(); onContextLost() }
    const apply = (position: Vector3, target: Vector3, orientation?: [number, number, number, number]) => {
      camera.position.copy(position)
      controls.target.copy(target)
      controls.update()
      if (orientation) camera.quaternion.fromArray(orientation)
      changed()
    }
    const transition = (
      position: Vector3,
      target: Vector3,
      animate: boolean,
      orientation?: [number, number, number, number],
    ) => {
      stop()
      if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        apply(position, target, orientation)
        return
      }
      const origin = controls.target.clone()
      const from = new Spherical().setFromVector3(camera.position.clone().sub(origin))
      const to = new Spherical().setFromVector3(position.clone().sub(target))
      const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta))
      const start = performance.now()
      if (import.meta.env.DEV) canvas.dataset.transitioning = 'true'
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / 360)
        if (progress === 1) { stop(); apply(position, target, orientation); return }
        const eased = progress * progress * (3 - 2 * progress)
        const center = origin.clone().lerp(target, eased)
        const radius = from.radius + (to.radius - from.radius) * eased
        const offset = new Vector3().setFromSphericalCoords(
          radius, from.phi + (to.phi - from.phi) * eased, from.theta + turn * eased,
        )
        apply(center.clone().add(offset), center)
        animation = requestAnimationFrame(step)
      }
      animation = requestAnimationFrame(step)
    }

    const frame = (box: Box3 | null | undefined, direction: Vector3, animate: boolean) => {
      if (!box) return
      direction.normalize()
      const center = box.getCenter(new Vector3())
      const right = new Vector3().crossVectors(camera.up, direction).normalize()
      const up = new Vector3().crossVectors(direction, right)
      const tangent = Math.tan(camera.fov * Math.PI / 360) / camera.zoom
      const corners = [box.min.x, box.max.x].flatMap(x => [box.min.y, box.max.y].flatMap(y =>
        [box.min.z, box.max.z].map(z => new Vector3(x, y, z).sub(center))))
      const distance = MathUtils.clamp(Math.max(...corners.map(corner =>
        corner.dot(direction) + Math.max(camera.near * 4, 1.20 * Math.max(
          Math.abs(corner.dot(up)) / tangent,
          Math.abs(corner.dot(right)) / (tangent * camera.aspect),
        )))), controls.minDistance, controls.maxDistance)
      if (import.meta.env.DEV) canvas.dataset.frameBounds = [...box.min.toArray(), ...box.max.toArray()].join(',')
      transition(center.clone().addScaledVector(direction, distance), center, animate)
    }
    const resizeDefault = () => {
      cancelAnimationFrame(resize)
      resize = requestAnimationFrame(() => {
        if (pristine) frame(fitBounds.current, new Vector3(...directions.front), false)
      })
    }
    controls.addEventListener('change', changed)
    controls.addEventListener('start', manual)
    canvas.addEventListener('webglcontextlost', lost)
    window.addEventListener('resize', resizeDefault)

    navigation.current = {
      capture: () => ({
        position: camera.position.toArray(),
        target: controls.target.toArray(),
        orientation: [camera.quaternion.x, camera.quaternion.y, camera.quaternion.z, camera.quaternion.w],
      }),
      restore: pose => {
        pristine = false
        transition(new Vector3(...pose.position), new Vector3(...pose.target), true, pose.orientation)
      },
      focus: (id, front) => {
        pristine = false
        const direction = front ? new Vector3(...directions.front) : camera.position.clone().sub(controls.target)
        frame(layerBounds.current.get(id), direction, true)
      },
      focusLayers: ids => {
        const bounds = new Box3()
        for (const id of ids) {
          const layer = layerBounds.current.get(id)
          if (layer) bounds.union(layer)
        }
        if (bounds.isEmpty()) return
        pristine = false
        frame(bounds, camera.position.clone().sub(controls.target), true)
      },
      move: action => {
        if (!fitBounds.current) return
        if (action === 'reset' || action in directions) {
          pristine = action === 'reset'
          const direction = directions[action === 'reset' ? 'front' : action as View]
          frame(fitBounds.current, new Vector3(...direction), action !== 'reset')
          return
        }
        manual()
        const offset = camera.position.clone().sub(controls.target)
        if (action === 'in' || action === 'out') {
          const distance = MathUtils.clamp(offset.length() * (action === 'in' ? 0.8 : 1.25),
            controls.minDistance, controls.maxDistance)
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
      },
    }
    return () => {
      stop()
      cancelAnimationFrame(resize)
      window.removeEventListener('resize', resizeDefault)
      canvas.removeEventListener('webglcontextlost', lost)
      controls.removeEventListener('start', manual)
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
      {assetResources.map(resource => resource.layerIds.some(id => layerStates[id].status !== 'idle') && (
        <LayerAsset key={resource.revision} resource={resource} layerStates={layerStates}
          onLoad={onLoad} onBounds={onBounds} />
      ))}
    </>
  )
}
