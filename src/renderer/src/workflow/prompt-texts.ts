/**
 * Reine Logik des Reiters „Prompt-Texte“ in Einstellungen › Workflow › Vorlagen (cli-aufrufe/25, Q34, Q39): Gruppen
 * der Liste aus dem Präfix der Kennung (`ollama.result.*` als eigene Gruppe), Filter, Zustand je Text und Sprache und
 * welche Platzhalter und gesperrten Teile ein Entwurf noch trägt. Ohne Vue.
 */
import type { Language } from '../../../shared/i18n'
import { containsLocked, placeholdersIn, type OverrideReason } from '../../../shared/prompts/catalogue'
import type { PromptTextView } from '../../../shared/prompts/prompt-file'
import type { PromptTextId } from '../../../shared/prompts/texts/ids'

/** Die Gruppen in der Folge der Liste. */
export const PROMPT_GROUPS = [
  'block',
  'turn',
  'inbox',
  'review',
  'delivery',
  'studio',
  'main',
  'branch',
  'idea',
  'assistant',
  'commit',
  'document-review',
  'workflow',
  'autopilot',
  'handover',
  'agent',
  'mail',
  'ollama',
  'ollama-result',
  'claude'
] as const

type PromptGroup = (typeof PROMPT_GROUPS)[number]

const isGroup = (name: string): name is PromptGroup => (PROMPT_GROUPS as readonly string[]).includes(name)

/** Die Gruppe eines Texts: das erste Glied der Kennung, die Werkzeugergebnisse von Ollama für sich (Q39). */
export function groupOf(id: PromptTextId): PromptGroup | undefined {
  if (id.startsWith('ollama.result.')) return 'ollama-result'
  const first = id.split('.')[0] ?? ''
  return isGroup(first) ? first : undefined
}

/** Ein Text mit beiden Sprachen, wie die Liste ihn zeigt. */
export interface PromptItem {
  id: PromptTextId
  views: Record<Language, PromptTextView>
}

/** Fasst die Sichten je Kennung zusammen; ein Text ohne beide Sprachen fehlt. */
export function itemsOf(views: readonly PromptTextView[]): PromptItem[] {
  const byId = new Map<PromptTextId, Partial<Record<Language, PromptTextView>>>()
  for (const view of views) byId.set(view.id, { ...byId.get(view.id), [view.language]: view })
  return [...byId].flatMap(([id, pair]) => (pair.de && pair.en ? [{ id, views: { de: pair.de, en: pair.en } }] : []))
}

/** Filtert nach Kennung und Text beider Sprachen, ohne Groß- und Kleinschreibung. */
export function filterItems(items: readonly PromptItem[], query: string): PromptItem[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return [...items]
  return items.filter((item) =>
    [item.id, item.views.de.text, item.views.en.text].some((text) => text.toLocaleLowerCase().includes(needle))
  )
}

/** Die Texte nach Gruppen in der Folge von `PROMPT_GROUPS`; leere Gruppen fehlen. */
export function groupItems(items: readonly PromptItem[]): { group: PromptGroup; items: PromptItem[] }[] {
  return PROMPT_GROUPS.map((group) => ({ group, items: items.filter((item) => groupOf(item.id) === group) })).filter(
    (entry) => entry.items.length > 0
  )
}

/** Die erste Zeile eines Texts, für die Liste. */
export const firstLine = (text: string): string => text.split('\n')[0] ?? ''

type ItemState = PromptTextView['state'] | 'fixed'

export const stateOf = (view: PromptTextView): ItemState => (view.fixed ? 'fixed' : view.state)

/** Was ein Entwurf von den Sperren des Texts noch trägt: je Platzhalter und gesperrtem Teil, ob er da ist (Q34), wie `checkOverride` als ganzes Stück. */
export function lockStatus(view: PromptTextView, draft: string): { text: string; present: boolean }[] {
  const names = placeholdersIn(draft)
  return [
    ...view.placeholders.map((name) => ({ text: `{{${name}}}`, present: names.includes(name) })),
    ...view.locked.map((part) => ({ text: part, present: containsLocked(draft, part) }))
  ]
}

/** Platzhalter, die der Entwurf nennt, der Text aber nicht kennt (Q34). */
export function unknownPlaceholders(view: PromptTextView, draft: string): string[] {
  const allowed = [...view.placeholders, ...view.variables]
  return placeholdersIn(draft)
    .filter((name) => !allowed.includes(name))
    .map((name) => `{{${name}}}`)
}

/** Ein Grund, mit dem Speichern oder Zurücksetzen abweist: die Prüfung des Texts oder eine Datei, die nicht schreibbar ist. */
export type ReasonWord = OverrideReason | 'unsaved'

/** Schlüssel eines Entwurfs: je Text und Sprache einer. */
export const draftKey = (id: PromptTextId, language: Language): string => `${id}@${language}`

/** Die Kennungen, für die in irgendeiner Sprache ein Entwurf besteht. */
export function draftIds(keys: Iterable<string>): Set<PromptTextId> {
  return new Set([...keys].map((at) => at.slice(0, at.lastIndexOf('@')) as PromptTextId))
}
