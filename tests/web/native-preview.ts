import { browser } from '../../src/shared/contract/browser'
import { native } from '../../src/shared/contract/native'
import { emptyGuest, noStoredTabs, type TabSource } from '../../src/shared/browser'
import { devOriginOf } from '../../src/shared/browser-policy'
import type { PreviewState, PreviewRequest } from '../../src/shared/sessions/native-preview'
import type { FakeTransport } from '../support/fake-transport'

const viewport = { width: 960, height: 600 }
const box = { x: 48, y: 118, width: 160, height: 44 }
const button = { backendNodeId: 7, role: 'button', name: 'Create task' }
const script = { id: 'dev', command: 'vite --port 4173', version: 'dev-v1' }
function image(type: string) {
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#152541'
  ctx.font = 'bold 30px sans-serif'
  ctx.fillText('Tasks', 48, 76)
  ctx.fillStyle = '#224fb0'
  ctx.fillRect(box.x, box.y, box.width, box.height)
  ctx.fillStyle = '#fff'
  ctx.font = '17px sans-serif'
  ctx.fillText(button.name, 74, 146)
  return Uint8Array.from(atob(canvas.toDataURL(type).split(',')[1]!), (c) => c.charCodeAt(0))
}

// Der Webtest hat keinen Electron-Gast. Er gibt Bild und ausgewähltes Element über
// denselben Vertrag zurück, ohne Netzwerk, Projektbefehle oder Modellzugriff.
export function previewSession({ answer, emit }: FakeTransport) {
  const state: PreviewState = { cwd: '/nordlicht', scripts: [script], output: '', console: '', server: 'stopped' }
  let epoch = 0
  let serial = 0
  let tab = ''
  let address = ''
  let captureId = ''
  function open(tabId: string, source?: TabSource) {
    if (source) {
      if (source.kind !== 'url' || source.origin !== state.origin) return { reason: 'blocked-origin' } as const
      address = source.origin + source.route
    }
    if (!address) return { reason: 'gone' } as const
    tab = tabId
    const documentEpoch = ++epoch
    const guest = { ...emptyGuest(tabId), url: address, title: 'Tasks', documentEpoch }
    emit(browser.snapshotChanged, { seq: ++serial, guest })
    return { documentEpoch }
  }
  function pick({ tabId, documentEpoch }: { tabId: string; documentEpoch: number }) {
    if (tabId !== tab || documentEpoch !== epoch) return { reason: 'stale-document' } as const
    return {
      backendNodeId: button.backendNodeId,
      documentEpoch,
      box,
      anchor: {
        route: '/',
        viewport,
        tag: 'button',
        role: button.role,
        name: button.name,
        classes: [],
        ancestors: [],
        path: [],
        box,
        styles: {},
        keys: []
      }
    }
  }
  function start(action: Extract<PreviewRequest['action'], { kind: 'start' }>) {
    if (!action.confirmed || action.script.version !== script.version || action.script.command !== script.command)
      return { reason: 'invalid-input' } as const
    state.server = 'running'
    state.output = 'Local: http://localhost:4173/'
    return { value: { ...state } }
  }
  function capture(action: Extract<PreviewRequest['action'], { kind: 'capture' }>) {
    if (!captureId || action.tabId !== tab || action.epoch !== epoch || action.captureId !== captureId)
      return { reason: 'missing' } as const
    return { value: { ...state, image: image('image/png') } }
  }
  answer(native.verifyPreview, ({ grantId }) =>
    grantId === state.agent?.grantId ? { value: 'done' } : { reason: 'permission-required' }
  )
  function permission(action: Extract<PreviewRequest['action'], { kind: 'grant' | 'step' | 'revoke' }>) {
    switch (action.kind) {
      case 'grant':
        state.agent = {
          grantId: 'web',
          tabId: tab,
          scope: action.scope,
          history: [],
          tools: [],
          expiresAt: Date.now() + 900000
        }
        break
      case 'step':
        return { reason: 'unsupported' } as const
      case 'revoke':
        delete state.agent
        break
    }
    return { value: { ...state } }
  }
  function response(action: Exclude<PreviewRequest['action'], { kind: 'grant' | 'step' | 'revoke' }>) {
    switch (action.kind) {
      case 'status':
      case 'poll':
        break
      case 'allow':
        if (typeof devOriginOf(action.origin) !== 'string') return { reason: 'permission-required' } as const
        state.origin = action.origin
        state.console = 'Preview console ready'
        break
      case 'release':
        delete state.agent
        delete state.origin
        state.console = ''
        break
      case 'start':
        return start(action)
      case 'stop':
        state.server = 'stopped'
        state.output = 'Server stopped'
        break
      case 'capture':
        return capture(action)
    }
    return { value: { ...state } }
  }
  answer(native.preview, ({ action }) =>
    action.kind === 'grant' || action.kind === 'step' || action.kind === 'revoke'
      ? permission(action)
      : response(action)
  )
  answer(browser.restore, noStoredTabs)
  answer(browser.save, () => true)
  answer(browser.openTab, ({ tabId, source }) => open(tabId, source))
  answer(browser.navigate, ({ tabId, action }) => open(tabId, action.kind === 'load' ? action.source : undefined))
  answer(browser.history, ({ tabId }) => open(tabId))
  answer(browser.closeTab, () => {
    tab = ''
    address = ''
  })
  answer(browser.freeze, () => ({
    frozenId: 'still',
    documentEpoch: epoch,
    viewport,
    jpeg: image('image/jpeg'),
    scroll: { x: 0, y: 0 }
  }))
  answer(browser.hide, () => {})
  answer(browser.thaw, () => {})
  answer(browser.reportBounds, () => {})
  answer(browser.hover, () => ({ backendNodeId: button.backendNodeId, box }))
  answer(browser.candidates, () => [button])
  answer(browser.pick, pick)
  answer(browser.pickNode, pick)
  answer(browser.capture, ({ rect, documentEpoch, tabId }) => {
    if (tab !== tabId || epoch !== documentEpoch) return { reason: 'stale-document' }
    captureId = 'cp-' + String(++serial).padStart(18, '0')
    return { captureId, documentEpoch, viewport, rect, size: viewport, scale: 1, bytes: 1024 }
  })
  answer(browser.discardCapture, () => {
    captureId = ''
  })
}
