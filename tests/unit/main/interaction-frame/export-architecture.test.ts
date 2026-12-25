// Ticket 52: SVG, Modell-JSON und Offline-Bericht einer Architekturansicht über den Exportweg aus Ticket 24. Alle drei
// entstehen aus der gemerkten Fassung und sind ohne aktive Zugänge lesbar: kein Skript, kein Verweis auf die App, kein
// fremder Abruf. Das Modell-JSON lässt sich wieder als Modell lesen; eine unbekannte Sicht ist `invalid_input`.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import { describe, expect, it } from 'vitest'
import { createInteractionExport } from '@src/main/interaction-frame'
import { interactionExport as exportCatalog } from '@src/shared/i18n/de/interaction-export'
import { interactions } from '@src/shared/i18n/de/interactions'
import { readC4ModelJson } from '@src/shared/interactions/c4/read'
import { NOTHING_PRIVATE } from '@src/shared/interactions/export/document'
import { exportWordsOf } from '@src/shared/interactions/export/html'
import { fakeExportFiles, fakeExportRenderer } from '@tests/fakes/interaction-export'
import { opened, T0 } from '../../shared/interactions/interactions.testutil'

const architecture = {
  requestKey: 'arch-1',
  purpose: 'report',
  mode: 'informational',
  content: { type: 'architecture', ...c4.model }
}

function setup() {
  const files = fakeExportFiles()
  const exporter = createInteractionExport<string>({
    versions: () => [],
    viewOf: () => undefined,
    renderer: fakeExportRenderer().renderer,
    files: files.files,
    chooseTarget: async (_page, suggestion) => `C:/Ziel/${suggestion.name}`,
    words: () => exportWordsOf(exportCatalog, interactions),
    now: () => T0 + 9
  })
  return { exporter, written: files.written }
}

const request = (format: 'svg' | 'model' | 'html' | 'json', viewId?: string) => ({
  version: 1,
  format,
  selection: NOTHING_PRIVATE,
  ...(viewId !== undefined && { viewId })
})

/** Nichts, was ohne App etwas tun oder nachladen würde. */
function expectOffline(text: string) {
  // „Minimap: beantwortet Frage“ ist lesbarer Text; ein Verweis hat nach dem Doppelpunkt kein Leerzeichen.
  expect(text).not.toMatch(
    /<script|javascript:|minimap:(?=\S)|minimap-interaction:|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i
  )
  expect(text).not.toMatch(/\son[a-z]+=/i)
  expect(text).not.toMatch(/(?:href|src)=/i)
}

describe('Export einer Architekturansicht (Ticket 52)', () => {
  it('bietet SVG und Modell-JSON nur für architecture an', () => {
    const { exporter } = setup()
    expect(exporter.preview(opened(architecture, 'i52'), 1)).toMatchObject({
      formats: ['html', 'pdf', 'png', 'json', 'svg', 'model']
    })
    expect(exporter.preview(opened(), 1)).toMatchObject({ formats: ['html', 'pdf', 'png', 'json'] })
  })

  it('schreibt die Ausgangssicht als SVG ohne aktive Zugänge, eine genannte Sicht auf Wunsch', async () => {
    const { exporter, written } = setup()
    const interaction = opened(architecture, 'i52')
    expect(await exporter.run(interaction, request('svg'), 'w1')).toEqual({ status: 'written' })
    const svg = [...written.entries()].find(([path]) => path.endsWith('.svg'))?.[1] ?? ''
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/)
    expect(svg).toContain('<title>Minimap im Kontext</title>')
    expect(svg).toContain('Systemkontext · Stand ')
    expect(svg).toContain('Minimap')
    expectOffline(svg)
    written.clear()
    expect(await exporter.run(interaction, request('svg', 'component'), 'w1')).toEqual({ status: 'written' })
    const component = [...written.values()][0] ?? ''
    expect(component).toContain('<title>Im Hauptprozess</title>')
  })

  it('weist eine unbekannte Sicht und SVG für einen anderen Typ ab', async () => {
    const { exporter, written } = setup()
    expect(await exporter.run(opened(architecture, 'i52'), request('svg', 'fehlt'), 'w1')).toEqual({
      reason: 'invalid_input',
      path: '/viewId'
    })
    expect(await exporter.run(opened(), request('svg'), 'w1')).toEqual({ reason: 'unsupported', path: '/format' })
    expect(written.size).toBe(0)
  })

  it('schreibt das Modell als JSON, das der Editor wieder einlesen kann', async () => {
    const { exporter, written } = setup()
    expect(await exporter.run(opened(architecture, 'i52'), request('model'), 'w1')).toEqual({ status: 'written' })
    const [path, text] = [...written.entries()][0] ?? ['', '']
    expect(path).toMatch(/-v1-model\.json$/)
    const read = readC4ModelJson(text)
    expect('reason' in read ? read : read.model).toEqual(c4.model)
  })

  it('der Offline-Bericht zeigt Sicht, Belege nach Zustand und Hinweise mit IDs, ohne aktive Zugänge', async () => {
    const { exporter, written } = setup()
    expect(await exporter.run(opened(architecture, 'i52'), request('html'), 'w1')).toEqual({ status: 'written' })
    const html = [...written.values()][0] ?? ''
    expect(html).toContain('<figure><svg')
    expect(html).toContain('Belege')
    expect(html).toContain('Annahme')
    expect(html).toContain('Ungeprüft')
    expect(html).toContain('<code>assumption.mini</code>')
    expectOffline(html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''))
  })

  // 52/3: Wer den Bericht ohne App liest, kennt die IDs des Modells nicht; Namen stehen vorn, die ID daneben.
  it('nennt Belege und Hinweise mit dem Namen des Elements, die ID nur dazu', async () => {
    const { exporter, written } = setup()
    await exporter.run(opened(architecture, 'i52'), request('html'), 'w1')
    const html = [...written.values()][0] ?? ''
    const evidence = html.slice(html.indexOf('<h2>Belege</h2>'))
    expect(evidence).toContain('Minimap <code>mini</code>')
    expect(evidence).toContain('Hauptprozess <code>main</code>')
    expect(evidence).toMatch(/Quelle fehlt · Minimap <code>assumption\.mini<\/code>/)
  })
})
