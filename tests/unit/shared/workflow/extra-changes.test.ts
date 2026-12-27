import { it, expect } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { fillBausteine } from '@src/shared/template-variables/bausteine'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import { extraChanges } from '@src/shared/workflow/extra-changes'
import type { ReviewNote } from '@src/shared/workflow/review-notes'
const original = {
  title: 'Karte',
  description: 'Nur `src/Karte.ts`',
  criteria: ['`src/Plan alt.ts`'],
  sections: [],
  sources: [{ path: 'demo.html', text: null, hash: null }],
  path: 'ticket.md'
}
const files = ['src/Karte.ts', 'src/Karte.test.ts', 'package.json', 'demo.html', 'src/Plan alt.ts', 'src/extra.ts'].map(
  (path) => ({ path, source: 'committed' as const, from: null })
)
const note: ReviewNote = {
  id: crypto.randomUUID(),
  version: 1,
  status: 'handedOff',
  revision: 'alt',
  kind: 'note',
  anchor: { kind: 'lines', path: 'src/extra.ts', side: 'old', start: 1, end: 1, text: 'alt' },
  text: 'Bitte anpassen'
}
it('ordnet explizite Pfade und beauftragte Korrekturen zu, aber keine ähnliche Datei oder neue Abhängigkeit', () => {
  const report = extraChanges(
    files,
    original,
    [note],
    '- Zusatzänderung: package.json · Parser benötigt\n- Vorschlag: Aufräumen'
  )
  expect(report.items.map((i) => i.path)).toEqual(['src/Karte.test.ts', 'package.json'])
  expect(report.items[0]?.explanation).toBeUndefined()
  expect(report.items[1]?.explanation).toBe('Parser benötigt')
  expect(report.suggestions).toEqual(['Aufräumen'])
})
it('ein Entwurf oder eine bloße Besprechung bestätigt keine Zuordnung', () => {
  const report = extraChanges(files, original, [{ ...note, status: 'open', kind: 'draft' }], '')
  expect(report.items.map((i) => i.path)).toContain('src/extra.ts')
})

it.each(['de', 'en'] as const)('fragt beim Umsetzen auf %s nach der Begründung', (language) => {
  const config = defaultConfig({ inbox: '', ready: '', build: '', verify: '', closed: '', clarify: '' }, '', '', '')
  const templates = builtinTemplates(language, config)
  // Der Satz ist der Baustein `zusatzaenderungen` (cli-aufrufe/23): roh eingebunden, gefüllt mit dem Marker.
  for (const id of ['umsetzen', 'automatisch-umsetzen', 'bug-automatisch-beheben']) {
    const raw = templates.find((item) => item.id === id)!.prompt
    expect(raw).toContain('{{baustein:zusatzaenderungen}}')
    expect(fillBausteine(raw, catalogueTexts(language))).toContain('- Zusatzänderung: ')
  }
})
it('ordnet über einen bloß im Notiztext genannten Pfad nichts zu', () => {
  const mention = { ...note, anchor: { kind: 'ticket' as const }, text: '`package.json` bitte nicht ändern' }
  const report = extraChanges(files, original, [mention], '')
  expect(report.items.map((i) => i.path)).toContain('package.json')
})
