import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { Box3, Color, Group, MathUtils, Mesh, PerspectiveCamera, Spherical, Texture, Vector3, type Material, type Object3D } from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  assetResources, assetUrl, cardiovascularResources, isDisplayed, layers, sharedPlacements,
  type AssetResource, type CardiovascularLayerId, type LayerId, type LayerStates,
} from './layers'
import {
  placementId, selectionProbePlacements, targetForPlacement,
  type PlacementReference, type SelectionTarget,
} from './selection'

export type View = 'front' | 'back' | 'left' | 'right'
export type CameraAction = View | 'reset' | 'in' | 'out' | 'pan-left' | 'pan-right' | 'pan-up' | 'pan-down'

export type CameraPose = {
  position: [number, number, number]
  target: [number, number, number]
  orientation: [number, number, number, number]
}
export type CameraNavigation = {
  move: (action: CameraAction, isolatedLayers?: readonly LayerId[]) => void
  focus: (id: LayerId, front?: boolean) => void
  focusLayers: (ids: readonly LayerId[]) => void
  focusBounds: (bounds: Box3) => void
  capture: () => CameraPose
  restore: (pose: CameraPose) => void
}

export type ActiveSelection = { target: SelectionTarget; previousCamera?: CameraPose }

type RuntimePlacement = {
  reference: PlacementReference
  object: Object3D
  meshes: Mesh[]
  bounds: Box3
}

type PlacementRegistryCallback = (revision: string, placements: readonly RuntimePlacement[] | null) => void

const directions: Record<View, [number, number, number]> = {
  front: [0, 0, 1], back: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0],
}

const clickMovementLimit = 2
const opaquePickThreshold = 0.75
const highlightColor = new Color('#4d88f5')
const vesselHighlightColor = new Color('#37c7a8')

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

function isObjectVisible(object: Object3D) {
  for (let current: Object3D | null = object; current; current = current.parent) {
    if (!current.visible) return false
  }
  return true
}

function setMaterialOpacity(material: Material, state: {
  opacity: number; transparent: boolean; depthWrite: boolean
}, alpha: number) {
  material.opacity = state.opacity * alpha
  material.depthWrite = alpha === 1 && state.depthWrite
  const transparent = alpha < 1 || state.transparent
  if (material.transparent !== transparent) {
    material.transparent = transparent
    material.needsUpdate = true
  }
}

function highlightMaterial(material: Material, vascular: boolean) {
  const clone = material.clone()
  const accent = vascular ? vesselHighlightColor : highlightColor
  if ('color' in clone && clone.color instanceof Color) clone.color.lerp(accent, vascular ? 0.78 : 0.58)
  if ('emissive' in clone && clone.emissive instanceof Color) {
    clone.emissive.lerp(accent, 0.74)
    if ('emissiveIntensity' in clone && typeof clone.emissiveIntensity === 'number') {
      clone.emissiveIntensity = Math.max(clone.emissiveIntensity, vascular ? 0.42 : 0.3)
    }
  }
  return clone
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

function groupViews(asset: GLTF, resource: AssetResource, roots: ReadonlyMap<LayerId, Group>,
  membership?: NetworkMembership) {
  const clones = new Map<LayerId, Map<number, Object3D>>(
    resource.layerIds.map(id => [id, new Map<number, Object3D>()]),
  )
  if (!membership) {
    if (resource.layerIds.length !== 1) throw new Error('Shared asset lacks group membership')
    roots.get(resource.layerIds[0])!.add(asset.scene)
    return clones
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
  for (const placement of asset.scene.children) {
    const nodeIndex = asset.parser.associations.get(placement)?.nodes
    const groupId = typeof nodeIndex === 'number' ? nodeGroups.get(nodeIndex) : undefined
    if (typeof nodeIndex !== 'number' || !groupId) throw new Error('Vascular asset contains an unmapped placement')
    const groupClones = clones.get(groupId)!
    if (groupClones.has(nodeIndex)) throw new Error('Vascular asset repeats a mapped node')
    const clone = placement.clone(true)
    roots.get(groupId)!.add(clone)
    cloneGroupMaterials(clone)
    groupClones.set(nodeIndex, clone)
    counts.set(groupId, counts.get(groupId)! + 1)
  }
  if (counts.get('arteries') !== 283 || counts.get('veins') !== 131) {
    throw new Error('Vascular asset placement counts differ from the approved mapping')
  }
  return clones
}

function createRuntimePlacements(
  asset: GLTF,
  resource: AssetResource,
  clones: ReadonlyMap<LayerId, ReadonlyMap<number, Object3D>>,
): RuntimePlacement[] {
  const entries = new Map<string, RuntimePlacement>()
  const addMesh = (layerId: LayerId, nodeIndex: number, root: Object3D, mesh: Mesh) => {
    const reference: PlacementReference = {
      assetRevision: resource.revision,
      mappingRevision: resource.mappingRevision,
      layerId,
      nodeIndex,
    }
    const key = placementId(reference)
    let entry = entries.get(key)
    if (!entry) {
      entry = { reference, object: root, meshes: [], bounds: new Box3() }
      entries.set(key, entry)
    } else if (entry.reference.layerId !== layerId) {
      throw new Error('One GLB node was assigned to multiple logical layers')
    }
    if (!entry.meshes.includes(mesh)) entry.meshes.push(mesh)
  }

  for (const layerId of resource.layerIds) {
    const layerClones = clones.get(layerId)
    if (layerClones?.size) {
      for (const [nodeIndex, root] of layerClones) {
        root.traverse(object => {
          if (object instanceof Mesh) addMesh(layerId, nodeIndex, root, object)
        })
      }
      continue
    }

    asset.scene.traverse(object => {
      if (!(object instanceof Mesh)) return
      let current: Object3D | null = object
      while (current && current !== asset.scene) {
        const nodeIndex = asset.parser.associations.get(current)?.nodes
        if (typeof nodeIndex === 'number') {
          addMesh(layerId, nodeIndex, current, object)
          return
        }
        current = current.parent
      }
      throw new Error('Renderable GLB mesh has no source node association')
    })
  }

  asset.scene.updateMatrixWorld(true)
  for (const entry of entries.values()) {
    entry.object.updateWorldMatrix(true, true)
    entry.bounds.setFromObject(entry.object)
    if (entry.bounds.isEmpty()) throw new Error('Mapped placement has no world-space bounds')
  }
  return [...entries.values()]
}

function LayerAsset({ resource, layerStates, onLoad, onBounds, selection, registryVersion, onRegistry, onPick }: {
  resource: AssetResource
  layerStates: LayerStates
  onLoad: LoadCallback
  onBounds: BoundsCallback
  selection: ActiveSelection | null
  registryVersion: number
  onRegistry: PlacementRegistryCallback
  onPick: (event: ThreeEvent<MouseEvent>) => void
}) {
  const { gl, invalidate } = useThree()
  const host = useRef<Group>(null)
  const eventHosts = useRef(new Map<LayerId, Group>())
  const applyLayer = useRef<(() => void) | null>(null)
  const current = useRef(layerStates)
  const highlighted = useRef<Array<{ mesh: Mesh; original: Mesh['material']; clones: Material[] }>>([])
  const highlightedSources = useRef(new Map<Material, Material>())
  const materialStates = useRef(new Map<Material, {
    opacity: number; transparent: boolean; depthWrite: boolean
  }>())
  const owner = useRef<{
    status: 'idle' | 'loading' | 'ready' | 'error'
    controller?: AbortController
    models: Object3D[]
    roots: Map<LayerId, Group>
    placements: Map<string, RuntimePlacement>
  }>({ status: 'idle', models: [], roots: new Map(), placements: new Map() })
  const requestKey = resource.layerIds.map(id =>
    `${id}:${layerStates[id].status}:${layerStates[id].attempt}`).join('|')

  const clearHighlight = useCallback(() => {
    for (const { mesh, original, clones } of highlighted.current) {
      mesh.material = original
      for (const clone of clones) {
        highlightedSources.current.delete(clone)
        clone.dispose()
      }
    }
    highlighted.current = []
    if (import.meta.env.DEV) gl.domElement.setAttribute(`data-highlight-clones-${resource.id}`, '0')
    invalidate()
  }, [gl, invalidate, resource.id])

  const applyHighlight = (active: ActiveSelection | null) => {
    clearHighlight()
    if (!active) return
    for (const reference of active.target.placements) {
      if (reference.assetRevision !== resource.revision ||
        reference.mappingRevision !== resource.mappingRevision ||
        !resource.layerIds.includes(reference.layerId) ||
        !isDisplayed(current.current[reference.layerId])) continue
      const placement = owner.current.placements.get(placementId(reference))
      if (!placement) continue
      for (const mesh of placement.meshes) {
        if (!isObjectVisible(mesh)) continue
        const original = mesh.material
        const clones = [original].flat().map(material => {
          const clone = highlightMaterial(material, reference.layerId === 'arteries' || reference.layerId === 'veins')
          highlightedSources.current.set(clone, material)
          const alpha = current.current[reference.layerId].opacity / 100
          const state = materialStates.current.get(material)
          if (state) setMaterialOpacity(clone, state, alpha)
          return clone
        })
        mesh.material = Array.isArray(original) ? clones : clones[0]
        highlighted.current.push({ mesh, original, clones })
      }
    }
    if (import.meta.env.DEV) {
      const count = highlighted.current.reduce((total, item) => total + item.clones.length, 0)
      gl.domElement.setAttribute(`data-highlight-clones-${resource.id}`, String(count))
    }
    invalidate()
  }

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

  useLayoutEffect(() => {
    applyHighlight(selection)
    return clearHighlight
  }, [clearHighlight, layerStates, registryVersion, selection])

  useEffect(() => {
    if (!resource.layerIds.some(id => layerStates[id].status === 'loading') ||
      owner.current.status === 'loading' || owner.current.status === 'ready') return
    if (!host.current) return
    const eventGroups = new Map(resource.layerIds.map(id => [id, eventHosts.current.get(id)]))
    if ([...eventGroups.values()].some(group => !group)) return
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
        // The owner cleans up both the decoded asset and any partially grouped placements.
        const roots = new Map<LayerId, Group>(resource.layerIds.map(id => [id, new Group()]))
        owner.current.models = [decoded.scene, ...roots.values()]
        owner.current.roots = roots
        const clones = groupViews(decoded, resource, roots, membership)
        for (const [id, root] of roots) {
          eventGroups.get(id)!.add(root)
          const box = new Box3().setFromObject(root)
          if (box.isEmpty()) throw new Error(`Layer group has no renderable bounds: ${id}`)
          onBounds(id, box)
          for (const material of surfaceMaterials(root)) {
            materialStates.current.set(material, {
              opacity: material.opacity,
              transparent: material.transparent,
              depthWrite: material.depthWrite,
            })
          }
        }
        const placements = createRuntimePlacements(decoded, resource, clones)
        owner.current.placements = new Map(placements.map(placement => [
          placementId(placement.reference), placement,
        ]))
        onRegistry(resource.revision, placements)
        const shared = resource.layerIds.flatMap(id => sharedPlacements.flatMap(({ name, owners }) => {
          const placement = owners.some(ownerId => ownerId === id) && roots.get(id)?.getObjectByName(name)
          return placement ? [{ id, placement, owners }] : []
        }))
        applyLayer.current = () => {
          for (const [id, root] of roots) {
            const state = current.current[id]
            const alpha = state.opacity / 100
            root.visible = isDisplayed(state)
            root.traverse(object => {
              if (!(object instanceof Mesh)) return
              for (const currentMaterial of [object.material].flat()) {
                const source = highlightedSources.current.get(currentMaterial) ?? currentMaterial
                const materialState = materialStates.current.get(source)
                if (!materialState) continue
                setMaterialOpacity(source, materialState, alpha)
                if (currentMaterial !== source) setMaterialOpacity(currentMaterial, materialState, alpha)
              }
            })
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
          owner.current.placements.clear()
          onRegistry(resource.revision, null)
        } else if (decoded) disposeModels([decoded.scene])
        materialStates.current.clear()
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
  }, [gl, invalidate, layerStates, onBounds, onLoad, onRegistry, requestKey, resource])

  useEffect(() => () => {
    owner.current.controller?.abort()
    owner.current.status = 'idle'
    applyLayer.current = null
    clearHighlight()
    onRegistry(resource.revision, null)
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
      owner.current.placements.clear()
    }
    materialStates.current.clear()
  }, [clearHighlight, gl, onBounds, onRegistry, resource])

  return (
    <group ref={host}>
      {resource.layerIds.map(id => <group key={id}
        ref={group => {
          if (group) eventHosts.current.set(id, group)
          else eventHosts.current.delete(id)
        }}
        onClick={isDisplayed(layerStates[id]) ? onPick : undefined} />)}
    </group>
  )
}

type SceneProps = {
  navigation: MutableRefObject<CameraNavigation | null>
  layerStates: LayerStates
  onLoad: LoadCallback
  onContextLost: () => void
  selection: ActiveSelection | null
  onSelect: (selection: ActiveSelection | null) => void
}

export function AtlasScene({ navigation, layerStates, onLoad, onContextLost, selection, onSelect }: SceneProps) {
  const { camera: currentCamera, gl, invalidate } = useThree()
  const camera = currentCamera as PerspectiveCamera
  const layerBounds = useRef(new Map<LayerId, Box3>())
  const placements = useRef(new Map<string, RuntimePlacement>())
  const placementMeshes = useRef(new WeakMap<Mesh, RuntimePlacement>())
  const [registryVersion, setRegistryVersion] = useState(0)
  const fitBounds = useRef<Box3 | null>(null)
  const presentation = useRef({ selection, layerStates })
  const publishPickProbes = useCallback(() => {
    if (!import.meta.env.DEV) return
    camera.updateMatrixWorld(true)
    const probes = Object.fromEntries(Object.entries(selectionProbePlacements).flatMap(([name, reference]) => {
      const placement = placements.current.get(placementId(reference))
      if (!placement) return []
      const point = placement.bounds.getCenter(new Vector3()).project(camera)
      if (point.z < -1 || point.z > 1) return []
      return [[name, {
        x: (point.x + 1) * gl.domElement.clientWidth / 2,
        y: (1 - point.y) * gl.domElement.clientHeight / 2,
      }]]
    }))
    gl.domElement.dataset.selectionProbes = JSON.stringify(probes)
  }, [camera, gl])
  useLayoutEffect(() => {
    if (!import.meta.env.DEV) return
    if (selection) {
      gl.domElement.dataset.selectedTarget = selection.target.id
      gl.domElement.dataset.selectedLayer = selection.target.placements[0]?.layerId ?? ''
    } else {
      delete gl.domElement.dataset.selectedTarget
      delete gl.domElement.dataset.selectedLayer
    }
  }, [gl, selection])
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
  const onRegistry = useCallback<PlacementRegistryCallback>((revision, registered) => {
    for (const [key, placement] of placements.current) {
      if (placement.reference.assetRevision !== revision) continue
      for (const mesh of placement.meshes) placementMeshes.current.delete(mesh)
      placements.current.delete(key)
    }
    for (const placement of registered ?? []) {
      const key = placementId(placement.reference)
      placements.current.set(key, placement)
      for (const mesh of placement.meshes) placementMeshes.current.set(mesh, placement)
    }
    publishPickProbes()
    setRegistryVersion(value => value + 1)
  }, [publishPickProbes])

  const visibleSelectionBounds = useCallback((target: SelectionTarget, states: LayerStates) => {
    const bounds = new Box3()
    for (const reference of target.placements) {
      const placement = placements.current.get(placementId(reference))
      if (!placement || placement.reference.mappingRevision !== reference.mappingRevision ||
        placement.reference.layerId !== reference.layerId || !isDisplayed(states[reference.layerId])) continue
      for (const mesh of placement.meshes) {
        if (isObjectVisible(mesh)) bounds.union(new Box3().setFromObject(mesh))
      }
    }
    return bounds
  }, [])

  useLayoutEffect(() => {
    presentation.current = { selection, layerStates }
    if (selection && visibleSelectionBounds(selection.target, layerStates).isEmpty()) onSelect(null)
  }, [layerStates, onSelect, registryVersion, selection, visibleSelectionBounds])

  const onPick = useCallback((event: ThreeEvent<MouseEvent>) => {
    if (import.meta.env.DEV) gl.domElement.dataset.pickIntersections = String(event.intersections.length)
    if (event.delta > clickMovementLimit) return
    const intersections = event.intersections.filter(intersection => {
      if (!(intersection.object instanceof Mesh)) return false
      const placement = placementMeshes.current.get(intersection.object)
      return Boolean(placement && isDisplayed(layerStates[placement.reference.layerId]) &&
        isObjectVisible(intersection.object))
    })
    const opaque = intersections.find(intersection => {
      const placement = placementMeshes.current.get(intersection.object as Mesh)
      const mesh = intersection.object as Mesh
      const materials = [mesh.material].flat()
      const materialIndex = intersection.face?.materialIndex ?? 0
      return placement && (materials[materialIndex]?.opacity ?? 0) >= opaquePickThreshold
    })
    const hit = opaque ?? intersections[0]
    if (!hit || !(hit.object instanceof Mesh)) return
    const placement = placementMeshes.current.get(hit.object)
    if (!placement) return
    const target = targetForPlacement(placement.reference, placements.current)
    const bounds = visibleSelectionBounds(target, layerStates)
    if (bounds.isEmpty()) return
    event.stopPropagation()
    if (selection?.target.id !== target.id) {
      onSelect({
        target,
        previousCamera: selection?.previousCamera ?? navigation.current?.capture(),
      })
    }
    navigation.current?.focusBounds(bounds)
  }, [gl, layerStates, navigation, onSelect, selection, visibleSelectionBounds])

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
      publishPickProbes()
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
      duration = 360,
      arcClearance?: (direction: Vector3, center: Vector3, progress: number) => number,
    ) => {
      stop()
      if (camera.position.distanceToSquared(position) < 1e-10 &&
        controls.target.distanceToSquared(target) < 1e-10 &&
        (!orientation || camera.quaternion.toArray().every((value, index) =>
          Math.abs(value - orientation[index]) < 1e-8))) return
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
        const progress = Math.min(1, (now - start) / duration)
        if (progress === 1) { stop(); apply(position, target, orientation); return }
        const eased = progress * progress * (3 - 2 * progress)
        const center = origin.clone().lerp(target, eased)
        const offset = new Vector3().setFromSphericalCoords(
          1, from.phi + (to.phi - from.phi) * eased, from.theta + turn * eased,
        )
        const radius = Math.max(MathUtils.lerp(from.radius, to.radius, eased),
          arcClearance?.(offset, center, eased) ?? 0)
        offset.multiplyScalar(radius)
        apply(center.clone().add(offset), center)
        animation = requestAnimationFrame(step)
      }
      animation = requestAnimationFrame(step)
    }

    const frame = (
      box: Box3 | null | undefined,
      direction: Vector3,
      animate: boolean,
      fill = 1.2,
      duration = 360,
      contextual = false,
    ) => {
      if (!box || box.isEmpty()) return
      direction.normalize()
      const center = box.getCenter(new Vector3())
      const tangent = Math.tan(camera.fov * Math.PI / 360) / camera.zoom
      const corners = [box.min.x, box.max.x].flatMap(x => [box.min.y, box.max.y].flatMap(y =>
        [box.min.z, box.max.z].map(z => new Vector3(x, y, z))))
      // The canvas already excludes the layer panel. Wrapped controls can extend over its edges.
      const stage = canvas.closest('.stage')
      const viewport = canvas.getBoundingClientRect()
      const top = stage?.querySelector('.stage-top')?.getBoundingClientRect().bottom ?? viewport.top
      const bottom = stage?.querySelector('.stage-bottom')?.getBoundingClientRect().top ?? viewport.bottom
      const occlusion = Math.max(0, top - viewport.top, viewport.bottom - bottom)
      const usableHeight = contextual && viewport.height > 0 ? Math.max(.15, 1 - 2 * occlusion / viewport.height) : 1
      const fitDistance = (axis: Vector3, aim: Vector3, padding: number) => {
        const right = new Vector3().crossVectors(camera.up, axis).normalize()
        const up = new Vector3().crossVectors(axis, right)
        const relative = new Vector3()
        return Math.max(...corners.map(corner => {
          relative.subVectors(corner, aim)
          return relative.dot(axis) + Math.max(camera.near * 4, padding * Math.max(
            Math.abs(relative.dot(up)) / (tangent * usableHeight),
            Math.abs(relative.dot(right)) / (tangent * camera.aspect),
          ))
        }))
      }
      const currentOffset = camera.position.clone().sub(controls.target)
      const currentDistance = currentOffset.length()
      const centered = center.distanceTo(controls.target) <= box.getSize(new Vector3()).length() * .01
      // Retain intentional zoom relative to the current view, within the fit limits of the new view.
      const zoom = contextual && centered
        ? currentDistance / Math.max(controls.minDistance, fitDistance(currentOffset.normalize(), center, fill)) : 1
      const destination = fitDistance(direction, center, fill) * zoom
      const distance = MathUtils.clamp(
        contextual ? Math.max(destination, fitDistance(direction, center, 1.09)) : destination,
        controls.minDistance, controls.maxDistance,
      )
      if (import.meta.env.DEV) canvas.dataset.frameBounds = [...box.min.toArray(), ...box.max.toArray()].join(',')
      transition(center.clone().addScaledVector(direction, distance), center, animate, undefined, duration,
        contextual ? (axis, aim, progress) => Math.min(controls.maxDistance, Math.max(
          fitDistance(axis, aim, 0),
          // Ease in from a manually cropped view without cutting through the target.
          fitDistance(axis, aim, 1.09) * Math.min(1, progress * 4),
        )) : undefined)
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
      focusBounds: bounds => {
        if (bounds.isEmpty()) return
        pristine = false
        frame(bounds, camera.position.clone().sub(controls.target), true, 1.54, 400)
      },
      move: (action, isolatedLayers = []) => {
        if (action === 'reset') {
          pristine = true
          frame(fitBounds.current, new Vector3(...directions.front), false)
          return
        }
        if (action in directions) {
          pristine = false
          const direction = new Vector3(...directions[action as View])
          const { selection, layerStates } = presentation.current
          const selected = selection && visibleSelectionBounds(selection.target, layerStates)
          if (selected && !selected.isEmpty()) {
            frame(selected, direction, true, 1.54, 360, true)
            return
          }
          const isolated = new Box3()
          for (const id of isolatedLayers) {
            const layer = layerBounds.current.get(id)
            if (layer && isDisplayed(layerStates[id])) isolated.union(layer)
          }
          if (!isolated.isEmpty()) frame(isolated, direction, true, 1.2, 360, true)
          else frame(fitBounds.current, direction, true)
          return
        }
        if (!fitBounds.current) return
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
  }, [camera, gl, invalidate, navigation, onContextLost, publishPickProbes, visibleSelectionBounds])

  return (
    <>
      <hemisphereLight args={['#fcfdff', '#8f929d', 2.1]} />
      <directionalLight position={[2, 4, 3]} intensity={2.35} color="#fff5e5" />
      <directionalLight position={[-3, 1, -2]} intensity={1.25} color="#d8e8ff" />
      {assetResources.map(resource => resource.layerIds.some(id => layerStates[id].status !== 'idle') && (
        <LayerAsset key={resource.revision} resource={resource} layerStates={layerStates}
          onLoad={onLoad} onBounds={onBounds} selection={selection} registryVersion={registryVersion}
          onRegistry={onRegistry} onPick={onPick} />
      ))}
    </>
  )
}
