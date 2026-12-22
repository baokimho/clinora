export const layers = [
  { id: 'muscular-system', label: 'Muscular System', directory: 'baseline-muscular' },
  { id: 'skeletal-system', label: 'Skeletal System', directory: 'baseline' },
] as const

export type LayerId = typeof layers[number]['id']
export type LoadState = 'idle' | 'loading' | 'ready' | 'error'
export type LayerState = { visible: boolean; opacity: number; status: LoadState; attempt: number }
export type LayerStates = Record<LayerId, LayerState>

export const assetUrl = (id: LayerId) => `/atlas-assets/${id}.glb`

export function initialLayers(): LayerStates {
  return Object.fromEntries(layers.map(({ id }) => [
    id, { visible: true, opacity: 100, status: 'idle', attempt: 0 },
  ])) as LayerStates
}
