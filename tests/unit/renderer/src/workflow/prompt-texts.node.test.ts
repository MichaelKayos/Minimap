import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { promptTextViews } from '@src/shared/prompts/prompt-file'
import { PROMPT_TEXT_IDS, type PromptTextId } from '@src/shared/prompts/texts/ids'
import {
  draftIds,
  draftKey,
  filterItems,
  firstLine,
  groupItems,
  groupOf,
  itemsOf,
  lockStatus,
  PROMPT_GROUPS,
  stateOf,
  unknownPlaceholders
} from '@src/renderer/src/workflow/prompt-texts'

// Reiter „Prompt-Texte“ (cli-aufrufe/25): Gruppen, Filter, Zustand und Sperren des Entwurfs.
const views = promptTextViews(PROMPT_CATALOGUE, {})
const items = itemsOf(views)
const viewOf = (id: PromptTextId, language: 'de' | 'en' = 'de') =>
  views.find((view) => view.id === id && view.language === language)!

describe('Gruppen der Liste', () => {
  it('ordnet jede Kennung des Katalogs einer Gruppe mit Wort in de und en zu', () => {
    for (const id of PROMPT_TEXT_IDS) {
      const group = groupOf(id)
      expect(group, id).toBeDefined()
      expect(de.workflow.promptTexts.groups[group!], id).toBeTruthy()
      expect(en.workflow.promptTexts.groups[group!], id).toBeTruthy()
    }
  })

  it('stellt die Werkzeugergebnisse von Ollama in eine eigene Gruppe (Q39)', () => {
    expect(groupOf('ollama.result.declined')).toBe('ollama-result')
    expect(groupOf('ollama.result.reason.timeout')).toBe('ollama-result')
    expect(groupOf('ollama.system')).toBe('ollama')
  })

  it('verliert keinen Text und hält die Folge der Gruppen', () => {
    const grouped = groupItems(items)
    expect(grouped.flatMap((entry) => entry.items).length).toBe(PROMPT_TEXT_IDS.length)
    const order = grouped.map((entry) => PROMPT_GROUPS.indexOf(entry.group))
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('lässt einen Text ohne beide Sprachen weg', () => {
    expect(itemsOf([viewOf('turn.decision')])).toEqual([])
  })
})

describe('Filter', () => {
  it('findet nach Kennung und nach dem Text beider Sprachen, ohne Groß- und Kleinschreibung', () => {
    expect(filterItems(items, '  INBOX.').every((item) => item.id.startsWith('inbox.'))).toBe(true)
    const english = firstLine(viewOf('turn.decision', 'en').text).slice(0, 12)
    expect(filterItems(items, english.toUpperCase()).map((item) => item.id)).toContain('turn.decision')
  })

  it('gibt ohne Suchwort alles zurück und ohne Treffer nichts', () => {
    expect(filterItems(items, ' ')).toHaveLength(items.length)
    expect(filterItems(items, 'kein-solcher-text-xyz')).toEqual([])
  })
})

describe('Zustand und erste Zeile', () => {
  it('nennt einen ganz gesperrten Text „fixed“, sonst den Zustand der Sicht', () => {
    expect(stateOf(viewOf('block.untrusted'))).toBe('fixed')
    expect(stateOf(viewOf('turn.decision'))).toBe('default')
    expect(stateOf({ ...viewOf('turn.decision'), state: 'default-changed' })).toBe('default-changed')
  })

  it('nimmt die erste Zeile', () => {
    expect(firstLine('eins\nzwei')).toBe('eins')
    expect(firstLine('')).toBe('')
  })
})

describe('Sperren im Entwurf (Q34)', () => {
  const withPlaceholder = views.find((view) => view.placeholders.length > 0 && !view.fixed)!
  const withLocked = views.find((view) => view.locked.length > 0 && !view.fixed)!

  it('zeigt jeden Platzhalter und gesperrten Teil der Vorgabe als vorhanden', () => {
    for (const view of [withPlaceholder, withLocked])
      expect(lockStatus(view, view.text).every((lock) => lock.present)).toBe(true)
  })

  it('meldet einen gelöschten Platzhalter als fehlend', () => {
    const name = withPlaceholder.placeholders[0]!
    const draft = withPlaceholder.text.replaceAll(`{{${name}}}`, '')
    expect(lockStatus(withPlaceholder, draft)).toContainEqual({ text: `{{${name}}}`, present: false })
  })

  it('meldet einen gelöschten gesperrten Teil als fehlend', () => {
    const part = withLocked.locked[0]!
    const draft = withLocked.text.replaceAll(part, '')
    expect(lockStatus(withLocked, draft)).toContainEqual({ text: part, present: false })
  })

  it('zählt einen gesperrten Teil nur als ganzes Wort, wie die Prüfung beim Speichern', () => {
    const decision = viewOf('turn.decision')
    expect(lockStatus(decision, 'no_reply')).toContainEqual({ text: 'reply', present: false })
    expect(lockStatus(decision, 'no_reply')).toContainEqual({ text: 'no_reply', present: true })
  })

  it('nennt unbekannte Platzhalter, nicht aber Platzhalter und Variablen des Texts', () => {
    const draft = `${withPlaceholder.text} {{gibt-es-nicht}}`
    expect(unknownPlaceholders(withPlaceholder, draft)).toEqual(['{{gibt-es-nicht}}'])
    expect(unknownPlaceholders(withPlaceholder, withPlaceholder.text)).toEqual([])
  })
})

describe('Entwürfe je Text und Sprache', () => {
  it('trennt Sprachen im Schlüssel und findet die Kennungen mit Entwurf', () => {
    expect(draftKey('turn.decision', 'de')).not.toBe(draftKey('turn.decision', 'en'))
    const keys = [draftKey('turn.decision', 'de'), draftKey('turn.decision', 'en'), draftKey('mail.summary', 'en')]
    expect([...draftIds(keys)].sort()).toEqual(['mail.summary', 'turn.decision'])
  })
})
