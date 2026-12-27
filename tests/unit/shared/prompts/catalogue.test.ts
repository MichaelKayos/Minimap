import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '@src/shared/i18n'
import {
  checkOverride,
  containsLocked,
  placeholdersIn,
  PROMPT_CATALOGUE,
  type PromptCatalogue
} from '@src/shared/prompts/catalogue'
import { PROMPT_TEXT_IDS, PROMPT_TEXT_LIMIT } from '@src/shared/prompts/texts/ids'
import { templateVariables } from '@src/shared/template-variables/registry'

const { specs, texts } = PROMPT_CATALOGUE

/**
 * Platzhalter und Vorlagenvariablen gelten über die Sprachen gleich, wenn sie dieselbe Variable des Verzeichnisses
 * meinen (cli-aufrufe/22, offener Punkt aus 15): `{{datei}}` und `{{file}}` sind Namen einer Variable. Ein Name ohne
 * Eintrag im Verzeichnis zählt mit seiner Schreibung.
 */
const variableOf = new Map(
  templateVariables.flatMap((variable) =>
    [variable.names.de, variable.names.en, ...(variable.aliases ?? [])].map((name) => [name, variable.id] as const)
  )
)
const meaning = (names: readonly string[]) => [...new Set(names.map((name) => variableOf.get(name) ?? name))].sort()

describe('Katalog der Prompttexte (cli-aufrufe/15)', () => {
  it.each(PROMPT_TEXT_IDS)('%s steht in de und en, mit denselben Platzhaltern', (id) => {
    const spec = specs[id]
    const variables: readonly string[] = 'templateVariables' in spec ? spec.templateVariables : []
    for (const language of LANGUAGES) {
      const text = texts[language][id]
      expect(text.trim(), language).not.toBe('')
      const names = placeholdersIn(text)
      expect(names.filter((name) => !variables.includes(name)).sort(), language).toEqual([...spec.placeholders].sort())
    }
  })

  it.each(PROMPT_TEXT_IDS)('%s: Platzhalter und Vorlagenvariablen meinen in de und en dieselben Variablen', (id) => {
    const [de, en] = [texts.de[id], texts.en[id]].map((text) => meaning(placeholdersIn(text)))
    expect(de).toEqual(en)
  })

  it('zählt Namen einer Variable in de und en als gleich, verschiedene Variablen nicht', () => {
    expect(meaning(['datei', 'column'])).toEqual(meaning(['file', 'column']))
    expect(meaning(['datei'])).not.toEqual(meaning(['ticket']))
  })

  it.each(PROMPT_TEXT_IDS)('%s: jeder gesperrte Teil steht wörtlich und als ganzes Stück in beiden Sprachen', (id) => {
    const spec = specs[id]
    const locked = 'locked' in spec ? spec.locked : []
    for (const part of locked)
      for (const language of LANGUAGES)
        expect(containsLocked(texts[language][id], part.text), `${language}: ${part.text}`).toBe(true)
  })

  it.each(PROMPT_TEXT_IDS)('%s: die Vorgabe besteht die eigene Prüfung und bleibt unter der Grenze', (id) => {
    const spec = specs[id]
    for (const language of LANGUAGES) {
      const text = texts[language][id]
      expect(text.length).toBeLessThanOrEqual('limit' in spec ? spec.limit : PROMPT_TEXT_LIMIT)
      if (!('fixed' in spec)) expect(checkOverride(PROMPT_CATALOGUE, id, text)).toEqual({ text })
    }
  })

  it('nennt die gesperrten Teile, die die Spec verlangt: Urteilswörter, Zusatzänderung, Vorschlag, Korrektur, Schema', () => {
    const locked = PROMPT_TEXT_IDS.flatMap((id) => {
      const spec = specs[id]
      return ('locked' in spec ? spec.locked : []).map((part) => part.text)
    })
    for (const expected of ['abnehmen', 'zurückgeben', 'Zusatzänderung', 'Vorschlag', 'Korrektur', 'request_human'])
      expect(
        locked.some((text) => text.includes(expected)),
        expected
      ).toBe(true)
    expect(specs['block.untrusted']).toMatchObject({ fixed: true })
  })
})

describe('placeholdersIn', () => {
  it('findet jeden Namen einmal, in der Folge des Texts', () => {
    expect(placeholdersIn('{{b}} und {{a}}, wieder {{b}}; {{block.untrusted}} {{ x }}')).toEqual([
      'b',
      'a',
      'block.untrusted',
      ' x '
    ])
    expect(placeholdersIn('ohne { {x} }')).toEqual([])
  })
})

describe('checkOverride: Gründe beim Überschreiben', () => {
  const catalogue: PromptCatalogue = {
    specs: {
      ...specs,
      'delivery.rework': {
        placeholders: ['column'],
        templateVariables: ['datei', 'file'],
        locked: [{ kind: 'marker', text: '- Korrektur:' }],
        limit: 80
      }
    },
    texts
  }
  const check = (text: string) => checkOverride(catalogue, 'delivery.rework', text)

  it('nimmt einen gültigen Text an, auch mit erlaubter Vorlagenvariable und Windows-Zeilenenden', () => {
    expect(check('Spalte {{column}}\r\n- Korrektur: {{file}}')).toEqual({
      text: 'Spalte {{column}}\n- Korrektur: {{file}}'
    })
  })

  it('placeholder-missing: ohne Pflichtplatzhalter', () => {
    expect(check('Spalte\n- Korrektur:')).toEqual({ reason: 'placeholder-missing' })
  })

  it('placeholder-unknown: ein Platzhalter, den der Text nicht kennt, auch wenn ein Pflichtplatzhalter fehlt', () => {
    expect(check('{{column}} {{ticket}} - Korrektur:')).toEqual({ reason: 'placeholder-unknown' })
    expect(check('{{spalte}} - Korrektur:')).toEqual({ reason: 'placeholder-unknown' })
  })

  it('locked-part: ein gesperrter Teil fehlt oder ist geändert', () => {
    expect(check('{{column}} - Korrektur -')).toEqual({ reason: 'locked-part' })
  })

  it('locked-part: ein gesperrter Teil zählt nur als ganzes Wort, nicht als Teil eines längeren', () => {
    // `reply` steht nur noch in `no_reply`, `old` nur in „Hold“: Beides ist nicht der gesperrte Teil.
    expect(
      checkOverride(PROMPT_CATALOGUE, 'turn.decision', 'Antworte mit no_reply, delegate oder request_human.')
    ).toEqual({ reason: 'locked-part' })
    expect(checkOverride(PROMPT_CATALOGUE, 'ollama.result.reason.old-not-found', 'Hold on')).toEqual({
      reason: 'locked-part'
    })
    expect(checkOverride(PROMPT_CATALOGUE, 'ollama.result.reason.old-not-found', 'old-Text fehlt.')).toEqual({
      reason: 'locked-part'
    })
    expect(checkOverride(PROMPT_CATALOGUE, 'ollama.result.reason.old-not-found', '`old` fehlt.')).toEqual({
      text: '`old` fehlt.'
    })
    expect(
      checkOverride(PROMPT_CATALOGUE, 'turn.decision', 'no_reply, dann reply; delegate oder request_human.')
    ).toEqual({ text: 'no_reply, dann reply; delegate oder request_human.' })
  })

  it('locked-part: ein Marker mit Satzzeichen am Rand braucht keine Wortgrenze dort', () => {
    expect(check('{{column}}\n- Korrektur: x')).toEqual({ text: '{{column}}\n- Korrektur: x' })
    expect(check('{{column}} x- Korrektur:')).toEqual({ text: '{{column}} x- Korrektur:' })
  })

  it('locked-part: ein ganz gesperrter Text lässt sich nicht überschreiben', () => {
    expect(checkOverride(catalogue, 'block.untrusted', texts.en['block.untrusted'] + ' Mehr.')).toEqual({
      reason: 'locked-part'
    })
  })

  it('too-large: über der Grenze des Texts', () => {
    expect(check('{{column}} - Korrektur: ' + 'x'.repeat(80))).toEqual({ reason: 'too-large' })
  })

  it('empty und control-character aus dem Schutzsatz', () => {
    expect(check('  \n ')).toEqual({ reason: 'empty' })
    expect(check('{{column}} - Korrektur:\u0000')).toEqual({ reason: 'control-character' })
  })
})
