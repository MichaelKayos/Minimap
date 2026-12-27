import { beforeEach, describe, expect, it, vi } from 'vitest'
import { electron, setup as setupWith, shown } from './guest-electron-fake'

vi.mock('electron', async () => (await import('./guest-electron-fake')).electronModule)

const { electronBrowserHost } = await import('@src/main/adapters/electron/browser-host')

beforeEach(() => {
  electron.views.length = 0
  electron.sessions.clear()
})

async function placed() {
  const parts = setupWith(electronBrowserHost)
  const document = await parts.open()
  if ('reason' in document) throw new Error('offen')
  parts.host.place('t1', shown(1))
  const contents = parts.view().webContents
  const answers: Record<string, unknown> = {}
  contents.debugger.sendCommand.mockImplementation(async (method: string) => {
    const found = answers[method]
    return (typeof found === 'function' ? found() : found) ?? {}
  })
  return { ...parts, document, contents, answers }
}

const calls = (contents: { debugger: { sendCommand: { mock: { calls: unknown[][] } } } }, method: string) =>
  contents.debugger.sendCommand.mock.calls.filter(([name]) => name === method).map(([, params]) => params)

describe('Markieren am Gast (design-studio/13)', () => {
  it('trifft in Dokumentkoordinaten: zum Punkt im Viewport kommt der Rollweg', async () => {
    const { host, document, contents, answers } = await placed()
    answers['Page.getLayoutMetrics'] = { cssVisualViewport: { pageX: 10, pageY: 300 } }
    answers['DOM.getNodeForLocation'] = { backendNodeId: 7 }
    expect(await host.hitTest(document, { x: 50.4, y: 410 })).toEqual({ ...document, backendNodeId: 7 })
    expect(calls(contents, 'DOM.getNodeForLocation')).toEqual([
      { x: 60, y: 710, includeUserAgentShadowDOM: false, ignorePointerEventsNone: true }
    ])
  })

  it('meldet den Umriss im Viewport aus dem Box-Modell', async () => {
    const { host, document, answers } = await placed()
    answers['DOM.getBoxModel'] = { model: { border: [20, -240, 120, -240, 120, -210, 20, -210] } }
    expect(await host.outline({ ...document, backendNodeId: 7 })).toEqual({ x: 20, y: -240, width: 100, height: 30 })
  })

  it('baut den Anker aus CDP und der isolierten Welt, ohne Eingabewert und ohne andere Attribute', async () => {
    const { host, document, contents, answers } = await placed()
    contents.url = 'http://localhost:5173/#/kunden?seite=2'
    Object.assign(answers, {
      'DOM.describeNode': {
        node: {
          localName: 'input',
          attributes: ['data-testid', 'name-field', 'value', 'GEHEIM', 'aria-describedby', 'x']
        }
      },
      'Accessibility.getPartialAXTree': {
        nodes: [
          { nodeId: '1', role: { value: 'form' }, name: { value: 'Kunde' }, backendDOMNodeId: 4 },
          {
            nodeId: '2',
            parentId: '1',
            role: { value: 'textbox' },
            name: { value: 'Name' },
            value: { value: 'GETIPPT' },
            backendDOMNodeId: 9
          }
        ]
      },
      'DOM.getBoxModel': { model: { border: [20, 100, 220, 100, 220, 130, 20, 130] } },
      'Page.getLayoutMetrics': { cssVisualViewport: { pageX: 0, pageY: 50 } },
      'DOM.pushNodesByBackendIdsToFrontend': { nodeIds: [12] },
      'CSS.getComputedStyleForNode': { computedStyle: [{ name: 'display', value: 'block' }] },
      'Page.getFrameTree': { frameTree: { frame: { id: 'F1' } } },
      'Page.createIsolatedWorld': { executionContextId: 5 },
      'DOM.resolveNode': { object: { objectId: 'o1' } },
      'Runtime.callFunctionOn': {
        result: {
          value: {
            path: ['label', 'form', 'main'],
            keys: ['name-field'],
            self: { unsafe: false, text: '', key: 'name-field' },
            ancestors: [{ unsafe: false, text: '', key: 'kunde-form' }]
          }
        }
      }
    })
    const marked = await host.anchor({ ...document, backendNodeId: 9 })
    expect(marked).toEqual({
      anchor: {
        route: '/kunden',
        viewport: { width: 126, height: 64 },
        tag: 'input',
        role: 'textbox',
        name: 'Name',
        testId: 'name-field',
        classes: [],
        ancestors: [{ role: 'form', name: 'Kunde', key: 'kunde-form' }],
        path: ['label', 'form', 'main'],
        box: { x: 20, y: 150, width: 200, height: 30 },
        styles: { display: 'block' },
        keys: ['name-field']
      },
      box: { x: 20, y: 100, width: 200, height: 30 }
    })
    expect(JSON.stringify(marked)).not.toMatch(/GEHEIM|GETIPPT|aria-describedby/u)
    // Die Vorfahren gehen als Argumente in die isolierte Welt; die Welt entsteht einmal je Dokument.
    expect(calls(contents, 'DOM.resolveNode')).toEqual([
      { backendNodeId: 9, executionContextId: 5, objectGroup: 'minimap-studio-anchor' },
      { backendNodeId: 4, executionContextId: 5, objectGroup: 'minimap-studio-anchor' }
    ])
    expect(calls(contents, 'Runtime.callFunctionOn')[0]).toMatchObject({
      objectId: 'o1',
      arguments: [{ objectId: 'o1' }],
      returnByValue: true
    })
    await host.anchor({ ...document, backendNodeId: 9 })
    expect(calls(contents, 'Page.createIsolatedWorld')).toHaveLength(1)
    expect(calls(contents, 'Runtime.releaseObjectGroup')).toHaveLength(2)
  })

  it('weist eine fremde Antwort der isolierten Welt mit failed ab', async () => {
    const { host, document, answers } = await placed()
    Object.assign(answers, {
      'DOM.getBoxModel': { model: { border: [] } },
      'Accessibility.getPartialAXTree': { nodes: [] },
      'DOM.pushNodesByBackendIdsToFrontend': { nodeIds: [1] },
      'CSS.getComputedStyleForNode': { computedStyle: [] },
      'Page.createIsolatedWorld': { executionContextId: 5 },
      'DOM.resolveNode': { object: { objectId: 'o1' } },
      'Runtime.callFunctionOn': { result: { value: { path: 'kein Pfad' } } }
    })
    expect(await host.anchor({ ...document, backendNodeId: 9 })).toEqual({ reason: 'failed' })
  })

  it('nennt die Kandidaten aus dem ganzen Baum und weist eine ältere Generation ab', async () => {
    const { host, document, contents, answers } = await placed()
    answers['Accessibility.getFullAXTree'] = {
      nodes: [{ nodeId: '2', role: { value: 'button' }, name: { value: 'Kunde anlegen' }, backendDOMNodeId: 2 }]
    }
    expect(await host.candidates(document)).toEqual([{ backendNodeId: 2, role: 'button', name: 'Kunde anlegen' }])
    contents.navigateTo('http://localhost:5173/neu')
    expect(await host.candidates(document)).toEqual({ reason: 'stale-document' })
    expect(await host.anchor({ ...document, backendNodeId: 2 })).toEqual({ reason: 'stale-document' })
  })

  it('schneidet beim Einfrieren mit Emulation den Teil des Bildes heraus, den die View zeigt', async () => {
    const { host, view } = await placed()
    const crop = vi.fn(() => ({
      getSize: () => ({ width: 1152, height: 720 }),
      toJPEG: () => Buffer.from([1])
    }))
    view().webContents.capturePage.mockResolvedValueOnce({
      getSize: () => ({ width: 2880, height: 1800 }),
      toJPEG: () => Buffer.from([0]),
      crop
    } as never)
    // Zoom 1,25: 460,8 × 288 ergibt die View 576 × 360 DIP; die Seite sieht 1440 × 900.
    host.place('t1', {
      generation: 2,
      rect: { x: 0, y: 0, width: 460.8, height: 288 },
      layout: { width: 1440, height: 900 }
    })
    const frozen = await host.freeze('t1')
    expect(crop).toHaveBeenCalledWith({ x: 0, y: 0, width: 1152, height: 720 })
    expect(frozen).toMatchObject({ size: { width: 1152, height: 720 }, viewport: { width: 1440, height: 900 } })
  })
})
