import { assetResources, type AssetResource, type LayerId } from './layers'

export type PlacementReference = {
  assetRevision: string
  mappingRevision: string
  layerId: LayerId
  nodeIndex: number
}

export type SelectionTarget = {
  id: string
  label: string
  kind: 'placement' | 'prototype-group'
  placements: readonly PlacementReference[]
  anatomicalStructureId: null
  anatomicalIdentityStatus: 'unresolved'
}

function reference(layerId: LayerId, nodeIndex: number): PlacementReference {
  const resource = assetResources.find(item => item.layerIds.includes(layerId))
  if (!resource) throw new Error(`No asset resource is configured for ${layerId}`)
  return {
    assetRevision: resource.revision,
    mappingRevision: resource.mappingRevision,
    layerId,
    nodeIndex,
  }
}

type SelectionGroupMapping = {
  id: string
  label: string
  layerId: LayerId
  assetRevision: string
  mappingRevision: string
  nodeIndices: readonly number[]
}

const selectionGroupMappings: readonly SelectionGroupMapping[] = [
  {
    id: 'liver', label: 'Liver', layerId: 'digestive-system',
    assetRevision: 'b75181fda7596e14f017934d7c4f8941b8ee0005e7ba45a49339015f5e725a7b',
    mappingRevision: 'ef1042cf72d103795f6e7600a4a303ed6a7ec62e92ea364ddd157272be16c785',
    nodeIndices: [3, 6, 12, 20, 22, 25, 26, 27],
  },
  {
    id: 'left-lung', label: 'Left lung', layerId: 'respiratory-system',
    assetRevision: 'aba9fc765b22427aaf07a50535bc957cc05b30cc71beecda3a32b87d697ca3f8',
    mappingRevision: 'ef1042cf72d103795f6e7600a4a303ed6a7ec62e92ea364ddd157272be16c785',
    nodeIndices: [0, 5],
  },
  {
    id: 'right-lung', label: 'Right lung', layerId: 'respiratory-system',
    assetRevision: 'aba9fc765b22427aaf07a50535bc957cc05b30cc71beecda3a32b87d697ca3f8',
    mappingRevision: 'ef1042cf72d103795f6e7600a4a303ed6a7ec62e92ea364ddd157272be16c785',
    nodeIndices: [1, 6, 7],
  },
  {
    id: 'heart-exploration', label: 'Heart', layerId: 'heart',
    assetRevision: 'bb08988e3ea09208ce44b97786b7eb1072daad861af05a09deb1a061fe3a0b0c',
    mappingRevision: 'd516bc5538bc761625424bf29f611e9625bdfa5ec11d208138b2efb287779ba0',
    nodeIndices: Array.from({ length: 19 }, (_, index) => index),
  },
]

export function resolveSelectionGroups(
  resources: readonly AssetResource[] = assetResources,
  warn: (message: string) => void = console.warn,
): readonly SelectionTarget[] {
  return selectionGroupMappings.flatMap(mapping => {
    const resource = resources.find(item => item.layerIds.includes(mapping.layerId))
    if (!resource || resource.revision !== mapping.assetRevision ||
      resource.mappingRevision !== mapping.mappingRevision) {
      warn(`Ignoring stale selection group "${mapping.id}": asset or mapping revision does not match`)
      return []
    }
    return [{
      id: `target:${mapping.id}`,
      label: mapping.label,
      kind: 'prototype-group',
      placements: mapping.nodeIndices.map(nodeIndex => ({
        assetRevision: mapping.assetRevision,
        mappingRevision: mapping.mappingRevision,
        layerId: mapping.layerId,
        nodeIndex,
      })),
      anatomicalStructureId: null,
      anatomicalIdentityStatus: 'unresolved',
    }]
  })
}

export const selectionGroups = resolveSelectionGroups()

function samePlacement(left: PlacementReference, right: PlacementReference) {
  return placementId(left) === placementId(right) &&
    left.mappingRevision === right.mappingRevision && left.layerId === right.layerId
}

const reportedIncompleteGroups = new Set<string>()

function reportIncompleteGroup(group: SelectionTarget) {
  if (reportedIncompleteGroups.has(group.id)) return
  reportedIncompleteGroups.add(group.id)
  console.warn(`Using technical placement fallback for "${group.id}": mapped node is missing or belongs to another layer`)
}

function technicalPlacement(placement: PlacementReference): SelectionTarget {
  return {
    id: `placement:${placementId(placement)}`,
    label: 'Structure selected',
    kind: 'placement',
    placements: [placement],
    anatomicalStructureId: null,
    anatomicalIdentityStatus: 'unresolved',
  }
}

export function targetForPlacement(
  placement: PlacementReference,
  registeredPlacements?: ReadonlyMap<string, { reference: PlacementReference }>,
): SelectionTarget {
  const groupTarget = selectionGroups.find(group =>
    group.placements.some(member => samePlacement(member, placement)))
  if (!groupTarget) return technicalPlacement(placement)
  if (registeredPlacements && !groupTarget.placements.every(member => {
    const registered = registeredPlacements.get(placementId(member))
    return registered && samePlacement(registered.reference, member)
  })) {
    reportIncompleteGroup(groupTarget)
    return technicalPlacement(placement)
  }
  return groupTarget
}

export const selectionProbePlacements: Readonly<Record<string, PlacementReference>> = {
  liver: reference('digestive-system', 3),
  'left-lung': reference('respiratory-system', 0),
  'right-lung': reference('respiratory-system', 1),
  heart: reference('heart', 0),
  'left-kidney': reference('urinary-system', 3),
  'right-kidney': reference('urinary-system', 2),
  'urinary-bladder': reference('urinary-system', 0),
  'left-femur': reference('skeletal-system', 302),
  'right-femur': reference('skeletal-system', 398),
  'left-first-rib': reference('skeletal-system', 270),
  'left-biceps': reference('muscular-system', 403),
  'abdominal-aorta': reference('arteries', 1),
  'inferior-vena-cava': reference('veins', 208),
  'shared-tendon-muscular': reference('muscular-system', 196),
  'shared-tendon-skeletal': reference('skeletal-system', 187),
}

export function placementId(placement: Pick<PlacementReference, 'assetRevision' | 'nodeIndex'>) {
  return `${placement.assetRevision}:${placement.nodeIndex}`
}
