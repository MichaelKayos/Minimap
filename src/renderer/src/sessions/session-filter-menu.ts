/**
 * Das Menü „Filtern“ im Bereich Sessions (app-rahmen/72, Plan `seitenleiste.md`,
 * Entscheidungen 7, 9 und 10; Clickdummy `filterMenu`, `identityGroups`,
 * `activeFilterWords`, `dropHiddenFilters`), ohne Oberfläche: welche Gruppen stehen,
 * welche Zahl jeder Eintrag zeigt und welche Wörter der Chip nennt.
 */
import type { Session, SessionStatus } from '../../../shared/session'
import type { Messages } from '../../../shared/i18n'
import { targets } from '../../../shared/provider-settings'
import type { SessionTreeGrouping } from '../../../shared/settings'
import {
  accountChoice,
  matchesSession,
  providerGroupOf,
  providerName,
  type AccountNames,
  type Selection,
  type StatusChoice
} from './session-identity'

type Identity = Pick<Session, 'kind' | 'status' | 'providerId' | 'account' | 'accountNumber'>

/** Die Status im Menü, in dieser Reihenfolge: braucht dich, läuft, frei, beendet. */
const menuStatuses: readonly SessionStatus[] = ['needs-you', 'running', 'free', 'ended']

/** Die Gruppen mit einer Wahl, in der Reihenfolge des Menüs. */
type IdentityKey = 'provider' | 'kind' | 'account'
type IdentityValue = string | number

interface MenuEntry<V> {
  value: V
  checked: boolean
  /** Sessions, die zu allen anderen gesetzten Gruppen passen und zu diesem Eintrag (facettiert). */
  count: number
}

interface IdentityGroup {
  key: IdentityKey
  /** „Alle“ zuerst (Wert `''` oder `0`), dann die vorkommenden Werte. */
  entries: MenuEntry<IdentityValue>[]
}

interface FilterMenu {
  statuses: MenuEntry<SessionStatus>[]
  groups: IdentityGroup[]
  /** Die Kontonamen, mit denen das Menü gezählt hat und die seine Einträge nennen. */
  names: AccountNames
}

const noNames: AccountNames = new Map()

const ALL: Record<IdentityKey, IdentityValue> = { provider: '', kind: '', account: 0 }
const valueOf: Record<IdentityKey, (item: Identity, names: AccountNames) => IdentityValue> = {
  provider: providerGroupOf,
  kind: (item) => item.kind ?? 'terminal',
  account: accountChoice
}
const providerOrder = [targets.background.instanceId, targets.chat.instanceId]
const kindOrder = ['terminal', 'native']

function rankIn(order: readonly IdentityValue[], value: IdentityValue): number {
  const at = order.indexOf(value)
  return at < 0 ? order.length : at
}

/** Die vorkommenden Konten: die mit Namen in der Folge des Eintragens, dann „Unbekannt“ (`-1`) und die Nummern. */
export function presentAccounts(sessions: readonly Identity[], names: AccountNames): IdentityValue[] {
  const values = new Set(sessions.map((item) => accountChoice(item, names)))
  const numbers = [...values].filter((value) => typeof value === 'number')
  return [...[...names.keys()].filter((id) => values.has(id)), ...numbers.sort((a, b) => a - b)]
}

/** Die vorkommenden Werte einer Gruppe. */
function presentValues(key: IdentityKey, sessions: readonly Identity[], names: AccountNames): IdentityValue[] {
  if (key === 'account') return presentAccounts(sessions, names)
  const values = [...new Set(sessions.map((item) => valueOf[key](item, names)))]
  const order = key === 'provider' ? providerOrder : kindOrder
  return values.sort((a, b) => rankIn(order, a) - rankIn(order, b) || String(a).localeCompare(String(b)))
}

/** Die Gruppen Anbieter, Art und Konto, die im Menü stehen: nur mit mindestens zwei vorkommenden Werten. */
export function shownGroups(
  sessions: readonly Identity[],
  names: AccountNames = noNames
): Map<IdentityKey, IdentityValue[]> {
  const keys: IdentityKey[] = ['provider', 'kind', 'account']
  return new Map(
    keys.map((key) => [key, presentValues(key, sessions, names)] as const).filter(([, values]) => values.length > 1)
  )
}

/** Die Wahl ohne die Gruppe `skip`: Deren Zahlen rechnen nur die anderen Gruppen mit. */
function without(selection: Selection, skip: IdentityKey | 'status'): Selection {
  return skip === 'status' ? { ...selection, status: [] } : { ...selection, [skip]: ALL[skip] }
}

/**
 * Was der Baum aus einer gefilterten Liste zeigt (`sessionsInTree`): Er filtert zuerst und
 * wählt dann, etwa ohne alte Beendete, deren laufende Nachfahren weggefiltert sind.
 */
type InTree<S> = (sessions: readonly S[]) => readonly S[]

function counter<S extends Identity>(
  sessions: readonly S[],
  selection: Selection,
  skip: IdentityKey | 'status',
  inTree: InTree<S>,
  names: AccountNames
) {
  const others = sessions.filter((item) => matchesSession(item, without(selection, skip), names))
  return (test: (item: Identity) => boolean) => inTree(others.filter(test)).length
}

/**
 * Das ganze Menü: Status mit Häkchen, dann die Gruppen mit je einer Wahl, je Eintrag die Zahl
 * der Sessions, die der Baum mit dieser Wahl zeigte (`inTree`; ohne: die Liste, wie sie ist).
 * Welche Gruppen stehen, sagt der ungefilterte Baum.
 */
export function filterMenu<S extends Identity>(
  sessions: readonly S[],
  selection: Selection,
  inTree: InTree<S> = (list) => list,
  names: AccountNames = noNames
): FilterMenu {
  const byStatus = counter(sessions, selection, 'status', inTree, names)
  const chosen = selection.status ?? []
  const statuses = menuStatuses.map((value) => ({
    value,
    checked: chosen.includes(value),
    count: byStatus((item) => item.status === value)
  }))
  const groups = [...shownGroups(inTree(sessions), names)].map(([key, values]): IdentityGroup => {
    const count = counter(sessions, selection, key, inTree, names)
    const current = selection[key] || ALL[key]
    return {
      key,
      entries: [
        { value: ALL[key], checked: current === ALL[key], count: count(() => true) },
        ...values.map((value) => ({
          value,
          checked: current === value,
          count: count((item) => valueOf[key](item, names) === value)
        }))
      ]
    }
  })
  return { statuses, groups, names }
}

/**
 * Was von der Wahl wegfällt, weil seine Gruppe nicht mehr im Menü steht oder sein Wert
 * nicht mehr vorkommt; `undefined`, wenn alles bleibt.
 */
export function droppedFilters(
  selection: Selection,
  groups: ReadonlyMap<IdentityKey, readonly IdentityValue[]>
): Partial<Selection> | undefined {
  const keys: IdentityKey[] = ['provider', 'kind', 'account']
  const stale = keys.filter((key) => selection[key] && !groups.get(key)?.includes(selection[key]))
  return stale.length ? Object.fromEntries(stale.map((key) => [key, ALL[key]])) : undefined
}

/** Ist neben dem Status noch etwas gesetzt? Dann heißt der leere Treffer „Keine Session passt zu den Filtern.“ */
export const identityFiltered = (selection: Selection): boolean =>
  !!(selection.provider || selection.kind || selection.account)

/** Das Wort eines Status im Filter. */
const statusWord = (status: StatusChoice, words: Messages): string =>
  status === 'unknown' ? words.providerSettings.unknown : words.status.session[status]

/** Das Wort eines Kontos: sein Name, sonst „Konto N“. Eine Kennung ohne Namen heißt „Unbekannt“, sie steht nie da. */
export function accountWord(value: IdentityValue, words: Messages, names: AccountNames): string {
  if (typeof value === 'string') return names.get(value) ?? words.providerSettings.unknown
  return value === -1 ? words.providerSettings.unknown : words.sessionFilters.accountNumber(value)
}

/** Das Wort eines Eintrags im Menü. */
function entryWord(key: IdentityKey, value: IdentityValue, words: Messages, names: AccountNames): string {
  const labels = words.providerSettings
  if (value === ALL[key]) return words.sessionFilters.all
  if (key === 'provider') return providerName(String(value), labels)
  if (key === 'kind') return labels[value === 'native' ? 'native' : 'terminal']
  return accountWord(value, words, names)
}

/** Die gesetzten Werte in der Reihenfolge des Menüs, für den Chip „Filter aktiv: …“; `-1` heißt dort „Konto unbekannt“. */
export function activeFilterWords(selection: Selection, words: Messages, names: AccountNames = noNames): string[] {
  const wordOf = (key: IdentityKey, value: IdentityValue) =>
    value === -1 ? words.sessionFilters.accountUnknown : entryWord(key, value, words, names)
  const chosen = selection.status ?? []
  const statuses = [...menuStatuses, 'unknown' as const].filter((status) => chosen.includes(status))
  const keys: IdentityKey[] = ['provider', 'kind', 'account']
  return [
    ...statuses.map((status) => statusWord(status, words)),
    ...keys.flatMap((key) => (selection[key] ? [wordOf(key, selection[key])] : []))
  ]
}

/** Wie viele Werte der Chip zeigt: so viele, wie ganz hineinpassen, mindestens einer. */
export function fittedCount(total: number, fits: (shown: number) => boolean): number {
  for (let shown = total; shown > 1; shown--) if (fits(shown)) return shown
  return Math.min(total, 1)
}

/** Ein Eintrag des Menüs, wie `SessionFilterItem.vue` ihn zeigt. */
interface MenuItem {
  key: string
  role: 'menuitemcheckbox' | 'menuitemradio'
  word: string
  /** Fehlt bei „Anzeige“: Die Wahl filtert nicht. */
  count?: number
  checked: boolean
  pick(): void
}

/** Was ein Klick auf einen Eintrag ändert; die Komponente reicht den Store herein. */
interface MenuActions {
  toggleStatus: (status: SessionStatus) => void
  choose: (key: IdentityKey, value: IdentityValue) => void
  setGrouping: (grouping: SessionTreeGrouping) => void
}

/**
 * Die Gruppen des Menüs mit Wörtern und Klicks: Status, dann Anbieter, Art und Konto, soweit
 * sie stehen, zuletzt „Anzeige“ (gruppiert oder ohne Gruppierung, app-rahmen/73).
 */
export function menuSections(
  view: FilterMenu,
  words: Messages,
  grouping: SessionTreeGrouping,
  actions: MenuActions
): { key: string; label: string; items: MenuItem[] }[] {
  const filterWords = words.sessionFilters
  const status = view.statuses.map((entry): MenuItem => ({
    key: entry.value,
    role: 'menuitemcheckbox',
    word: statusWord(entry.value, words),
    count: entry.count,
    checked: entry.checked,
    pick: () => actions.toggleStatus(entry.value)
  }))
  const display = (['grouped', 'flat'] as const).map((value): MenuItem => ({
    key: value,
    role: 'menuitemradio',
    word: filterWords[value],
    checked: grouping === value,
    pick: () => actions.setGrouping(value)
  }))
  return [
    { key: 'status', label: filterWords.state, items: status },
    ...view.groups.map((group) => ({
      key: group.key,
      label: filterWords[group.key],
      items: group.entries.map((entry): MenuItem => ({
        key: String(entry.value),
        role: 'menuitemradio',
        word: entryWord(group.key, entry.value, words, view.names),
        count: entry.count,
        checked: entry.checked,
        pick: () => actions.choose(group.key, entry.value)
      }))
    })),
    { key: 'display', label: filterWords.display, items: display }
  ]
}
