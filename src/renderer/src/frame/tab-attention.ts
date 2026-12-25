/**
 * „braucht dich“ am Tab (app-rahmen/97, Plan `.scratch/app-rahmen/specs/tabs.md`, Entscheidungen 9 und 27). Reine
 * Logik ohne Vue: wie viele Sessions in den Feldern eines Tabs dich brauchen (dieselbe Regel wie Ribbon und
 * Titelzeile, `ribbon-counts.ts`), das Wort dazu, welche Tabs im Hintergrund eben begonnen haben, dich zu brauchen,
 * und die eine gebündelte Ansage. Die Leiste ist `components/frame/TabBar.vue`, die Ansage `use-tab-attention.ts`.
 */
import type { Messages } from '../../../shared/i18n'
import type { Session } from '../../../shared/session'
import { sessionsNeedingYou } from './ribbon-counts'
import { contentsOf, type View } from './view-history'

/** Die Sessions in den Feldern des Tabs, die dich brauchen: nicht archiviert, jede einmal, unbekannte nicht. */
export function tabNeedsYou(
  view: View,
  sessions: readonly Pick<Session, 'id' | 'archived' | 'status'>[] | undefined
): number {
  const ids = new Set(contentsOf(view).flatMap((content) => (content.kind === 'session' ? [content.id] : [])))
  return ids.size ? sessionsNeedingYou(sessions?.filter(({ id }) => ids.has(id))) : 0
}

/** Das Wort am Tab: „braucht dich“ für eine Session, „2 brauchen dich“ für mehrere, sonst nichts. */
export function tabNeedsYouWord(count: number, m: Messages): string {
  if (!count) return ''
  return count === 1 ? m.status.session['needs-you'] : m.environment.switcher.needsYou(count)
}

/**
 * Die Tabs außer dem vorderen, die eben begonnen haben, dich zu brauchen (von 0 auf mehr). Beim ersten Laden
 * (`before` fehlt) und für einen neuen Tab nichts: nur ein Wechsel wird angesagt, kein Bestand.
 */
export function newlyNeeding(
  before: ReadonlyMap<number, number> | undefined,
  now: ReadonlyMap<number, number>,
  front: number | undefined
): number[] {
  if (!before) return []
  return [...now].flatMap(([id, count]) => (count > 0 && before.get(id) === 0 && id !== front ? [id] : []))
}

/** Die eine Ansage für die gebündelten Tabs: ein oder zwei mit Titel, mehr mit ihrer Zahl. */
export function attentionAnnouncement(titles: readonly string[], m: Messages): string | undefined {
  const [first, second] = titles
  if (first === undefined) return undefined
  if (second === undefined) return m.tabs.backgroundNeedsYou(first)
  return titles.length === 2 ? m.tabs.backgroundNeedYouBoth(first, second) : m.tabs.backgroundNeedYouMany(titles.length)
}
