/**
 * Regeln für die Ereignisse der Kern-Erweiterungen (architecture/123, ADR 0033) über jeden Eintrag von `corePlugins`:
 *
 * - `events` steht in jeder Kern-Erweiterung, auch leer: Jede beantwortet die Frage, welche Ereignisse sie meldet
 *   (Rezept `docs/howto/neue-kern-erweiterung.md`).
 * - Ein Name ist `<id>.<was-geschah>` in kebab-case; der erste Teil ist die `id` der Erweiterung. `definePlugin`
 *   lässt einen anderen schon beim Übersetzen scheitern; dieser Test fängt, was am Typ vorbeikommt.
 * - Die Bereiche des Kerns (`session`, `ticket` …, dazu `workflow` für architecture/128, `ext` der
 *   Nutzer-Erweiterungen und `core`) sind als `id` vergeben. Sie kommen aus dem Katalog des Kerns, keine zweite Liste.
 */
import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { kernelEvents } from '@src/shared/contract/events'
import { CORE_EVENT_NAME, coreEvent, inGroup, type CoreEventEntry } from '@src/shared/contract/events/define'
import { corePlugins } from '@src/shared/plugins'
import { definePlugin } from '@src/shared/plugins/define'

/** Was als `id` einer Kern-Erweiterung vergeben ist: die Bereiche des Kerns und die festen Wörter. */
const RESERVED = [...new Set([...kernelEvents.map(({ name }) => name.split('.')[0]), 'workflow', 'ext', 'core'])]

/** Was gegen die Regeln verstößt, je als Kennung. */
function problems(plugin: { readonly id: string; readonly events?: readonly { readonly name: string }[] }): string[] {
  if (!Array.isArray(plugin.events)) return [`events-missing:${plugin.id}`]
  return [
    ...(RESERVED.includes(plugin.id) ? [`reserved-id:${plugin.id}`] : []),
    ...plugin.events.flatMap(({ name }) =>
      CORE_EVENT_NAME.test(name) && name.split('.')[0] === plugin.id ? [] : [`event-name:${plugin.id}:${name}`]
    )
  ]
}

const base = { contract: {}, messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} }
const event = <const N extends string>(name: N) =>
  inGroup('app', [coreEvent(name, 'Something happened.', { result: v.picklist(['a']) }, { result: 'a' })])[0]

describe('Ereignisse der Kern-Erweiterungen: Regeln für jeden Eintrag von corePlugins', () => {
  it.each(corePlugins.map((plugin) => [plugin.id, plugin] as const))('%s', (_id, plugin) => {
    expect(problems(plugin)).toEqual([])
  })

  it('die vergebenen ids kommen aus dem Katalog des Kerns', () => {
    expect(RESERVED.sort()).toEqual(
      [
        'access',
        'app',
        'core',
        'environment',
        'epic',
        'ext',
        'extension',
        'feature',
        'files',
        'mcp-endpoint',
        'routine',
        'session',
        'setting',
        'terminal',
        'ticket',
        'work-context',
        'workflow'
      ].sort()
    )
  })
})

describe('Ereignisse der Kern-Erweiterungen: die Regel fängt Proben', () => {
  it('eine Kern-Erweiterung ohne `events`', () => {
    expect(problems(definePlugin({ id: 'probe', ...base }))).toEqual(['events-missing:probe'])
    expect(problems(definePlugin({ id: 'probe', ...base, events: [] }))).toEqual([])
  })

  it('`inbox` mit `canvas.x`: beim Übersetzen und hier', () => {
    // @ts-expect-error: Der erste Teil des Namens ist nicht die id.
    const inbox = definePlugin({ id: 'inbox', ...base, events: [event('canvas.x')] })
    expect(problems(inbox)).toEqual(['event-name:inbox:canvas.x'])
    const typed = definePlugin({ id: 'inbox', ...base, events: [event('inbox.message-received')] })
    expect(problems(typed)).toEqual([])
  })

  it('ein Ereignis ohne Gruppe im Eventkatalog: beim Übersetzen (agenten-zugriff/79)', () => {
    const bare = coreEvent('probe.done', 'Something happened.', {}, {})
    // @ts-expect-error: Ohne `inGroup` hat es keine Gruppe.
    const probe = definePlugin({ id: 'probe', ...base, events: [bare] })
    // @ts-expect-error: Auch im Katalog des Kerns nicht.
    const entry: (typeof kernelEvents)[number] | CoreEventEntry = bare
    expect([probe.events?.[0], entry]).toEqual([bare, bare])
    expect(inGroup('pages', [bare])[0]).toMatchObject({ name: 'probe.done', group: 'pages' })
  })

  it('ein Name außerhalb von kebab-case', () => {
    expect(problems({ id: 'probe', events: [event('probe.Done')] })).toEqual(['event-name:probe:probe.Done'])
  })

  it('eine id, die ein Bereich des Kerns ist', () => {
    expect(problems(definePlugin({ id: 'session', ...base, events: [event('session.x')] }))).toEqual([
      'reserved-id:session'
    ])
    expect(problems({ id: 'workflow', events: [] })).toEqual(['reserved-id:workflow'])
  })
})
