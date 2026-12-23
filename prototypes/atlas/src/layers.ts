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

export type LayerId = typeof layers[number]['id']
export type LoadState = 'idle' | 'loading' | 'ready' | 'error'
export type LayerState = { visible: boolean; opacity: number; lastOpacity: number; status: LoadState; attempt: number }
export type LayerStates = Record<LayerId, LayerState>

export const assetUrl = (id: LayerId) => `/atlas-assets/${id}.glb`

// Positions, indices and transforms match between these two revisions.
export const sharedPlacements = [
  { name: 'atlas_528e52f4bf6200c32dc65966', owners: ['muscular-system', 'skeletal-system'] },
  { name: 'atlas_40dd1a6e8e48ae58ae61a734', owners: ['muscular-system', 'skeletal-system'] },
] as const

export function initialLayers(): LayerStates {
  return Object.fromEntries(layers.map(({ id, defaultVisible }) => [
    id, { visible: defaultVisible, opacity: 100, lastOpacity: 100, status: defaultVisible ? 'loading' : 'idle', attempt: 0 },
  ])) as LayerStates
}

export function isDisplayed({ visible, opacity, status }: LayerState) {
  return visible && opacity > 0 && status === 'ready'
}
