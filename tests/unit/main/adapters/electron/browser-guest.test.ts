import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { boxOf, electron, setup as setupWith, shown } from './guest-electron-fake'

vi.mock('electron', async () => (await import('./guest-electron-fake')).electronModule)

const { electronBrowserHost } = await import('@src/main/adapters/electron/browser-host')
const setup = () => setupWith(electronBrowserHost)

/** Antworten je CDP-Methode; was fehlt, ist `{}`. */
function answer(
  contents: { debugger: { sendCommand: { mockImplementation: (fn: never) => unknown } } },
  answers: Record<string, object>
) {
  contents.debugger.sendCommand.mockImplementation((async (method: string) => answers[method] ?? {}) as never)
}

beforeEach(() => {
  electron.views.length = 0
  electron.boxes.length = 0
  electron.sessions.clear()
})
afterEach(() => void vi.useRealTimers())

describe('View-Adapter: Lage, Tabwechsel und Einfrieren', () => {
  it('setzt Rechteck × Zoom der App-Seite nach außen gerundet und verwirft ältere Generationen', async () => {
    const { host, open, view, window } = setup()
    await open()
    host.place('t1', shown(2))
    expect(boxOf(view()).setBounds).toHaveBeenLastCalledWith({ x: 12, y: 25, width: 126, height: 64 })
    expect(view().setBounds).toHaveBeenLastCalledWith({ x: 0, y: 0, width: 126, height: 64 })
    expect(window.contentView.addChildView).toHaveBeenCalledOnce()
    host.place('t1', { generation: 1, shown: false })
    expect(window.contentView.removeChildView).not.toHaveBeenCalled()
    host.place('t1', { generation: 3, shown: false })
    expect(window.contentView.removeChildView).toHaveBeenCalledWith(boxOf(view()))
  })

  it('zeigt nur den sichtbaren Teil: Der Container schneidet ab, die View behält Größe und Lage', async () => {
    const { host, open, view } = setup()
    await open()
    host.place('t1', {
      generation: 1,
      rect: { x: 10, y: 20, width: 100, height: 200 },
      clip: { x: 10, y: 60, width: 100, height: 80 }
    })
    expect(boxOf(view()).setBounds).toHaveBeenLastCalledWith({ x: 12, y: 75, width: 126, height: 100 })
    expect(view().setBounds).toHaveBeenLastCalledWith({ x: 0, y: -50, width: 126, height: 250 })
  })

  it('schaltet JS-Dialoge schon in der View ab, bevor CDP sie abfangen kann (S16)', async () => {
    const { open, view } = setup()
    await open()
    expect(view().options.webPreferences).toMatchObject({ disableDialogs: true, sandbox: true })
  })

  it('fragt einen abgenommenen (inaktiven) Tab nicht über CDP', async () => {
    const { host, open, view } = setup()
    const document = await open()
    if ('reason' in document) throw new Error('offen')
    expect(await host.hitTest(document, { x: 1, y: 1 })).toEqual({ reason: 'hidden' })
    expect(await host.freeze('t1')).toEqual({ reason: 'hidden' })
    expect(view().webContents.debugger.sendCommand).not.toHaveBeenCalled()
    expect(view().webContents.capturePage).not.toHaveBeenCalled()
  })

  it('friert als JPEG ein, verbirgt nur mit der passenden Aufnahme, gibt den Fokus der App und taut auf', async () => {
    const { host, open, view, window } = setup()
    const document = await open()
    if ('reason' in document) throw new Error('offen')
    host.place('t1', shown(1))
    const frozen = await host.freeze('t1')
    expect(frozen).toEqual({
      frozenId: 'f1',
      document: { tabId: 't1', documentEpoch: 1 },
      size: { width: 2000, height: 1400 },
      // Die View: Rechteck × Zoom 1,25, nach außen gerundet; ohne Emulation ist das die Layoutgröße.
      viewport: { width: 126, height: 64 },
      // Der Rollweg beim Einfrieren, für die Marker der Rückmeldungen (design-studio/15).
      scroll: { x: 0, y: 0 },
      jpeg: new Uint8Array([0xff, 0xd8, 85])
    })
    expect(await host.freeze('t1')).toEqual({ reason: 'busy' })
    // Beim Einfrieren fragt der Adapter den Rollweg ab (design-studio/15); ab hier zählt nur die Aufnahme.
    view().webContents.debugger.sendCommand.mockClear()
    host.hide('t1', 'anders')
    expect(view().setVisible).not.toHaveBeenCalled()
    host.hide('t1', 'f1')
    expect(view().setVisible).toHaveBeenCalledWith(false)
    expect(window.webContents.focus).toHaveBeenCalledOnce()
    // Bei verborgener View hängt `Page.captureScreenshot`: nie gerufen. Eingefroren schneidet die
    // Aufnahme aus dem Bild (2000 × 1400 Pixel für 126 × 64 CSS-Pixel), design-studio/14.
    expect(await host.capture(document, { x: 0, y: 0, width: 10, height: 10 })).toMatchObject({
      png: new Uint8Array([0x89, 0, 0, 159, 219]),
      size: { width: 159, height: 219 },
      viewport: { width: 126, height: 64 }
    })
    expect(view().webContents.debugger.sendCommand).not.toHaveBeenCalled()
    // Hit-Test geht auf der eingefrorenen Aufnahme weiter.
    answer(view().webContents, { 'DOM.getNodeForLocation': { backendNodeId: 3 } })
    expect(await host.hitTest(document, { x: 4.6, y: 5 })).toEqual({ ...document, backendNodeId: 3 })
    expect(view().webContents.debugger.sendCommand).toHaveBeenCalledWith('DOM.getNodeForLocation', {
      x: 5,
      y: 5,
      includeUserAgentShadowDOM: false,
      ignorePointerEventsNone: true
    })
    host.thaw('t1')
    expect(view().setVisible).toHaveBeenLastCalledWith(true)
  })

  it('nimmt die Aufnahme mit Page.captureScreenshot in Gerätepixeln, solange die View sichtbar ist', async () => {
    const { host, open, view } = setup()
    const document = await open()
    if ('reason' in document) throw new Error('offen')
    host.place('t1', shown(1))
    const png = Buffer.alloc(24)
    png.writeUInt32BE(400, 16)
    png.writeUInt32BE(96, 20)
    answer(view().webContents, {
      'Page.getLayoutMetrics': { cssVisualViewport: { pageX: 0, pageY: 300 } },
      'Page.captureScreenshot': { data: png.toString('base64') }
    })
    expect(await host.capture(document, { x: 45, y: 65, width: 200, height: 48 })).toEqual({
      png: new Uint8Array(png),
      size: { width: 400, height: 96 },
      viewport: { width: 126, height: 64 },
      scale: 2
    })
    // Der Ausschnitt rechnet in Dokumentkoordinaten: Der Rollweg kommt dazu.
    expect(view().webContents.debugger.sendCommand).toHaveBeenCalledWith('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 45, y: 365, width: 200, height: 48, scale: 1 }
    })
  })
})

describe('View-Adapter: CDP, Absturz und Debugger', () => {
  async function placed() {
    const parts = setup()
    const document = await parts.open()
    if ('reason' in document) throw new Error('offen')
    parts.host.place('t1', shown(1))
    return { ...parts, document, contents: parts.view().webContents }
  }

  it('weist eine Referenz einer älteren Generation ab, auch nach Wechsel der Herkunft', async () => {
    const { host, document, contents } = await placed()
    contents.navigateTo('http://127.0.0.1:4000/')
    expect(await host.describe({ ...document, backendNodeId: 3 })).toEqual({ reason: 'stale-document' })
    expect(await host.hitTest(document, { x: 1, y: 1 })).toEqual({ reason: 'stale-document' })
    expect(contents.debugger.sendCommand).not.toHaveBeenCalled()
  })

  it('weist eine Antwort ab, die erst nach einem neuen Dokument kommt', async () => {
    const { host, document, contents } = await placed()
    contents.debugger.sendCommand.mockImplementationOnce(async () => {
      contents.navigateTo('http://localhost:5173/neu')
      return { backendNodeId: 3 }
    })
    expect(await host.hitTest(document, { x: 1, y: 1 })).toEqual({ reason: 'stale-document' })
  })

  it('beendet nach einem Absturz laufende und neue Aufrufe sofort mit crashed; Neuladen geht wieder', async () => {
    const { host, document, contents, events } = await placed()
    contents.debugger.sendCommand.mockImplementationOnce(() => new Promise(() => {}))
    const running = host.hitTest(document, { x: 1, y: 1 })
    contents.emit('render-process-gone', {}, { reason: 'crashed' })
    expect(await running).toEqual({ reason: 'crashed' })
    expect(events).toContainEqual({ kind: 'crashed', tabId: 't1' })
    expect(await host.hitTest({ tabId: 't1', documentEpoch: 2 }, { x: 1, y: 1 })).toEqual({ reason: 'crashed' })
    expect(await host.freeze('t1')).toEqual({ reason: 'crashed' })
    // Ein Titel nach dem Absturz ist kein neues Dokument: Der Tab bleibt beendet.
    const before = events.length
    contents.emit('page-title-updated', {}, 'Neu')
    expect(events).toHaveLength(before)
    const reload = host.navigate('t1', { kind: 'reload' })
    contents.navigateTo('http://localhost:5173/')
    // Absturz und Neuladen: je ein neues Dokument.
    expect(await reload).toEqual({ tabId: 't1', documentEpoch: 3 })
    answer(contents, { 'DOM.getNodeForLocation': { backendNodeId: 4 } })
    expect(await host.hitTest({ tabId: 't1', documentEpoch: 3 }, { x: 1, y: 1 })).toMatchObject({ backendNodeId: 4 })
  })

  it('endet nach 2 s mit timeout, wenn CDP nicht antwortet', async () => {
    const { host, document, contents } = await placed()
    vi.useFakeTimers()
    contents.debugger.sendCommand.mockImplementationOnce(() => new Promise(() => {}))
    const waiting = host.hitTest(document, { x: 1, y: 1 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(await waiting).toEqual({ reason: 'timeout' })
  })

  it('meldet einen gelösten Debugger und antwortet dann mit capability-unavailable; Neuladen hängt ihn wieder an', async () => {
    const { host, document, contents, events } = await placed()
    contents.debugger.attached = false
    contents.debugger.emit('detach', {}, 'target closed')
    expect(events).toContainEqual({ kind: 'debugger-detached', tabId: 't1' })
    expect(await host.hitTest(document, { x: 1, y: 1 })).toEqual({ reason: 'capability-unavailable' })
    const reload = host.navigate('t1', { kind: 'reload' })
    expect(contents.debugger.attach).toHaveBeenCalledTimes(2)
    contents.navigateTo('http://localhost:5173/')
    await reload
  })

  it('ergibt capability-unavailable, wenn ein zweites Anhängen scheitert', async () => {
    const { host, contents, events } = await placed()
    contents.debugger.attached = false
    contents.debugger.emit('detach', {}, 'replaced_with_devtools')
    contents.debugger.attach.mockImplementationOnce(() => {
      throw new Error('Debugger is already attached to the target')
    })
    const reload = host.navigate('t1', { kind: 'reload' })
    contents.navigateTo('http://localhost:5173/')
    const again = await reload
    if ('reason' in again) throw new Error('neu geladen')
    expect(await host.hitTest(again, { x: 1, y: 1 })).toEqual({ reason: 'capability-unavailable' })
    expect(events.filter((event) => event.kind === 'debugger-detached')).toHaveLength(2)
    expect(contents.debugger.sendCommand).not.toHaveBeenCalled()
  })

  it('beschreibt ein Element mit Rolle, Test-ID, Vorfahren, Box und Stilen, ohne den Wert eines Feldes', async () => {
    const { host, document, contents } = await placed()
    const answers: Record<string, object> = {
      'DOM.describeNode': { node: { localName: 'input', attributes: ['data-testid', 'passwort'] } },
      'Accessibility.getPartialAXTree': {
        nodes: [
          { nodeId: '1', role: { value: 'form' }, name: { value: 'Anmelden' } },
          {
            nodeId: '9',
            parentId: '1',
            role: { value: 'textbox' },
            name: { value: 'Passwort' },
            value: { value: 'geheim' },
            backendDOMNodeId: 9
          }
        ]
      },
      'DOM.getBoxModel': { model: { border: [0, 0, 100, 0, 100, 20, 0, 20] } },
      'DOM.pushNodesByBackendIdsToFrontend': { nodeIds: [12] },
      'CSS.getComputedStyleForNode': { computedStyle: [{ name: 'display', value: 'block' }] }
    }
    contents.debugger.sendCommand.mockImplementation(async (method: string) => answers[method] ?? {})
    const facts = await host.describe({ ...document, backendNodeId: 9 })
    expect(facts).toEqual({
      role: 'textbox',
      name: 'Passwort',
      testId: 'passwort',
      ancestors: [{ role: 'form', name: 'Anmelden' }],
      box: { x: 0, y: 0, width: 100, height: 20 },
      styles: { display: 'block' }
    })
    expect(JSON.stringify(facts)).not.toContain('geheim')
    expect(contents.debugger.sendCommand).toHaveBeenCalledWith('CSS.getComputedStyleForNode', { nodeId: 12 })
    // DOM und CSS je Dokument nur einmal einschalten.
    await host.describe({ ...document, backendNodeId: 9 })
    const enables = contents.debugger.sendCommand.mock.calls.filter(([method]) => method === 'CSS.enable')
    expect(enables).toHaveLength(1)
  })
})

describe('View-Adapter: Viewport über CDP-Emulation (design-studio/12)', () => {
  const mobile = (generation: number) => ({
    generation,
    rect: { x: 40, y: 60, width: 390, height: 844 },
    layout: { width: 390, height: 844 }
  })
  const emulations = (contents: { debugger: { sendCommand: { mock: { calls: unknown[][] } } } }) =>
    contents.debugger.sendCommand.mock.calls.filter(([method]) => String(method).startsWith('Emulation.'))

  it('setzt die Layoutgröße mit dem Maßstab aus View und Layout, nur bei Änderung, und hebt sie für „An Fläche anpassen“ auf', async () => {
    const { host, open, view, window } = setup()
    window.webContents.getZoomFactor.mockReturnValue(1)
    await open()
    const contents = view().webContents
    host.place('t1', mobile(1))
    expect(boxOf(view()).setBounds).toHaveBeenLastCalledWith({ x: 40, y: 60, width: 390, height: 844 })
    expect(contents.debugger.sendCommand).toHaveBeenLastCalledWith('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 0,
      mobile: false,
      scale: 1
    })
    host.place('t1', mobile(2))
    expect(emulations(contents)).toHaveLength(1)
    host.place('t1', {
      generation: 3,
      rect: { x: 0, y: 40, width: 864, height: 540 },
      layout: { width: 1440, height: 900 }
    })
    expect(contents.debugger.sendCommand).toHaveBeenLastCalledWith(
      'Emulation.setDeviceMetricsOverride',
      expect.objectContaining({ width: 1440, height: 900, scale: 0.6 })
    )
    // Verborgen ändert die Emulation nicht.
    host.place('t1', { generation: 4, shown: false })
    expect(emulations(contents)).toHaveLength(2)
    host.place('t1', shown(5))
    expect(contents.debugger.sendCommand).toHaveBeenLastCalledWith('Emulation.clearDeviceMetricsOverride', {})
    host.place('t1', shown(6))
    expect(emulations(contents)).toHaveLength(3)
  })

  it('setzt die Emulation nach einem neu angehängten Debugger und nach einem Absturz erneut, nie während der Gast beendet ist', async () => {
    const { host, open, view } = setup()
    await open()
    const contents = view().webContents
    host.place('t1', mobile(1))
    expect(emulations(contents)).toHaveLength(1)
    contents.debugger.attached = false
    contents.debugger.emit('detach', {}, 'target closed')
    const reload = host.navigate('t1', { kind: 'reload' })
    contents.navigateTo('http://localhost:5173/')
    await reload
    expect(emulations(contents)).toHaveLength(2)

    contents.emit('render-process-gone', {}, { reason: 'crashed' })
    host.place('t1', { ...mobile(2), layout: { width: 1440, height: 900 } })
    expect(emulations(contents)).toHaveLength(2)
    const again = host.navigate('t1', { kind: 'reload' })
    contents.navigateTo('http://localhost:5173/')
    await again
    expect(emulations(contents)).toHaveLength(3)
    expect(contents.debugger.sendCommand).toHaveBeenLastCalledWith(
      'Emulation.setDeviceMetricsOverride',
      expect.objectContaining({ width: 1440, height: 900 })
    )
  })

  it('versucht es nach einer abgewiesenen Emulation bei der nächsten Lage wieder', async () => {
    const { host, open, view } = setup()
    await open()
    const contents = view().webContents
    contents.debugger.sendCommand.mockRejectedValueOnce(new Error('Target closed'))
    host.place('t1', mobile(1))
    await vi.waitFor(() => expect(emulations(contents)).toHaveLength(1))
    await new Promise((done) => setTimeout(done, 0))
    host.place('t1', mobile(2))
    await vi.waitFor(() => expect(emulations(contents)).toHaveLength(2))
  })

  it('trägt die Layoutgröße zum neuen Gast, wenn eine andere Quelle ihn ersetzt', async () => {
    const { host, open, view } = setup()
    await open()
    host.place('t1', mobile(1))
    const other = { kind: 'url', origin: 'http://127.0.0.1:4000', route: '/' } as const
    const navigated = host.navigate('t1', { kind: 'load', address: other })
    await vi.waitFor(() => expect(electron.views).toHaveLength(2))
    const next = view().webContents
    await vi.waitFor(() => expect(next.loadURL).toHaveBeenCalled())
    next.navigateTo('http://127.0.0.1:4000/')
    await navigated
    expect(emulations(next)).toHaveLength(1)
  })
})

describe('View-Adapter: Breite aus dev_resize (agent-driven-interactions/62, 63)', () => {
  it('eine neue Platzierung des Prüftabs setzt die Breite nicht zurück', async () => {
    const { host, open, view, window } = setup()
    window.webContents.getZoomFactor.mockReturnValue(1)
    await open()
    host.place('t1', shown(1))
    const contents = view().webContents
    answer(contents, { 'Runtime.evaluate': { result: { value: [600, 400] } } })
    const document = { tabId: 't1', documentEpoch: 1 }
    expect(await host.interact!(document, { kind: 'viewport', width: 600, height: 400 }, () => true)).toBe(true)
    host.place('t1', shown(2))
    const last = contents.debugger.sendCommand.mock.calls
      .filter(([method]) => String(method).startsWith('Emulation.'))
      .at(-1)
    expect(last).toEqual(['Emulation.setDeviceMetricsOverride', expect.objectContaining({ width: 600, height: 400 })])
  })
})
