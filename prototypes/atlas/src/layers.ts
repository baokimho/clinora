export const layers = [
  { id: 'muscular-system', label: 'Muscular System', directory: 'baseline-muscular', defaultVisible: true,
    revision: '85dee6310e370089098a4de8a9358d2aaa36f904ba25eef5e4fd8dc0553e863f' },
  { id: 'skeletal-system', label: 'Skeletal System', directory: 'baseline', defaultVisible: true,
    revision: '73d028673762a259ea3068d82634f589c0d401ea93a4762cb3e408ae2ac126bf' },
  { id: 'muscular-insertions', label: 'Muscular Insertions', directory: 'baseline-muscular', defaultVisible: false,
    revision: '7f10f05f6b8f72c3332af782d95a06618a6737ced02c8103252fc2a5b0240f58' },
  { id: 'respiratory-system', label: 'Respiratory System', directory: 'derived-visceral', defaultVisible: false,
    revision: 'aba9fc765b22427aaf07a50535bc957cc05b30cc71beecda3a32b87d697ca3f8' },
  { id: 'digestive-system', label: 'Digestive System', directory: 'derived-visceral', defaultVisible: false,
    revision: 'b75181fda7596e14f017934d7c4f8941b8ee0005e7ba45a49339015f5e725a7b' },
  { id: 'urinary-system', label: 'Urinary System', directory: 'derived-visceral', defaultVisible: false,
    revision: '75457c2d5e2215d886f0d081a2918d25a38dc63501b0973059d4a41780d1de38' },
] as const

export const cardiovascularResources = {
  heart: {
    revision: 'bb08988e3ea09208ce44b97786b7eb1072daad861af05a09deb1a061fe3a0b0c',
    mappingRevision: 'd516bc5538bc761625424bf29f611e9625bdfa5ec11d208138b2efb287779ba0',
  },
  'vascular-network': {
    revision: 'c78b887837944166d12ef4f7d8d4c027bb69574d7f2013b0d98848e6eda2f00d',
    sourceRevision: '663dc1e7237c1781daa9e12bb29b0642e0b0496391cc946664f4cb52578f2732',
    mappingRevision: 'd516bc5538bc761625424bf29f611e9625bdfa5ec11d208138b2efb287779ba0',
  },
} as const

export const selectionMappingRevisions = {
  skeletal: '87decbb7f58f1ba074cbb16fb6d72088269368f73f5a206d6ef4d2f965d78359',
  muscular: '28ff666cf372eb0c7a5cbb8c2e428a5f0d841370b4fcba7bdd71646480969d7d',
  visceral: 'ef1042cf72d103795f6e7600a4a303ed6a7ec62e92ea364ddd157272be16c785',
} as const

export const cardiovascularLayers = [
  { id: 'heart', label: 'Heart', resource: 'heart', defaultVisible: false, group: 'heart' },
  { id: 'arteries', label: 'Arteries', resource: 'vascular-network', defaultVisible: false, group: 'arteries' },
  { id: 'veins', label: 'Veins', resource: 'vascular-network', defaultVisible: false, group: 'veins' },
] as const

export const allLayers = [...layers, ...cardiovascularLayers]

export type LayerId = typeof allLayers[number]['id']
export type CardiovascularLayerId = typeof cardiovascularLayers[number]['id']
export type AssetId = LayerId | 'vascular-network'
export type LoadState = 'idle' | 'loading' | 'ready' | 'error'
export type LayerState = { visible: boolean; opacity: number; lastOpacity: number; status: LoadState; attempt: number }
export type LayerStates = Record<LayerId, LayerState>

export type AssetResource = {
  id: AssetId
  revision: string
  mappingRevision: string
  layerIds: readonly LayerId[]
  membershipUrl?: string
}

export const assetResources: readonly AssetResource[] = [
  ...layers.map(({ id, revision }) => ({
    id,
    revision,
    mappingRevision: id === 'skeletal-system' ? selectionMappingRevisions.skeletal
      : id === 'muscular-system' || id === 'muscular-insertions' ? selectionMappingRevisions.muscular
        : selectionMappingRevisions.visceral,
    layerIds: [id],
  })),
  {
    id: 'heart',
    revision: cardiovascularResources.heart.revision,
    mappingRevision: cardiovascularResources.heart.mappingRevision,
    layerIds: ['heart'],
  },
  {
    id: 'vascular-network',
    revision: cardiovascularResources['vascular-network'].revision,
    mappingRevision: cardiovascularResources['vascular-network'].mappingRevision,
    layerIds: ['arteries', 'veins'],
    membershipUrl: '/atlas-assets/cardiovascular-groups.json',
  },
]

export const assetUrl = (id: AssetId) => `/atlas-assets/${id}.glb`

// Positions, indices and transforms match between these two revisions.
export const sharedPlacements = [
  { name: 'atlas_528e52f4bf6200c32dc65966', owners: ['muscular-system', 'skeletal-system'] },
  { name: 'atlas_40dd1a6e8e48ae58ae61a734', owners: ['muscular-system', 'skeletal-system'] },
] as const

export function initialLayers(): LayerStates {
  return Object.fromEntries(allLayers.map(({ id, defaultVisible }) => [
    id, { visible: defaultVisible, opacity: 100, lastOpacity: 100, status: defaultVisible ? 'loading' : 'idle', attempt: 0 },
  ])) as LayerStates
}

export function isDisplayed({ visible, opacity, status }: LayerState) {
  return visible && opacity > 0 && status === 'ready'
}
