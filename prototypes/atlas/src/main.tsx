import { Component, StrictMode, useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas } from '@react-three/fiber'
import '@fontsource-variable/dm-sans'
import { AtlasScene, type CameraAction, type View } from './scene'
import { initialLayers, isDisplayed, layers, type LayerId, type LayerState, type LoadState } from './layers'
import './style.css'

const icons = {
  logo: 'M12 3v18M3 12h18M6.5 6.5l11 11m0-11-11 11',
  panel: 'M4 5h16v14H4zM10 5v14',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm10-2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  hide: 'm3 3 18 18M10 6a13 13 0 0 1 2 0c6.5 0 10 6 10 6a19 19 0 0 1-3 3M6 7.5a18 18 0 0 0-4 4.5s3.5 6 10 6a13 13 0 0 0 4-.65',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  shrink: 'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  reset: 'M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6',
  left: 'm12 6-6 6 6 6m-6-6h13',
  right: 'm12 6 6 6-6 6m6-6H5',
  up: 'm6 12 6-6 6 6m-6-6v13',
  down: 'm6 12 6 6 6-6m-6 6V5',
  alert: 'M12 8v4m0 4h.01M12 3l9 17H3L12 3Z',
} as const

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
}

class RendererBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

const views: [View, string][] = [['front', 'Front'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right']]
const panControls: [CameraAction, keyof typeof icons, string][] = [
  ['pan-left', 'left', 'Pan left'], ['pan-up', 'up', 'Pan up'],
  ['pan-down', 'down', 'Pan down'], ['pan-right', 'right', 'Pan right'],
]
const wideWorkspace = '(min-width: 800px) and (min-height: 471px)'

function Atlas() {
  const [panelOpen, setPanelOpen] = useState(() => matchMedia(wideWorkspace).matches)
  const [focused, setFocused] = useState(false)
  const [layerStates, setLayerStates] = useState(initialLayers)
  const [rendererAttempt, setRendererAttempt] = useState(0)
  const [contextLost, setContextLost] = useState(false)
  const navigation = useRef<((action: CameraAction) => void) | null>(null)
  const panelToggle = useRef<HTMLButtonElement>(null)
  const focusToggle = useRef<HTMLButtonElement>(null)
  const loseContext = useCallback(() => setContextLost(true), [])
  const updateLayer = useCallback((id: LayerId, update: (layer: LayerState) => LayerState) => {
    setLayerStates(previous => {
      const layer = update(previous[id])
      return layer === previous[id] ? previous : { ...previous, [id]: layer }
    })
  }, [])
  const onLoad = useCallback((id: LayerId, attempt: number, status: LoadState) => {
    updateLayer(id, layer => layer.attempt === attempt && layer.status === 'loading' ? { ...layer, status } : layer)
  }, [updateLayer])
  const states = Object.values(layerStates)
  const ready = !contextLost && states.some(layer => layer.status === 'ready')
  const pending = states.some(layer => layer.status === 'loading')
  const failed = states.filter(layer => layer.status === 'error').length
  const displayed = states.filter(isDisplayed).length
  const camera = (action: CameraAction) => navigation.current?.(action)
  const resetViewer = () => {
    setLayerStates(previous => {
      const defaults = initialLayers()
      for (const { id, defaultVisible } of layers) {
        const layer = previous[id]
        const retain = layer.status === 'ready' || (defaultVisible && layer.status === 'loading')
        defaults[id].status = retain ? layer.status : defaults[id].status
        defaults[id].attempt = retain ? layer.attempt : layer.attempt + 1
      }
      return defaults
    })
    camera('reset')
  }
  const retryRenderer = () => {
    setLayerStates(previous => Object.fromEntries(layers.map(({ id }) => [
      id, previous[id].status === 'idle' ? previous[id] : {
        ...previous[id], status: 'loading', attempt: previous[id].attempt + 1,
      },
    ])) as typeof previous)
    setContextLost(false)
    setRendererAttempt(value => value + 1)
  }
  function workspaceKeys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      if (focused) {
        setFocused(false)
        focusToggle.current?.focus()
      } else if (panelOpen && !matchMedia(wideWorkspace).matches) {
        setPanelOpen(false)
        panelToggle.current?.focus()
      }
      return
    }
    if (event.target !== event.currentTarget || !ready) return
    const keys: Record<string, CameraAction> = {
      ArrowLeft: 'pan-left', ArrowRight: 'pan-right', ArrowUp: 'pan-up', ArrowDown: 'pan-down',
      '+': 'in', '=': 'in', '-': 'out', Home: 'reset',
    }
    const action = keys[event.key]
    if (action) {
      event.preventDefault()
      camera(action)
    }
  }
  const rendererFallback = (
    <div className="notice" role="alert">
      <span className="notice-icon"><Icon name="alert" /></span>
      <strong>3D view unavailable</strong>
      <p>WebGL 2 is unavailable or the graphics context was lost. A 2D model is not included in this prototype.</p>
      <button type="button" className="action" onClick={retryRenderer}>Retry 3D view</button>
    </div>
  )

  return (
    <div className="app" onKeyDown={workspaceKeys}>
      <header className="masthead">
        <div className="identity">
          <span className="logo"><Icon name="logo" /></span>
          <span className="brand">Clinora</span>
          <span className="separator" />
          <h1>Anatomy Atlas</h1>
        </div>
        <div className="header-actions">
          <span className="local">Local prototype</span>
          <button type="button" ref={focusToggle} className="focus-toggle" aria-pressed={focused}
            onClick={() => setFocused(value => !value)}>
            <Icon name={focused ? 'shrink' : 'expand'} />
            <span>{focused ? 'Exit focus view' : 'Focus view'}</span>
          </button>
        </div>
      </header>
      <div className="workspace" data-panel={panelOpen && !focused}>
        <aside className="controls" id="layer-controls" aria-label="Layer controls" hidden={!panelOpen || focused}>
          <div className="panel-heading"><Icon name="layers" /><h2>Layers</h2></div>
          {layers.map(({ id, label }) => {
            const { visible, opacity, status } = layerStates[id]
            return <section className="layer" key={id} aria-label={label}>
            <div className="layer-row">
              <span className={`layer-color ${id}`} />
              <strong>{label}</strong>
              <button type="button" className="icon-button" aria-label={`${visible ? 'Hide' : 'Show'} ${label}`}
                aria-pressed={visible} disabled={contextLost} onClick={() => updateLayer(id, layer => ({
                  ...layer, visible: !layer.visible,
                  status: layer.status === 'idle' ? 'loading' : layer.status,
                }))}>
                <Icon name={visible ? 'eye' : 'hide'} />
              </button>
            </div>
            <div className="opacity-label">
              <label htmlFor={id + '-opacity'}>Opacity</label>
              <output htmlFor={id + '-opacity'}>{opacity}%</output>
            </div>
            <input id={id + '-opacity'} aria-label={label + ' opacity'} type="range" min="0" max="100"
              value={opacity} disabled={contextLost}
              onChange={event => {
                const opacity = event.currentTarget.valueAsNumber
                updateLayer(id, layer => ({ ...layer, opacity }))
              }} />
            {!contextLost && status === 'idle' && <small>Not loaded</small>}
            {!contextLost && status === 'loading' && <small role="status">Loading {label}</small>}
            {!contextLost && status === 'ready' && <small>{isDisplayed(layerStates[id]) ? 'Visible' : 'Loaded · Hidden'}</small>}
            {!contextLost && status === 'error' && <div className="layer-error" role="alert">
              <p>{label} couldn’t load.</p>
              <button type="button" className="action" onClick={() => updateLayer(id, layer => layer.status === 'error'
                ? { ...layer, status: 'loading', attempt: layer.attempt + 1 } : layer)}>
                Retry {label}
              </button>
            </div>}
            </section>
          })}
          <button className="reset-viewer" type="button" disabled={contextLost} onClick={resetViewer}>
            <Icon name="reset" />Reset viewer
          </button>
        </aside>
        <main className="stage">
          <div className="viewport" tabIndex={0} role="region" aria-label="Interactive anatomy viewport"
            aria-describedby="camera-hint" onKeyDown={event => { if (event.key !== 'Escape') workspaceKeys(event) }}>
            {contextLost ? rendererFallback : (
              <RendererBoundary key={rendererAttempt} onFailure={loseContext}>
                <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ fov: 33, near: 0.008, far: 30, position: [0, 0.9, 4] }}
                  fallback={rendererFallback}>
                  <AtlasScene navigation={navigation} layerStates={layerStates}
                    onLoad={onLoad} onContextLost={loseContext} />
                </Canvas>
              </RendererBoundary>
            )}
          </div>
          <div className="stage-top">
            <button type="button" ref={panelToggle} className="panel-toggle" aria-controls="layer-controls"
              aria-expanded={panelOpen && !focused}
              onClick={() => { if (focused) { setFocused(false); setPanelOpen(true) } else setPanelOpen(value => !value) }}>
              <Icon name="panel" /><span>{panelOpen && !focused ? 'Hide panel' : 'Show panel'}</span>
            </button>
            {!contextLost && <span role="status" className="stage-status"><i />
              {pending ? (displayed ? `${displayed} visible · Loading` : 'Loading anatomy') :
                failed ? `${failed} ${failed === 1 ? 'layer needs' : 'layers need'} retry` :
                  `${displayed} ${displayed === 1 ? 'layer' : 'layers'} visible`}
            </span>}
          </div>
          {!contextLost && pending && !ready && <div role="status" className="notice loading"><span />Loading anatomy</div>}
          {!contextLost && !pending && !displayed && <div className="notice">
            <strong>{failed ? 'No layer could be displayed' : 'No layers visible'}</strong>
            <p>{failed ? 'Open layer controls to retry the local assets.' : 'Show a layer or restore the default view.'}</p>
            <button type="button" className="action" onClick={() => {
              if (failed) { setFocused(false); setPanelOpen(true); panelToggle.current?.focus() }
              else resetViewer()
            }}>{failed ? 'Open layer controls' : 'Restore defaults'}</button>
          </div>}
          <div className="stage-bottom">
            <div className="camera-controls" role="group" aria-label="Camera controls">
              <div className="views" role="group" aria-label="Anatomical views">
                {views.map(([view, label]) => <button type="button" key={view} disabled={!ready}
                  aria-label={label + ' view'} onClick={() => camera(view)}>{label}</button>)}
              </div>
              <div className="camera-tools">
                <button type="button" className="icon-button" aria-label="Zoom in" title="Zoom in"
                  disabled={!ready} onClick={() => camera('in')}><Icon name="plus" /></button>
                <button type="button" className="icon-button" aria-label="Zoom out" title="Zoom out"
                  disabled={!ready} onClick={() => camera('out')}><Icon name="minus" /></button>
                <details className="pan-menu">
                  <summary aria-label="Pan controls" title="Pan controls"><svg viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3v18M3 12h18M9 6l3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3" />
                  </svg></summary>
                  <div className="pan-buttons">
                    {panControls.map(([action, icon, label]) => <button key={action} className="icon-button" type="button"
                      aria-label={label} disabled={!ready} onClick={() => camera(action)}><Icon name={icon} /></button>)}
                  </div>
                </details>
                <button type="button" className="icon-button" aria-label="Reset camera" title="Reset camera"
                  disabled={!ready} onClick={() => camera('reset')}><Icon name="reset" /></button>
              </div>
            </div>
            <p className="camera-hint" id="camera-hint">
              <span className="pointer-hint">Drag to rotate · Scroll to zoom · Right-drag to pan</span>
              <span className="touch-hint">Drag to rotate · Pinch to zoom · Two fingers to pan</span>
              <span className="keyboard-hint">Arrow keys to pan · + / − to zoom · Home to reset</span>
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><Atlas /></StrictMode>)
