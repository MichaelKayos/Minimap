// Ticket 24 (Q35, Q40): Der Export baut den Stand im Hauptprozess aus der gemerkten Fassung, stellt PDF und PNG aus
// genau dem HTML dar, das auch die HTML-Datei ist, und schreibt erst nach dem Speicherdialog. Abbrechen und Fehler
// schreiben nichts; keine Session, kein Grant und keine Lösung geht ohne Auswahl hinaus.
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import { describe, expect, it } from 'vitest'
import { createInteractionExport } from '@src/main/interaction-frame'
import type { ExportFiles, ExportRenderer } from '@src/main/ports/interaction-export'
import type { CheckpointView } from '@src/shared/interactions/checkpoint'
import { NOTHING_PRIVATE } from '@src/shared/interactions/export/document'
import { interactionExport as exportCatalog } from '@src/shared/i18n/de/interaction-export'
import { exportWordsOf } from '@src/shared/interactions/export/html'
import { interactions } from '@src/shared/i18n/de/interactions'
import type { Interaction } from '@src/shared/interactions/interaction'
import type { StoredVersion } from '@src/shared/interactions/versions'
import { fakeExportFiles, fakeExportRenderer } from '@tests/fakes/interaction-export'
import { sid } from '@tests/fakes/session-id'
import { opened, T0 } from '../../shared/interactions/interactions.testutil'

const words = () => exportWordsOf(exportCatalog, interactions)

interface Setup {
  versions?: StoredVersion[]
  view?: CheckpointView
  target?: string | null
  renderer?: ExportRenderer | undefined
  files?: ExportFiles
}

function setup(interaction: Interaction, options: Setup = {}) {
  const asked: { page: string; name: string; extension: string }[] = []
  const files = fakeExportFiles()
  const exporter = createInteractionExport<string>({
    versions: () => options.versions ?? [],
    viewOf: () => options.view,
    renderer: 'renderer' in options ? options.renderer : fakeExportRenderer().renderer,
    files: options.files ?? files.files,
    chooseTarget: async (page, suggestion) => {
      asked.push({ page, ...suggestion })
      return options.target === undefined ? `C:/Ziel/${suggestion.name}` : options.target
    },
    words,
    now: () => T0 + 9
  })
  return { exporter, asked, written: files.written }
}

const request = (format: 'html' | 'pdf' | 'png' | 'json', version = 1) => ({
  version,
  format,
  selection: NOTHING_PRIVATE
})

describe('Export: Formate aus demselben Stand (Ticket 24)', () => {
  it('schreibt JSON und HTML aus demselben Stand und stellt PDF und PNG aus genau diesem HTML dar', async () => {
    const interaction = opened()
    const { renderer, seen } = fakeExportRenderer()
    const { exporter, written } = setup(interaction, { renderer })
    for (const format of ['json', 'html', 'pdf', 'png'] as const)
      expect(await exporter.run(interaction, request(format), 'w1')).toEqual({ status: 'written' })
    const json = JSON.parse(written.get('C:/Ziel/Wer-soll-zuerst-testen-v1.json') ?? '{}') as Record<string, unknown>
    const html = written.get('C:/Ziel/Wer-soll-zuerst-testen-v1.html') ?? ''
    expect(json).toMatchObject({ interactionId: 'i7', version: 1, exportedAt: T0 + 9, contentType: 'choice' })
    expect(html).toContain('<meta name="minimap-interaction-export" content="i7/v1">')
    expect(json).toMatchObject({ snapshot: 'i7/v1' })
    expect(seen).toEqual([
      { html, format: 'pdf' },
      { html, format: 'png' }
    ])
    expect(written.get('C:/Ziel/Wer-soll-zuerst-testen-v1.pdf')).toBe(`pdf:${html}`)
    expect(written.get('C:/Ziel/Wer-soll-zuerst-testen-v1.png')).toBe(`png:${html}`)
  })

  it('trägt bei einem Bericht in JSON, HTML, PDF und PNG dieselbe Revision und dieselben Befunde, auch später', async () => {
    const interaction = opened(report.example, 'i30')
    const { renderer, seen } = fakeExportRenderer()
    const { exporter, written } = setup(interaction, { renderer })
    await exporter.run(interaction, request('json'), 'w1')
    await exporter.run(interaction, request('pdf'), 'w1')
    await exporter.run(interaction, request('html'), 'w1')
    const [jsonText = '', pdf = '', html = ''] = [...written.values()]
    const json = JSON.parse(jsonText) as { snapshot: string; content: { findings: { id: string }[] } }
    const ids = report.example.content.findings.map(({ id }) => id)
    expect(json.snapshot).toBe(`i30/v1/${report.example.content.revision}`)
    expect(json.content.findings.map(({ id }) => id)).toEqual(ids)
    expect(html).toContain(`content="${json.snapshot}"`)
    for (const id of ids) expect(html).toContain(`<dt>id</dt><dd><span>${id}</span></dd>`)
    expect(pdf).toBe(`pdf:${seen[0]?.html}`)
    expect(seen[0]?.html).toContain(`content="${json.snapshot}"`)
  })

  it('exportiert eine frühere Fassung aus dem Verlauf, nicht die gezeigte', async () => {
    const interaction = { ...opened(), version: 2 }
    const earlier: StoredVersion = {
      version: 1,
      content: { type: 'choice', question: 'Frühere Frage?', options: [] },
      savedAt: T0 - 1
    }
    const { exporter, written } = setup(interaction, { versions: [earlier] })
    expect(await exporter.run(interaction, request('json', 1), 'w1')).toEqual({ status: 'written' })
    const [json] = [...written.values()].map((value) => JSON.parse(value) as Record<string, unknown>)
    expect(json).toMatchObject({ version: 1, current: false, savedAt: T0 - 1, content: earlier.content })
    expect(await exporter.run(interaction, request('json', 7), 'w1')).toEqual({
      reason: 'invalid_input',
      path: '/version'
    })
  })
})

describe('Export: nur nach ausdrücklicher Wahl des Ziels (Ticket 24, Q35)', () => {
  it('fragt über dem Fenster nach dem Ziel, mit Namen und Endung des Formats', async () => {
    const { exporter, asked } = setup(opened())
    await exporter.run(opened(), request('pdf'), 'w1')
    expect(asked).toEqual([{ page: 'w1', name: 'Wer-soll-zuerst-testen-v1.pdf', extension: 'pdf' }])
  })

  // I20: Der Dialog unter Linux hängt die Endung nicht immer an; ohne sie öffnet die Datei kein Programm richtig.
  it('hängt die Endung des Formats an, wenn das gewählte Ziel sie nicht hat', async () => {
    for (const [target, format, expected] of [
      ['C:/Ziel/bericht', 'html', 'C:/Ziel/bericht.html'],
      ['C:/Ziel/bericht.HTML', 'html', 'C:/Ziel/bericht.HTML'],
      ['C:/Ziel/bericht.html', 'json', 'C:/Ziel/bericht.html.json']
    ] as const) {
      const { exporter, written } = setup(opened(), { target })
      expect(await exporter.run(opened(), request(format), 'w1')).toEqual({ status: 'written' })
      expect([...written.keys()]).toEqual([expected])
    }
  })

  it('reicht ein fehlendes Schreibrecht als denied durch und eine zu große Darstellung als too_large', async () => {
    const denied: ExportFiles = { write: async () => ({ reason: 'denied' }) }
    expect(await setup(opened(), { files: denied }).exporter.run(opened(), request('json'), 'w1')).toEqual({
      reason: 'denied'
    })
    const large: ExportRenderer = { render: async () => ({ reason: 'too_large' }) }
    const { exporter, asked } = setup(opened(), { renderer: large })
    expect(await exporter.run(opened(), request('png'), 'w1')).toEqual({ reason: 'too_large' })
    expect(asked).toEqual([])
  })

  it('schreibt nichts, wenn der Dialog abgebrochen wird', async () => {
    const { exporter, written } = setup(opened(), { target: null })
    expect(await exporter.run(opened(), request('html'), 'w1')).toEqual({ status: 'cancelled' })
    expect(written.size).toBe(0)
  })

  it('fragt nicht und schreibt nichts, wenn die Darstellung scheitert', async () => {
    const { exporter, asked, written } = setup(opened(), { renderer: fakeExportRenderer({ fails: true }).renderer })
    expect(await exporter.run(opened(), request('pdf'), 'w1')).toEqual({ reason: 'unavailable' })
    expect(asked).toEqual([])
    expect(written.size).toBe(0)
  })

  it('meldet ein gescheitertes Schreiben als unavailable', async () => {
    const { exporter } = setup(opened(), { files: fakeExportFiles({ fails: true }).files })
    expect(await exporter.run(opened(), request('json'), 'w1')).toEqual({ reason: 'unavailable' })
  })

  it('bietet ohne Darstellung nur HTML und JSON an; PDF ist dann unsupported', async () => {
    const { exporter, asked } = setup(opened(), { renderer: undefined })
    expect(exporter.preview(opened(), 1)).toMatchObject({ formats: ['html', 'json'] })
    expect(await exporter.run(opened(), request('pdf'), 'w1')).toEqual({ reason: 'unsupported', path: '/format' })
    expect(asked).toEqual([])
  })
})

describe('Export: keine Zugänge, Rechte oder private Teile (Ticket 24)', () => {
  const secretView: CheckpointView = {
    branches: { active: {}, inactive: {} },
    guest: { version: 1, state: { step: 'SECRET-STEP', values: { token: 'SECRET-TOKEN' } } },
    quiz: {
      attempts: [
        {
          attemptId: 'try-1',
          quizVersion: 1,
          keyFingerprint: 'SECRET-FINGERPRINT',
          order: ['count'],
          hints: [],
          answers: { count: 'PRIVATE-ANSWER' },
          mode: 'test',
          score: { state: 'no_scorable_tasks' }
        }
      ]
    }
  }

  const secretOwner = {
    environmentId: 'C:/SECRET-ENV',
    principal: 'claude:SECRET-RUN',
    sessionId: sid('SECRET-SESSION')
  }

  it('nimmt in keinem Format Session, Umgebung, Checkpoint des Gastes, Lösung oder Versuch mit', async () => {
    const interaction = { ...opened(quiz.example, 'i28'), owner: secretOwner }
    const { exporter, written } = setup(interaction, { view: secretView })
    for (const format of ['json', 'html', 'pdf', 'png'] as const)
      expect(await exporter.run(interaction, request(format), 'w1')).toEqual({ status: 'written' })
    expect(written.size).toBe(4)
    for (const content of written.values()) {
      expect(content).not.toMatch(/SECRET|PRIVATE-ANSWER/)
      expect(content).not.toMatch(/"correct"|<dt>correct<\/dt>|explanation/)
    }
  })

  it('nimmt Versuche und Schlüssel nur mit, wenn sie ausdrücklich gewählt sind', async () => {
    const interaction = { ...opened(quiz.example, 'i28'), owner: secretOwner }
    const { exporter, written } = setup(interaction, { view: secretView })
    const selection = { answers: false, quizKey: true, quizAttempts: true }
    expect(await exporter.run(interaction, { version: 1, format: 'json', selection }, 'w1')).toEqual({
      status: 'written'
    })
    const [json = ''] = [...written.values()]
    expect(json).toContain('PRIVATE-ANSWER')
    expect(json).toContain('"correct"')
    expect(json).not.toMatch(/SECRET/)
  })

  it('kennzeichnet aktiven Inhalt in der Vorschau und nennt die Grenzen ohne App vorab', () => {
    const custom = {
      type: 'custom',
      html: '<script>x()</script>',
      question: {
        id: 'pick',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      },
      network: [{ purpose: 'Kurs', method: 'GET', url: 'https://example.com' }]
    }
    const interaction = { ...opened(), level: 'custom' as const, content: custom }
    const { exporter } = setup(interaction)
    expect(exporter.preview(interaction, 1)).toEqual({
      offer: { answers: false, quizKey: false, quizAttempts: false },
      limits: ['static_view', 'no_network', 'no_script'],
      active: 'embedded_code',
      formats: ['html', 'pdf', 'png', 'json']
    })
    expect(exporter.preview(interaction, 4)).toEqual({ reason: 'invalid_input', path: '/version' })
  })
})
