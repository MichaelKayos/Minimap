/**
 * Bausteine des Prompt-Katalogs in Sitzungs- und Setup-Vorlagen (cli-aufrufe/23, ADR 0046): `{{baustein:<name>}}`
 * nimmt den wirksamen Text des Katalogs, mit Abweichungen; ein unbekannter bleibt stehen. Der gefüllte Text der
 * eingebauten Vorlagen ist Byte für Byte wie vorher (Aufzeichnungen unter `fixtures/prompts/session-templates/`).
 */
import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { LANGUAGES, type Language } from '@src/shared/i18n'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'
import { resolveTemplates } from '@src/shared/setup/decisions'
import { builtinSetupTemplates as setupTemplates } from '@src/shared/setup/templates'
import { fillWorktreePlaceholders } from '@src/shared/git/worktree-agent'
import { BAUSTEINE, fillBausteine } from '@src/shared/template-variables/bausteine'
import { substitute } from '@src/shared/template-variables/substitute'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import {
  defaultBoardPrompts,
  defaultFeaturePrompts,
  defaultPrompts,
  fillPrompt,
  freeSessionPrompt,
  sessionPrompt,
  type PromptSubject
} from '@src/shared/workflow/prompt'

const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
const feature = { title: 'Anmeldung', path: entryPath('.scratch/anmeldung'), hasSpec: true }
const ticket = {
  path: '.scratch/anmeldung/issues/01-login.md',
  type: 'task',
  status: 'ready-for-agent',
  stage: 'build',
  references: []
}

/** Die Texte des Katalogs mit einer Abweichung je Baustein: `«<Kennung>»`. */
const overridden = (language: Language) => {
  const own = catalogueTexts(language)
  const changed = new Set<PromptTextId>(Object.values(BAUSTEINE))
  return (id: PromptTextId) => (changed.has(id) ? `«${id}»` : own(id))
}

/** Alle rohen Texte, die Bausteine nehmen: der eingebaute Satz, die Vorgaben aus `prompt.ts` und `init-session`. */
const rawTexts = (language: Language): string[] => [
  ...builtinTemplates(language, config, false).map(({ prompt }) => prompt),
  defaultPrompts[language],
  defaultFeaturePrompts[language],
  defaultBoardPrompts[language],
  setupTemplates['init-session'].text[language]
]

describe('Bausteine im Katalog', () => {
  it.each(Object.entries(BAUSTEINE))('baustein:%s ist ein Text des Katalogs ohne Platzhalter', (_name, id) => {
    for (const language of LANGUAGES) expect(PROMPT_CATALOGUE.texts[language][id]).not.toMatch(/\{\{/)
  })
})

describe.each(LANGUAGES)('eingebaute Vorlagen (%s)', (language) => {
  it('zeigen roh {{baustein:…}} statt der Sätze', () => {
    const raw = rawTexts(language)
    const own = PROMPT_CATALOGUE.texts[language]
    for (const [name, id] of Object.entries(BAUSTEINE)) {
      if (id === 'block.untrusted') continue
      expect(
        raw.some((text) => text.includes(own[id])),
        `${name} steht noch als Satz`
      ).toBe(false)
      expect(
        raw.some((text) => text.includes(`{{baustein:${name}}}`)),
        `${name} wird nicht eingebunden`
      ).toBe(true)
    }
    expect(raw.join('').match(/\{\{baustein:/g)?.length).toBeGreaterThanOrEqual(15)
  })

  it('nehmen einen überschriebenen Baustein in jeder Vorlage, die ihn einbindet', () => {
    const texts = overridden(language)
    const subject: PromptSubject = { kind: 'ticket', ticket, feature }
    for (const { prompt, entries } of builtinTemplates(language, config, false)) {
      const filled =
        entries[0] === 'session'
          ? freeSessionPrompt(prompt, '@a.md', texts)
          : fillPrompt(prompt, subject, config, language, texts)
      for (const [name, id] of Object.entries(BAUSTEINE))
        if (prompt.includes(`{{baustein:${name}}}`)) expect(filled).toContain(`«${id}»`)
      expect(filled).not.toContain('{{baustein:')
    }
    const init = resolveTemplates({}, language, 'p', '.scratch', texts)['init-session'].text
    expect(init).toContain(`«${BAUSTEINE['eine-frage']}»`)
  })
})

describe('Benutzervorlagen', () => {
  const texts = overridden('de')
  const own = '{{baustein:claude-md-zuerst}}. {{baustein:gibt-es-nicht}} {{baustein:eine-frage}}'

  it('füllen einen Baustein und lassen einen unbekannten stehen, in jeder Art von Vorlage', () => {
    const expected = '«block.claude-md-zuerst». {{baustein:gibt-es-nicht}} «block.eine-frage»'
    expect(sessionPrompt(own, ticket, feature, config, 'de', texts)).toBe(expected)
    expect(fillPrompt(own, { kind: 'board', feature }, config, 'de', texts)).toBe(expected)
    expect(freeSessionPrompt(own, undefined, texts)).toBe(expected)
    expect(fillWorktreePlaceholders(own, undefined, texts)).toBe(expected)
    expect(resolveTemplates({ 'init-session': own }, 'de', 'p', '.scratch', texts)['init-session'].text).toBe(
      expected + '\n'
    )
  })

  it('nehmen ohne Texte die Vorgaben der Sprache', () => {
    expect(sessionPrompt('{{baustein:eine-frage}}', ticket, feature, config, 'en')).toBe('one question at a time')
    expect(resolveTemplates({ 'init-session': '{{baustein:eine-frage}}' }, 'de', 'p', '.s')['init-session'].text).toBe(
      'immer nur eine Frage auf einmal\n'
    )
  })
})

describe('substitute und fillBausteine', () => {
  const texts = catalogueTexts('de')

  it('setzt Bausteine nur mit Texten ein und nennt einen unbekannten in unknown', () => {
    const text = 'A {{baustein:warten}}. {{baustein:nix}}'
    expect(substitute(text, 'worktree', {})).toEqual({
      text,
      unknown: ['baustein:warten', 'baustein:nix'],
      used: []
    })
    expect(substitute(text, 'worktree', { texts })).toEqual({
      text: 'A Warte auf meine nächste Nachricht. {{baustein:nix}}',
      unknown: ['baustein:nix'],
      used: []
    })
  })

  it('liest einen eingesetzten Baustein nicht noch einmal', () => {
    const tricky = (id: PromptTextId) => (id === 'block.warten' ? '{{baustein:eine-frage}}' : texts(id))
    expect(fillBausteine('{{baustein:warten}} {{datei}}', tricky)).toBe('{{baustein:eine-frage}} {{datei}}')
  })
})
