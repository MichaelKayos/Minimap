/**
 * Anwendungsfall „Ereignisse nachschlagen“ (agenten-zugriff/79, Plan `.scratch/agenten-zugriff/specs/ereigniskatalog.md`):
 * `events.list` nennt jedes Ereignis, geordnet nach Gruppe, Bereich und Name, `events.describe` eines davon ganz. Sehen ist
 * nicht abonnieren: Auch ein gesperrtes Ereignis steht darin, und `use` sagt, was ein Agent damit tun kann. Die Daten
 * kommen aus den Definitionen der Ereignisse (`src/shared/contract/events/catalog.ts`).
 */
import * as v from 'valibot'
import { EVENT_GROUPS } from '../event-groups'
import { COMMON_REASONS, defineOperation } from '../define-operation'

/**
 * Was ein Agent mit einem Ereignis tun kann: seinem Strom folgen (`events.subscribe`), den eigenen Chat wecken lassen
 * (`chat.subscribe`) oder einen Autopiloten darauf starten lassen (`autopilots.propose`).
 */
export const EVENT_USES = ['subscribe', 'wake', 'autopilot'] as const

const useCase = 'look-up-events'
const group = v.picklist(EVENT_GROUPS)
const area = v.pipe(v.string(), v.minLength(1), v.maxLength(100))
const use = v.picklist(EVENT_USES)

/** Die Felder, nach denen man ein Ereignis filtert, wie `shownFields` sie nennt (`../../workflows/event-list.ts`). */
export const eventFieldsSchema = v.array(
  v.strictObject({
    name: v.string(),
    values: v.optional(v.array(v.string())),
    valuesFrom: v.optional(v.picklist(['columns', 'labels']))
  })
)

export const eventsList = defineOperation({
  id: 'events.list',
  useCase,
  access: 'view',
  effect: 'read',
  needsApp: true,
  input: v.object({
    group: v.optional(group),
    /** Der Name ohne seinen letzten Teil, etwa `ticket` oder `ext.word-count`. */
    area: v.optional(area),
    use: v.optional(use),
    /** Jedes Wort steht in Name oder Satz. */
    query: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200)))
  }),
  output: v.strictObject({
    groups: v.array(
      v.strictObject({
        group,
        areas: v.array(
          v.strictObject({
            area: v.string(),
            events: v.array(v.strictObject({ name: v.string(), summary: v.string(), use: v.array(use) }))
          })
        )
      })
    )
  }),
  reasons: {},
  description:
    'Every event Minimap reports, by group, area and name, with one sentence each. "use" says what you can do with it: ' +
    'subscribe (events.subscribe), wake (chat.subscribe, only from a chat of Minimap itself), autopilot ' +
    '(autopilots.propose); empty means you can only look it up. group, area, use and query (words in name or sentence) narrow the list. Events of an extension that is ' +
    'switched off are missing. events.describe gives one in full.',
  example: { group: 'work' }
})

export const eventsDescribe = defineOperation({
  id: 'events.describe',
  useCase,
  access: 'view',
  effect: 'read',
  needsApp: true,
  input: v.object({ name: v.pipe(v.string(), v.minLength(1), v.maxLength(200)) }),
  output: v.strictObject({
    name: v.string(),
    group,
    area: v.string(),
    /** `core`, sonst die Kennung der Erweiterung, der es gehört. */
    owner: v.string(),
    summary: v.string(),
    use: v.array(use),
    /** Was an der Verwendung nicht hält, was sie verspricht. */
    note: v.optional(v.string()),
    payload: v.record(v.string(), v.unknown()),
    example: v.record(v.string(), v.unknown()),
    fields: eventFieldsSchema,
    /** Je Verwendung die Felder, von denen der Filter mindestens eines mit ganzem Wert nennen muss. */
    requires: v.optional(
      v.strictObject({ wake: v.optional(v.array(v.string())), autopilot: v.optional(v.array(v.string())) })
    )
  }),
  reasons: { 'not-found': COMMON_REASONS['not-found'] },
  description:
    'One event from events.list in full: its payload as JSON Schema with an example, the extension that owns it ' +
    '("core" for Minimap itself), and the fields "where" can filter by. "values" are the only words a field takes; ' +
    '"valuesFrom" says that the project defines them (columns of the board, labels of its pull requests). "requires" ' +
    'names, per use, the fields of which "where" must give at least one in full. "note" names a known gap. not-found: no such event exists right now.',
  example: { name: 'ticket.moved' }
})

/** In dieser Folge stehen sie in `KERNEL_OPERATIONS`. */
export const EVENT_CATALOG = [eventsList, eventsDescribe] as const
