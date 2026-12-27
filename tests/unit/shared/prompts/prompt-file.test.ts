import { describe, expect, it } from 'vitest'
import { PROMPT_CATALOGUE, type PromptCatalogue } from '@src/shared/prompts/catalogue'
import {
  promptTextViews,
  readPromptFile,
  resetOverride,
  setOverride,
  type PromptOverrides
} from '@src/shared/prompts/prompt-file'

const { texts } = PROMPT_CATALOGUE
const summary = texts.en['mail.summary']

describe('readPromptFile (userData/prompts.json)', () => {
  it('ohne Datei: keine Abweichungen, nichts ungültig', () => {
    expect(readPromptFile(undefined, PROMPT_CATALOGUE)).toEqual({ overrides: {}, invalid: [] })
  })

  it('ein ungültiger Eintrag fällt auf die Vorgabe, der Rest wirkt', () => {
    const read = readPromptFile(
      {
        texts: {
          'mail.summary': { en: { text: 'Kurz.', base: summary }, de: { text: 42, base: '' } },
          'delivery.rework': { en: { text: 'ohne Platzhalter - Korrektur: <ID>@<', base: '' } },
          'block.untrusted': { de: { text: 'Egal.', base: '' } },
          'gibt.es.nicht': { en: { text: 'x', base: 'y' } },
          'turn.decision': { fr: { text: 'x', base: 'y' } }
        }
      },
      PROMPT_CATALOGUE
    )
    expect(read.overrides).toEqual({ 'mail.summary': { en: { text: 'Kurz.', base: summary } } })
    expect(read.invalid).toEqual([
      { id: 'mail.summary', language: 'de', reason: 'shape' },
      { id: 'delivery.rework', language: 'en', reason: 'placeholder-missing' },
      { id: 'block.untrusted', language: 'de', reason: 'locked-part' },
      { reason: 'unknown-text' },
      { id: 'turn.decision', reason: 'shape' }
    ])
  })

  it('eine Datei in anderer Form gilt als ungültig, ohne Abweichung', () => {
    expect(readPromptFile({ texts: [] }, PROMPT_CATALOGUE)).toEqual({ overrides: {}, invalid: [{ reason: 'shape' }] })
  })
})

describe('promptTextViews', () => {
  const overrides: PromptOverrides = { 'mail.summary': { en: { text: 'Kurz.', base: summary } } }

  it('zeigt je Text und Sprache den wirksamen Text, die Vorgabe und den Zustand', () => {
    const views = promptTextViews(PROMPT_CATALOGUE, overrides)
    expect(views).toHaveLength(Object.keys(texts.en).length * 2)
    expect(views.find((view) => view.id === 'mail.summary' && view.language === 'en')).toMatchObject({
      text: 'Kurz.',
      default: summary,
      state: 'overridden'
    })
    expect(views.find((view) => view.id === 'mail.summary' && view.language === 'de')).toMatchObject({
      text: texts.de['mail.summary'],
      state: 'default'
    })
    expect(views.find((view) => view.id === 'delivery.rework' && view.language === 'en')).toMatchObject({
      placeholders: ['column'],
      variables: ['datei', 'file'],
      locked: ['- Korrektur: <ID>@<'],
      fixed: false
    })
  })

  it('eine neue Vorgabe: der nicht überschriebene Text folgt ihr, der überschriebene zeigt „Vorgabe geändert“', () => {
    const changed: PromptCatalogue = {
      ...PROMPT_CATALOGUE,
      texts: {
        de: { ...texts.de, 'mail.summary': 'Neu.' },
        en: { ...texts.en, 'mail.summary': 'New.' }
      }
    }
    const views = promptTextViews(changed, overrides)
    expect(views.find((view) => view.id === 'mail.summary' && view.language === 'de')).toMatchObject({
      text: 'Neu.',
      state: 'default'
    })
    expect(views.find((view) => view.id === 'mail.summary' && view.language === 'en')).toMatchObject({
      text: 'Kurz.',
      default: 'New.',
      state: 'default-changed'
    })
  })
})

describe('setOverride und resetOverride', () => {
  it('setzt je Text und Sprache und lässt fremde Schlüssel stehen', () => {
    const current = { other: 1, texts: { 'mail.summary': { de: { text: 'Alt.', base: 'x' } } } }
    const next = setOverride(current, 'mail.summary', 'en', { text: 'Kurz.', base: summary })
    expect(next).toEqual({
      other: 1,
      texts: { 'mail.summary': { de: { text: 'Alt.', base: 'x' }, en: { text: 'Kurz.', base: summary } } }
    })
    expect(setOverride(undefined, 'turn.decision', 'de', { text: 'a', base: 'b' })).toEqual({
      texts: { 'turn.decision': { de: { text: 'a', base: 'b' } } }
    })
  })

  it('setzt zurück: nur diese Sprache; ein leerer Text verschwindet ganz', () => {
    const current = { texts: { 'mail.summary': { de: { text: 'Alt.', base: 'x' }, en: { text: 'Kurz.', base: 'y' } } } }
    const once = resetOverride(current, 'mail.summary', 'en')
    expect(once).toEqual({ texts: { 'mail.summary': { de: { text: 'Alt.', base: 'x' } } } })
    expect(resetOverride(once, 'mail.summary', 'de')).toEqual({ texts: {} })
    expect(resetOverride(undefined, 'mail.summary', 'de')).toEqual({ texts: {} })
  })
})
