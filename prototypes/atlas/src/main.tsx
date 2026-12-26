import { Component, StrictMode, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas } from '@react-three/fiber'
import '@fontsource-variable/dm-sans'
import { AtlasScene, type ActiveSelection, type CameraAction, type CameraNavigation, type CameraPose, type View } from './scene'
import {
  allLayers, cardiovascularLayers, initialLayers, isDisplayed, layers,
  type CardiovascularLayerId, type LayerId, type LayerState, type LayerStates, type LoadState,
} from './layers'
import './style.css'

const icons = {
  logo: 'M12 3v18M3 12h18M6.5 6.5l11 11m0-11-11 11',
  panel: 'M4 5h16v14H4zM10 5v14',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
  info: 'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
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

type Sheet = 'closed' | 'half' | 'full'
type IsolationTarget = LayerId | 'cardiovascular-system'
type Isolation = {
  requested: IsolationTarget
  active?: IsolationTarget
  opacity: Partial<Record<LayerId, number>>
  previous?: CameraPose
}
type CardiovascularState = Pick<LayerState, 'visible' | 'opacity' | 'lastOpacity'>
type CoverageId = LayerId | 'cardiovascular-system'
type Coverage = { title: string; description?: string; included?: string; unavailable?: string }
const coverage: Partial<Record<CoverageId, Coverage>> = {
  'respiratory-system': {
    title: 'Coverage information',
    included: 'Epiglottis, trachea, main bronchi, bronchial trees and both lungs.',
    unavailable: 'Nasal passages, pharynx and a complete larynx.',
  },
  'digestive-system': {
    title: 'Coverage information',
    included: 'Selected mouth structures, oesophagus, stomach, liver, gallbladder, pancreas and intestines.',
    unavailable: 'A distinct rectum and some connections between structures.',
  },
  'urinary-system': {
    title: 'Coverage information',
    included: 'Both kidneys, both ureters and the urinary bladder.',
    unavailable: 'Urethra.',
  },
  'cardiovascular-system': {
    title: 'Limited coverage',
    description: 'This model shows the heart and selected blood vessels. Some vessels and branches are missing or incomplete. For learning only. Not clinically validated.',
  },
  heart: {
    title: 'Coverage information',
    included: 'The heart and some blood vessels on its surface.',
    unavailable: 'Some parts of the heart and its blood vessels may be missing.',
  },
  arteries: {
    title: 'Coverage information',
    included: 'Selected arteries throughout the body.',
    unavailable: 'Some arteries and branches are missing or incomplete.',
  },
  veins: {
    title: 'Coverage information',
    included: 'Selected veins throughout the body.',
    unavailable: 'Some veins and branches are missing or incomplete.',
  },
}
const cardiovascularIds: CardiovascularLayerId[] = cardiovascularLayers.map(({ id }) => id)

function isCardiovascularLayer(id: LayerId): id is CardiovascularLayerId {
  return cardiovascularLayers.some(layer => layer.id === id)
}

function isolationLayers(target: IsolationTarget): LayerId[] {
  return target === 'cardiovascular-system' ? cardiovascularIds : [target]
}

function isolationLabel(target: IsolationTarget) {
  return target === 'cardiovascular-system' ? 'Cardiovascular System'
    : allLayers.find(layer => layer.id === target)?.label ?? target
}

function Atlas() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [sheet, setSheet] = useState<Sheet>('closed')
  const [clean, setClean] = useState(false)
  const [coverageOpen, setCoverageOpen] = useState<CoverageId | null>(null)
  const [cardiovascularExpanded, setCardiovascularExpanded] = useState(false)
  const [isolation, setIsolation] = useState<Isolation | null>(null)
  const [layerStates, setLayerStates] = useState(initialLayers)
  const [rendererAttempt, setRendererAttempt] = useState(0)
  const [contextLost, setContextLost] = useState(false)
  const [selection, setSelection] = useState<ActiveSelection | null>(null)
  const app = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const isolationAction = useRef<HTMLButtonElement>(null)
  const navigation = useRef<CameraNavigation | null>(null)
  const panelToggle = useRef<HTMLButtonElement>(null)
  const sheetToggle = useRef<HTMLButtonElement>(null)
  const cleanToggle = useRef<HTMLButtonElement>(null)
  const isolateTrigger = useRef<IsolationTarget | null>(null)
  const cardiovascularMemory = useRef<Record<CardiovascularLayerId, CardiovascularState> | null>(null)
  const restoreFocus = useRef(false)
  const drag = useRef<{ y: number; moved: boolean } | null>(null)
  const loseContext = useCallback(() => {
    setSelection(null)
    setContextLost(true)
  }, [])
  const updateLayer = useCallback((id: LayerId, update: (layer: LayerState) => LayerState) => {
    setLayerStates(previous => {
      const layer = update(previous[id])
      return layer === previous[id] ? previous : { ...previous, [id]: layer }
    })
  }, [])
  const onLoad = useCallback((id: LayerId, attempt: number, status: LoadState) => {
    updateLayer(id, layer => layer.attempt === attempt && layer.status === 'loading' ? { ...layer, status } : layer)
  }, [updateLayer])
  const clearSelection = (restoreCamera = true) => {
    const selectionHadFocus = app.current?.querySelector('.selection-feedback')?.contains(document.activeElement)
    if (restoreCamera && selection?.previousCamera) navigation.current?.restore(selection.previousCamera)
    setSelection(null)
    if (selectionHadFocus) requestAnimationFrame(() => viewport.current?.focus())
  }

  const requested = isolation?.requested
  const active = isolation?.active
  const requestedLayers = requested ? isolationLayers(requested) : []
  const requestedReady = requestedLayers.length > 0 && requestedLayers.every(id => layerStates[id].status === 'ready')
  const isolated = active && isolationLayers(active).every(id => layerStates[id].status === 'ready') ? active : undefined
  const isolatedLayers = isolated ? isolationLayers(isolated) : []
  const presentation = isolated ? Object.fromEntries(allLayers.map(({ id }) => {
    const visible = isolatedLayers.includes(id)
    return [id, {
      ...layerStates[id],
      visible,
      opacity: visible ? isolation?.opacity[id] ?? 100 : layerStates[id].opacity,
    }]
  })) as LayerStates : layerStates
  useLayoutEffect(() => {
    if (contextLost || !requested || active === requested || !requestedReady) return
    if (requested === 'cardiovascular-system') navigation.current?.focusLayers(requestedLayers)
    else navigation.current?.focus(requested)
    setIsolation(previous => previous && previous.requested === requested ? {
      ...previous,
      active: requested,
      opacity: Object.fromEntries(requestedLayers.map(id => [id, 100])),
    } : previous)
  }, [active, contextLost, requested, requestedReady, requestedLayers, layerStates])

  useLayoutEffect(() => {
    if (!restoreFocus.current || !isolateTrigger.current) return
    restoreFocus.current = false
    const triggerId = isolateTrigger.current === 'cardiovascular-system'
      ? 'cardiovascular-isolate' : isolateTrigger.current + '-isolate'
    const trigger = document.getElementById(triggerId)
    if (trigger?.offsetParent) trigger.focus()
    else (matchMedia(wideWorkspace).matches ? panelToggle : sheetToggle).current?.focus()
  }, [isolation])

  useLayoutEffect(() => {
    if (isolated && !app.current?.contains(document.activeElement)) isolationAction.current?.focus()
  }, [isolated])

  const states = Object.values(layerStates)
  const ready = !contextLost && states.some(layer => layer.status === 'ready')
  const pending = states.some(layer => layer.status === 'loading')
  const failed = allLayers.filter(({ id }) =>
    (presentation[id].visible || requestedLayers.includes(id)) && layerStates[id].status === 'error').length
  const displayed = Object.values(presentation).filter(isDisplayed).length
  const cardiovascularVisibleCount = cardiovascularLayers.filter(({ id }) => presentation[id].visible).length
  const cardiovascularState = cardiovascularVisibleCount === 0 ? 'off'
    : cardiovascularVisibleCount === cardiovascularLayers.length ? 'on' : 'mixed'
  const cardiovascularConfigurationVisible = cardiovascularLayers.some(({ id }) => layerStates[id].visible)
  const cardiovascularFocusable = cardiovascularLayers.some(({ id }) => isDisplayed(presentation[id]))
  const isolationFailed = Boolean(requested && requestedLayers.some(id => layerStates[id].status === 'error'))
  const isolationStatus = !requested ? '' : isolated === requested ? `Viewing ${isolationLabel(requested)}`
    : isolationFailed ? requested === 'cardiovascular-system'
      ? `Could not isolate ${isolationLabel(requested)}` : 'Could not isolate system'
      : `Loading ${isolationLabel(requested)} to isolate`
  const camera = (action: CameraAction) => {
    if (action === 'reset' && isolated === 'cardiovascular-system') navigation.current?.focusLayers(isolatedLayers)
    else if (action === 'reset' && isolated && isolated !== 'cardiovascular-system') {
      navigation.current?.focus(isolated, true)
    }
    else navigation.current?.move(action, isolatedLayers)
  }
  const restore = (returnFocus = true) => {
    if (isolated && isolation?.previous) navigation.current?.restore(isolation.previous)
    setIsolation(null)
    restoreFocus.current = returnFocus
  }
  const endIsolation = () => {
    if (isolation && isolated && isolated !== requested) setIsolation({ ...isolation, requested: isolated })
    else restore()
  }
  const isolate = (target: IsolationTarget) => {
    if (!isolation) isolateTrigger.current = target
    const previous = isolation?.previous ?? navigation.current?.capture()
    const targetLayers = isolationLayers(target)
    const opacity = { ...isolation?.opacity }
    for (const id of targetLayers) opacity[id] = 100
    setIsolation({ requested: target, active, opacity, previous })
    setLayerStates(current => {
      let next = current
      for (const id of targetLayers) {
        if (current[id].status !== 'idle') continue
        if (next === current) next = { ...current }
        next[id] = { ...current[id], status: 'loading' }
      }
      return next
    })
  }
  const toggle = (id: LayerId, visible: boolean) => {
    if (isolation) restore(false)
    if (isCardiovascularLayer(id)) cardiovascularMemory.current = null
    updateLayer(id, layer => ({
      ...layer, visible,
      opacity: visible && layer.opacity === 0 ? layer.lastOpacity : layer.opacity,
      status: visible && layer.status === 'idle' ? 'loading' : layer.status,
    }))
  }
  const toggleCardiovascular = () => {
    const visibleState = cardiovascularState
    if (isolation) restore(false)
    if (visibleState === 'on') {
      cardiovascularMemory.current = cardiovascularConfigurationVisible
        ? Object.fromEntries(cardiovascularLayers.map(({ id }) => {
          const { visible, opacity, lastOpacity } = layerStates[id]
          return [id, { visible, opacity, lastOpacity }]
        })) as Record<CardiovascularLayerId, CardiovascularState>
        : null
      setLayerStates(previous => Object.fromEntries(allLayers.map(({ id }) => [
        id, cardiovascularLayers.some(group => group.id === id) ? { ...previous[id], visible: false } : previous[id],
      ])) as LayerStates)
      return
    }
    if (visibleState === 'mixed') {
      cardiovascularMemory.current = null
      setLayerStates(previous => Object.fromEntries(allLayers.map(({ id }) => {
        if (!cardiovascularLayers.some(group => group.id === id)) return [id, previous[id]]
        const layer = previous[id]
        return [id, { ...layer, visible: true, status: layer.status === 'idle' ? 'loading' : layer.status }]
      })) as LayerStates)
      return
    }
    const saved = cardiovascularMemory.current
    const restoreSaved = saved !== null
    setLayerStates(previous => Object.fromEntries(allLayers.map(({ id }) => {
      if (!cardiovascularLayers.some(group => group.id === id)) return [id, previous[id]]
      const layer = previous[id]
      const remembered = saved?.[id as CardiovascularLayerId]
      const visible = restoreSaved ? remembered?.visible ?? false : true
      const opacity = restoreSaved ? remembered?.opacity ?? layer.opacity : 100
      return [id, {
        ...layer,
        visible,
        opacity,
        lastOpacity: restoreSaved ? remembered?.lastOpacity ?? layer.lastOpacity : 100,
        status: visible && layer.status === 'idle' ? 'loading' : layer.status,
      }]
    })) as LayerStates)
    cardiovascularMemory.current = null
  }
  const hideAllCardiovascular = () => {
    if (isolation) restore(false)
    cardiovascularMemory.current = Object.fromEntries(cardiovascularLayers.map(({ id }) => {
      const { visible, opacity, lastOpacity } = layerStates[id]
      return [id, { visible, opacity, lastOpacity }]
    })) as Record<CardiovascularLayerId, CardiovascularState>
    setLayerStates(previous => Object.fromEntries(allLayers.map(({ id }) => [
      id, isCardiovascularLayer(id)
        ? { ...previous[id], visible: false }
        : previous[id],
    ])) as LayerStates)
  }
  const setOpacity = (id: LayerId, opacity: number) => {
    if (isolated && isolationLayers(isolated).includes(id)) {
      setIsolation(previous => previous && { ...previous, opacity: { ...previous.opacity, [id]: opacity } })
      return
    }
    if (isolation) restore(false)
    if (isCardiovascularLayer(id)) cardiovascularMemory.current = null
    updateLayer(id, layer => ({ ...layer, opacity, lastOpacity: opacity || layer.lastOpacity }))
  }
  const focusCardiovascular = () => {
    const visible = cardiovascularLayers.filter(({ id }) => isDisplayed(presentation[id])).map(({ id }) => id)
    if (visible.length) navigation.current?.focusLayers(visible)
  }
  const retryLayer = (id: LayerId) => updateLayer(id, layer => layer.status === 'error'
    ? { ...layer, status: 'loading', attempt: layer.attempt + 1 } : layer)
  const retryIsolation = () => {
    if (!requested) return
    const failedLayers = isolationLayers(requested)
    setLayerStates(previous => Object.fromEntries(allLayers.map(({ id }) => [
      id, failedLayers.includes(id) && previous[id].status === 'error'
        ? { ...previous[id], status: 'loading', attempt: previous[id].attempt + 1 }
        : previous[id],
    ])) as LayerStates)
  }
  const resetViewer = () => {
    clearSelection(false)
    cardiovascularMemory.current = null
    setIsolation(null)
    setLayerStates(previous => {
      const defaults = initialLayers()
      for (const { id, defaultVisible } of allLayers) {
        const layer = previous[id]
        const retain = layer.status === 'ready' || (defaultVisible && layer.status === 'loading')
        defaults[id].status = retain ? layer.status : defaults[id].status
        defaults[id].attempt = retain ? layer.attempt : layer.attempt + 1
      }
      return defaults
    })
    navigation.current?.move('reset')
  }
  const retryRenderer = () => {
    clearSelection(false)
    setLayerStates(previous => Object.fromEntries(allLayers.map(({ id }) => [
      id, previous[id].status === 'idle' ? previous[id] : {
        ...previous[id], status: 'loading', attempt: previous[id].attempt + 1,
      },
    ])) as LayerStates)
    setIsolation(previous => previous && { ...previous, active: undefined })
    setContextLost(false)
    setRendererAttempt(value => value + 1)
  }
  const closeSheet = () => {
    setSheet('closed')
    setCoverageOpen(null)
    sheetToggle.current?.focus()
  }
  const resizeSheet = (up: boolean) => {
    if (up) setSheet(sheet === 'closed' ? 'half' : 'full')
    else if (sheet === 'half') closeSheet()
    else if (sheet === 'full') setSheet('half')
  }

  const renderLayer = ({ id, label }: { id: LayerId; label: string }) => {
    const { visible, opacity, status } = presentation[id]
    const details = coverage[id]
    return <section className="layer" key={id} aria-label={label}>
      <div className="layer-row">
        <button type="button" role="switch" className="layer-switch" aria-labelledby={id + '-label'}
          aria-checked={visible} disabled={contextLost} onClick={() => toggle(id, !visible)}>
          <span className={`layer-color ${id}`} />
          <span className="layer-name" id={id + '-label'}>{label}</span>
          <span aria-hidden="true" className="switch-state">{visible ? 'On' : 'Off'}</span>
        </button>
        {details && <button type="button" className="coverage-toggle icon-button"
          aria-label={`Coverage for ${label}`} aria-controls={id + '-coverage'}
          aria-expanded={coverageOpen === id} title="Coverage information"
          onClick={() => setCoverageOpen(coverageOpen === id ? null : id)}><Icon name="info" /></button>}
        {!visible && <button type="button" className="layer-action" id={id + '-isolate'} aria-label={`Isolate ${label}`}
          disabled={contextLost} onClick={() => isolate(id)}>Isolate</button>}
      </div>
      {details && coverageOpen === id && <div className="coverage" id={id + '-coverage'}>
        <strong>{details.title}</strong>
        {details.description
          ? <p>{details.description}</p>
          : <>
            <p><b>Includes</b> {details.included}</p>
            <p><b>May be missing</b> {details.unavailable}</p>
          </>}
      </div>}
      {visible && <div className="layer-options">
        <div className="opacity-label">
          <label htmlFor={id + '-opacity'}>Opacity</label>
          <span className="opacity-value">{opacity}%</span>
        </div>
        <input id={id + '-opacity'} aria-label={label + ' opacity'} type="range" min="0" max="100"
          value={opacity} disabled={contextLost}
          onChange={event => setOpacity(id, event.currentTarget.valueAsNumber)} />
        <div className="layer-actions">
          <button type="button" className="layer-action" aria-label={`Focus ${label}`}
            disabled={contextLost || status !== 'ready'} onClick={() => {
              navigation.current?.focus(id)
            }}>Focus</button>
          <button type="button" className="layer-action" id={id + '-isolate'} aria-label={`Isolate ${label}`}
            disabled={contextLost || isolated === id}
            onClick={() => isolate(id)}>Isolate</button>
          {opacity === 0 && <span className="transparent-state">Transparent</span>}
        </div>
      </div>}
      {!contextLost && status === 'loading' && <small className="layer-loading" role="status">
        <i aria-hidden="true" />Loading {label}
      </small>}
      {!contextLost && status === 'error' && (visible || requested === id) && <div className="layer-error">
        <p role="alert">{label} couldn’t load.</p>
        {requested !== id && <button type="button" className="layer-action"
          onClick={() => retryLayer(id)}>Retry {label}</button>}
      </div>}
    </section>
  }

  const escapeWorkspace = useEffectEvent(() => {
    const popover = app.current?.querySelector<HTMLDetailsElement>('.pan-menu[open]')
    if (popover) {
      popover.open = false
      popover.querySelector('summary')?.focus()
    } else if (coverageOpen) {
      app.current?.querySelector<HTMLButtonElement>('.coverage-toggle[aria-expanded=true]')?.focus()
      setCoverageOpen(null)
    } else if (!clean && sheet !== 'closed' && !matchMedia(wideWorkspace).matches) {
      closeSheet()
    } else if (clean) {
      setClean(false)
      cleanToggle.current?.focus()
    } else if (selection) {
      clearSelection()
    } else if (isolation) endIsolation()
  })
  useEffect(() => {
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') escapeWorkspace()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [])

  function workspaceKeys(event: KeyboardEvent) {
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
    <div className="app" ref={app}>
      <header className="masthead">
        <div className="identity">
          <span className="logo"><Icon name="logo" /></span>
          <span className="brand">Clinora</span>
          <span className="separator" />
          <h1>Anatomy Atlas</h1>
        </div>
        <div className="header-actions">
          <span className="local">Local prototype</span>
          <button type="button" ref={cleanToggle} className="focus-toggle" aria-pressed={clean} title={clean ? 'Exit clean view' : 'Clean view'}
            onClick={() => { setCoverageOpen(null); setClean(value => !value) }}>
            <Icon name={clean ? 'shrink' : 'expand'} />
            <span>{clean ? 'Exit clean view' : 'Clean view'}</span>
          </button>
        </div>
      </header>
      <div className="workspace" data-panel={panelOpen && !clean} data-sheet={clean ? 'hidden' : sheet}>
        <aside className="controls" id="layer-controls" aria-label="Layer controls" hidden={clean}>
          <div className="sheet-bar">
            <button type="button" className="sheet-handle" aria-label="Resize layer sheet"
              onPointerDown={event => {
                drag.current = { y: event.clientY, moved: false }
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerCancel={() => { drag.current = null }}
              onPointerUp={event => {
                if (!drag.current) return
                const distance = drag.current.y - event.clientY
                if (Math.abs(distance) >= 28) {
                  resizeSheet(distance > 0)
                  drag.current.moved = true
                }
              }}
              onClick={event => {
                if (!drag.current?.moved || event.detail === 0) resizeSheet(sheet !== 'full')
                drag.current = null
              }}><span /></button>
            <button type="button" className="sheet-toggle" ref={sheetToggle} aria-controls="layer-list"
              aria-expanded={sheet !== 'closed'} onClick={() => sheet === 'closed' ? setSheet('half') : closeSheet()}>
              <Icon name="layers" />Layers <span>{displayed} visible</span>
            </button>
            {sheet !== 'closed' && <button className="layer-action" type="button"
              onClick={() => resizeSheet(sheet === 'half')}>{sheet === 'half' ? 'Expand' : 'Show less'}</button>}
          </div>
          <div className="panel-heading"><Icon name="layers" /><h2>Layers</h2></div>
          <div className="layer-list" id="layer-list">
          {layers.map(renderLayer)}
          <section className="layer cardiovascular-parent" aria-label="Cardiovascular System">
            <div className="layer-row">
              <button type="button" role="checkbox" className="layer-switch" aria-labelledby="cardiovascular-label"
                aria-checked={cardiovascularState === 'mixed' ? 'mixed' : cardiovascularState === 'on'}
                disabled={contextLost} onClick={toggleCardiovascular}>
                <span className="layer-color cardiovascular-system" />
                <span className="layer-name" id="cardiovascular-label">Cardiovascular System</span>
                <span aria-hidden="true" className="switch-state">
                  {cardiovascularState === 'mixed' ? 'Mixed' : cardiovascularState === 'on' ? 'On' : 'Off'}
                </span>
              </button>
              <button type="button" className="coverage-toggle icon-button"
                aria-label="Coverage for Cardiovascular System" aria-controls="cardiovascular-coverage"
                aria-expanded={coverageOpen === 'cardiovascular-system'} title="Coverage information"
                onClick={() => setCoverageOpen(coverageOpen === 'cardiovascular-system' ? null : 'cardiovascular-system')}>
                <Icon name="info" />
              </button>
              <button type="button" className="cardiovascular-expand icon-button"
                aria-label={`${cardiovascularExpanded ? 'Collapse' : 'Expand'} Cardiovascular System`}
                aria-controls="cardiovascular-children" aria-expanded={cardiovascularExpanded}
                onClick={() => setCardiovascularExpanded(value => !value)}>
                <Icon name={cardiovascularExpanded ? 'up' : 'down'} />
              </button>
            </div>
            {coverageOpen === 'cardiovascular-system' && <div className="coverage cardiovascular-coverage"
              id="cardiovascular-coverage">
              <strong>{coverage['cardiovascular-system']!.title}</strong>
              <p>{coverage['cardiovascular-system']!.description}</p>
            </div>}
            <div className="cardiovascular-actions" role="group" aria-label="Cardiovascular System actions">
              <button type="button" className="layer-action" aria-label="Focus Cardiovascular System"
                disabled={contextLost || !cardiovascularFocusable} onClick={() => {
                  focusCardiovascular()
                }}>Focus</button>
              <button type="button" className="layer-action" id="cardiovascular-isolate"
                aria-label="Isolate Cardiovascular System"
                disabled={contextLost || isolation?.requested === 'cardiovascular-system'}
                onClick={() => isolate('cardiovascular-system')}>Isolate</button>
              {cardiovascularState === 'mixed' && !isolation && <button type="button" className="layer-action"
                onClick={hideAllCardiovascular}>Hide all</button>}
            </div>
            {cardiovascularExpanded && <div className="cardiovascular-children" id="cardiovascular-children"
              role="group" aria-label="Cardiovascular System child layers">
              {cardiovascularLayers.map(renderLayer)}
            </div>}
          </section>
          <button className="reset-viewer" type="button" disabled={contextLost} onClick={resetViewer}>
            <Icon name="reset" />Reset viewer
          </button>
          </div>
        </aside>
        <main className="stage">
          <div className="viewport" ref={viewport} tabIndex={0} role="region" aria-label="Interactive anatomy viewport"
            aria-describedby="camera-hint" onKeyDown={workspaceKeys}>
            {contextLost ? rendererFallback : (
              <RendererBoundary key={rendererAttempt} onFailure={loseContext}>
                <Canvas frameloop="demand" dpr={[1, 1.5]} resize={{ debounce: 0 }}
                  camera={{ fov: 33, near: 0.008, far: 30, position: [0, 0.9, 4] }}
                  onPointerMissed={event => {
                    if (event.button === 0) clearSelection(false)
                  }}
                  fallback={rendererFallback}>
                  <AtlasScene navigation={navigation} layerStates={presentation}
                    onLoad={onLoad} onContextLost={loseContext} selection={selection} onSelect={setSelection} />
                </Canvas>
              </RendererBoundary>
            )}
          </div>
          <div className="stage-top">
            <button type="button" ref={panelToggle} className="panel-toggle" aria-controls="layer-controls"
              aria-expanded={panelOpen && !clean}
              hidden={clean} onClick={() => setPanelOpen(value => !value)}>
              <Icon name="panel" /><span>{panelOpen ? 'Hide panel' : 'Show panel'}</span>
            </button>
            {!contextLost && selection && <div className="selection-feedback">
              <span aria-live="polite" aria-atomic="true">{selection.target.label}</span>
              <button type="button" className="layer-action" onClick={() => clearSelection()}>Clear selection</button>
            </div>}
            {!contextLost && isolation && requested && <div className="isolation-bar">
              <span role="status">{isolationStatus}</span>
              {isolationFailed && <button type="button" className="layer-action"
                aria-label={`Retry ${isolationLabel(requested)}`} onClick={retryIsolation}>Retry</button>}
              <button type="button" className="layer-action" ref={isolationAction} onClick={endIsolation}>
                {isolated === requested ? 'Restore view' : 'Cancel isolation'}
              </button>
            </div>}
            {!contextLost && !isolation && !clean && <span role="status" className="stage-status"><i />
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
              if (failed) { setClean(false); setPanelOpen(true); setSheet('half'); (matchMedia(wideWorkspace).matches ? panelToggle : sheetToggle).current?.focus() }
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
