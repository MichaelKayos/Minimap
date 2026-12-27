import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createPrompts } from '@src/main/prompts'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import type { Language } from '@src/shared/i18n'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { GOLDEN_ROOT } from '@tests/unit/shared/prompts/golden'
import { failingAppData } from '@tests/fakes/app-data'

const { texts } = PROMPT_CATALOGUE
let folder: string
let data: AppData
let language: Language
const log = { info: vi.fn(), warn: vi.fn() }

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-prompts-'))
  data = createAppData((file) => join(folder, file))
  language = 'en'
  log.info.mockClear()
  log.warn.mockClear()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const fixture = (name: string) => copyFileSync(join(GOLDEN_ROOT, 'prompts-json', name), join(folder, APP_FILES.prompts))
const stored = () => JSON.parse(readFileSync(join(folder, APP_FILES.prompts), 'utf8')) as unknown
const service = (appData: AppData = data) =>
  createPrompts({ file: jsonCallFiles(appData).prompts, language: () => language, log })
const view = (prompts: ReturnType<typeof service>, id: string, lang: Language) =>
  prompts.texts().texts.find((text) => text.id === id && text.language === lang)

describe('Prompttexte aus userData/prompts.json (cli-aufrufe/15)', () => {
  it('fehlende Datei: jeder Text ist die Vorgabe, nichts im Protokoll', () => {
    const prompts = service()
    expect(prompts.texts().texts.every((text) => text.state === 'default' && text.text === text.default)).toBe(true)
    expect(log.info).not.toHaveBeenCalled()
  })

  it('kaputte Datei: Vorgaben und prompts.invalid; Speichern sichert sie und schreibt neu', () => {
    fixture('kaputt.json')
    const prompts = service()
    expect(prompts.filled('mail.summary')).toBe(texts.en['mail.summary'])
    expect(log.info).toHaveBeenCalledWith('prompts.invalid', { reason: 'corrupt' })
    expect(prompts.setOverride('mail.summary', 'en', 'Kurz.')).toEqual({ saved: true })
    expect(readdirSync(folder).some((name) => name.startsWith('prompts.json.corrupt-'))).toBe(true)
    expect(prompts.filled('mail.summary')).toBe('Kurz.')
  })

  it('Datei einer neueren Fassung: Vorgaben, prompts.invalid, und nichts wird geschrieben', () => {
    fixture('neuer.json')
    const prompts = service()
    expect(prompts.filled('mail.summary')).toBe(texts.en['mail.summary'])
    expect(log.info).toHaveBeenCalledWith('prompts.invalid', { reason: 'unsupported-version' })
    expect(prompts.setOverride('mail.summary', 'en', 'Kurz.')).toEqual({ reason: 'unsaved' })
    expect(prompts.resetOverride('mail.summary', 'en')).toEqual({ reason: 'unsaved' })
    expect(stored()).toMatchObject({ version: 99 })
  })

  it('ungültige Einträge fallen auf die Vorgabe und stehen ohne Text im Protokoll; der Rest wirkt', () => {
    fixture('gemischt.json')
    const prompts = service()
    expect(prompts.filled('mail.summary')).toBe('Summarize briefly.')
    expect(view(prompts, 'mail.summary', 'en')?.state).toBe('overridden')
    expect(view(prompts, 'delivery.rework', 'en')).toMatchObject({ state: 'default-changed' })
    expect(prompts.filled('mail.summary', 'de')).toBe(texts.de['mail.summary'])
    expect(prompts.filled('delivery.rework', 'de')).toBe(texts.de['delivery.rework'])
    expect(log.info.mock.calls).toEqual([
      ['prompts.invalid', { id: 'mail.summary', language: 'de', reason: 'shape' }],
      ['prompts.invalid', { id: 'delivery.rework', language: 'de', reason: 'placeholder-missing' }],
      ['prompts.invalid', { reason: 'unknown-text' }]
    ])
  })

  it('nicht lesbare Datei: Vorgaben ohne prompts.invalid, Speichern meldet unsaved', () => {
    const prompts = service(failingAppData({ read: 'io', write: 'io' }))
    expect(prompts.filled('mail.summary')).toBe(texts.en['mail.summary'])
    expect(log.warn).toHaveBeenCalledWith('prompts.read', { reason: 'io' })
    expect(prompts.setOverride('mail.summary', 'en', 'Kurz.')).toEqual({ reason: 'unsaved' })
  })
})

describe('Überschreiben und Zurücksetzen je Text und Sprache', () => {
  it('speichert mit der Vorgabe als Bezug, meldet die Änderung und setzt nur diese Sprache zurück', () => {
    const prompts = service()
    const changed = vi.fn()
    prompts.onChanged(changed)
    expect(prompts.setOverride('mail.summary', 'en', 'Kurz.')).toEqual({ saved: true })
    expect(prompts.setOverride('mail.summary', 'de', 'Knapp.')).toEqual({ saved: true })
    expect(stored()).toEqual({
      version: 1,
      texts: {
        'mail.summary': {
          en: { text: 'Kurz.', base: texts.en['mail.summary'] },
          de: { text: 'Knapp.', base: texts.de['mail.summary'] }
        }
      }
    })
    expect(changed).toHaveBeenCalledWith({ id: 'mail.summary', language: 'en' })
    expect(prompts.resetOverride('mail.summary', 'en')).toEqual({ saved: true })
    expect(prompts.filled('mail.summary', 'en')).toBe(texts.en['mail.summary'])
    expect(prompts.filled('mail.summary', 'de')).toBe('Knapp.')
    expect(changed).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['placeholder-missing', 'delivery.rework', 'Ohne Spalte. - Korrektur: <ID>@<'],
    ['placeholder-unknown', 'delivery.rework', '{{column}} {{ticket}} - Korrektur: <ID>@<'],
    ['locked-part', 'review.independent', 'Prüfe einfach. {{block.untrusted}}'],
    ['too-large', 'mail.summary', 'x'.repeat(20_001)]
  ] as const)('weist %s ab und schreibt nichts', (reason, id, text) => {
    const prompts = service()
    expect(prompts.setOverride(id, 'en', text)).toEqual({ reason })
    expect(readdirSync(folder)).toEqual([])
  })
})

describe('Neue Vorgabe in einer neuen Fassung', () => {
  it('ein überschriebener Text bleibt und zeigt „Vorgabe geändert“, ein nicht überschriebener folgt der Vorgabe', () => {
    service().setOverride('mail.summary', 'en', 'Kurz.')
    const catalogue = {
      ...PROMPT_CATALOGUE,
      texts: { de: { ...texts.de, 'mail.summary': 'Neu.' }, en: { ...texts.en, 'mail.summary': 'New.' } }
    }
    const next = createPrompts({ file: jsonCallFiles(data).prompts, language: () => language, log, catalogue })
    expect(view(next, 'mail.summary', 'en')).toMatchObject({ text: 'Kurz.', default: 'New.', state: 'default-changed' })
    expect(view(next, 'mail.summary', 'de')).toMatchObject({ text: 'Neu.', state: 'default' })
    expect(next.filled('mail.summary', 'de')).toBe('Neu.')
  })
})

describe('Sprache der App', () => {
  it('wählt den Text in der Sprache, die die Einstellungen ergeben', () => {
    const prompts = service()
    prompts.setOverride('mail.summary', 'de', 'Knapp.')
    expect(prompts.texts().language).toBe('en')
    expect(prompts.filled('mail.summary')).toBe(texts.en['mail.summary'])
    language = 'de'
    expect(prompts.texts().language).toBe('de')
    expect(prompts.filled('mail.summary')).toBe('Knapp.')
  })
})

describe('Texte für die Wege (cli-aufrufe/22)', () => {
  it('filled: der wirksame Text der Sprache der App mit eingesetztem Baustein', () => {
    const prompts = service()
    prompts.setOverride('studio.frame', 'en', 'Eigen. {{block.untrusted}}')
    expect(prompts.filled('studio.frame')).toBe('Eigen. ' + texts.en['block.untrusted'])
    language = 'de'
    expect(prompts.filled('studio.frame')).toBe(
      texts.de['studio.frame'].replace('{{block.untrusted}}', texts.de['block.untrusted'])
    )
  })

  it('weist einen Text ohne den Baustein ab: Er ist gesperrt wie ein Platzhalter (Q14)', () => {
    expect(service().setOverride('assistant.frame', 'en', 'Act freely.')).toEqual({ reason: 'placeholder-missing' })
  })
})

describe('Werkzeugergebnisse im Katalog (cli-aufrufe/42)', () => {
  it('stehen in beiden Sprachen in der Liste der Texte und lassen sich überschreiben', () => {
    const prompts = service()
    const ids = new Set(prompts.texts().texts.map((text) => text.id))
    for (const id of ['ollama.result.declined', 'ollama.result.reason.missing', 'claude.result.denied'])
      expect(ids.has(id as never), id).toBe(true)
    expect(view(prompts, 'claude.result.denied', 'de')?.default).toBe(texts.de['claude.result.denied'])
    expect(prompts.setOverride('ollama.result.edited', 'en', 'Done.')).toEqual({ reason: 'placeholder-missing' })
    expect(prompts.setOverride('ollama.result.reason.no-change', 'en', 'Same text.')).toEqual({ reason: 'locked-part' })
    expect(prompts.setOverride('claude.result.denied', 'en', 'Not allowed')).toEqual({ saved: true })
    expect(prompts.filled('claude.result.denied')).toBe('Not allowed')
  })
})
