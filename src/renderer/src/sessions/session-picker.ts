import type { Messages } from '../../../shared/i18n'
import type { Session } from '../../../shared/session'
import type { Edge } from '../frame/layout'
import { shellStateWord } from '../terminal/shell-facts'
import { openable } from './session-facts'

/** Jede Session ist höchstens einmal offen: die Sessions aller Felder, ohne Leeres. */
export function openHereIds(ids: Iterable<string | null | undefined>): Set<string> {
  return new Set([...ids].filter((id): id is string => !!id))
}

/** Eine Karte ist gesperrt, wenn die Session schon hier offen ist oder ihr Ort unbekannt (und sie nirgends angehängt). */
export function isUnavailable(session: Session, openHere: ReadonlySet<string>, openIds: readonly string[]): boolean {
  return openHere.has(session.id) || !openable(session, openIds)
}

/** Warum eine Karte gesperrt ist: schon in einem Feld offen, oder der Ort ist unbekannt; frei `undefined`. */
export function blockReason(state: {
  openHere: boolean
  unavailable: boolean
}): 'alreadyOpen' | 'locationUnknown' | undefined {
  if (state.openHere) return 'alreadyOpen'
  return state.unavailable ? 'locationUnknown' : undefined
}

/** Eine Karte der Gruppe „Sessions“ im Popup. */
export interface PickerSessionRow {
  session: Session
  /** Nicht wählbar (`isUnavailable`). */
  blocked: boolean
  /** Der Grund, der statt der Herkunft dasteht (`blockReason`). */
  reason: ReturnType<typeof blockReason>
  title: string
}

/** Der Titel der Karte, bei gesperrten mit dem Grund. */
export function cardTitle(
  title: string,
  state: { openHere: boolean; unavailable: boolean },
  words: { alreadyOpen: string; locationUnknown: string; withReason: (title: string, reason: string) => string }
): string {
  const reason = blockReason(state)
  return reason ? words.withReason(title, words[reason]) : title
}

/** Was die Karten „Neue Session“ und „Neues Terminal“ im Fenster „Daneben“ öffnen (terminal/56). */
export type NewKind = 'session' | 'shell'

/** Was im Fenster „Daneben“ gewählt ist: eine Session oder eine der beiden neuen Karten. */
export type PickerChoice =
  | { kind: 'session'; id: string }
  | { kind: 'shell'; id: string }
  | { kind: 'new'; what: NewKind }

/** Was gewählt ist, nachgeschlagen (`pickerSelection`); `blocked`: noch nichts gewählt, oder es geht nicht (mehr). */
type PickerSelection<S extends { id: string }> = {
  target: { kind: 'new'; what: NewKind } | { kind: 'shell'; id: string } | { kind: 'session'; session: S } | undefined
  blocked: boolean
}

/**
 * Schlägt die Wahl im Fenster „Daneben“ nach (infrastructure/27, aus `use-picker-choice.ts`): eine Karte
 * für Neues, ein Terminal oder eine Session, die es noch gibt. Gesperrt ist eine gesperrte Karte,
 * ein Terminal, das nicht mehr frei ist, eine Session, die nicht wählbar ist, oder keine Wahl.
 */
export function pickerSelection<S extends { id: string }>(
  choice: PickerChoice | undefined,
  sources: {
    sessions: readonly S[]
    newCards: readonly { what: NewKind; blocked: boolean }[]
    unavailable: (session: S) => boolean
    shellAvailable: (id: string) => boolean
  }
): PickerSelection<S> {
  const card = choice?.kind === 'new' ? sources.newCards.find(({ what }) => what === choice.what) : undefined
  if (card) return { target: { kind: 'new', what: card.what }, blocked: card.blocked }
  if (choice?.kind === 'shell' && choice.id)
    return { target: { kind: 'shell', id: choice.id }, blocked: !sources.shellAvailable(choice.id) }
  const session = choice?.kind === 'session' ? sources.sessions.find(({ id }) => id === choice.id) : undefined
  if (!session) return { target: undefined, blocked: true }
  return { target: { kind: 'session', session }, blocked: sources.unavailable(session) }
}

/** Wohin die Wahl kommt: an eine Seite oder in ein leeres Feld (`into`, nicht für Neues). */
type Placement<Id extends string = string> =
  | { kind: 'new'; edge: Edge; what: NewKind }
  | { kind: 'shell'; at: Edge | 'into'; id: string }
  | { kind: 'session'; at: Edge | 'into'; id: Id }

/** Was „an diese Seite“ oder „hinein“ mit der Wahl tut; nichts, wenn sie gesperrt ist. */
export function placementOf<S extends { id: string }>(
  selection: PickerSelection<S>,
  at: Edge | 'into'
): Placement<S['id']> | undefined {
  const { target } = selection
  if (selection.blocked || !target) return undefined
  if (target.kind === 'new') return at === 'into' ? undefined : { kind: 'new', edge: at, what: target.what }
  if (target.kind === 'shell') return { kind: 'shell', at, id: target.id }
  return { kind: 'session', at, id: target.session.id }
}

/** Nur „Neue Session“ braucht Claude Code; „Neues Terminal“ sperrt nichts (Entscheidung 23). */
export function isNewBlocked(what: NewKind, sessionBlock: string | undefined): boolean {
  return what === 'session' && sessionBlock !== undefined
}

/** Was gewählt ist, als Schlüssel der gedrückten Karte: `new:session`, `session:<id>`, `shell:<id>`. */
export function pressedKey(choice: PickerChoice | undefined): string | undefined {
  return choice && (choice.kind === 'new' ? `new:${choice.what}` : `${choice.kind}:${choice.id}`)
}

/** Je Seite das kurze Wort auf dem Knopf, der lange Name für Screenreader und die Pfeiltaste. */
const pickerEdges = [
  { edge: 'left', word: 'left', name: 'openLeft', key: 'ArrowLeft', arrow: '←' },
  { edge: 'right', word: 'right', name: 'openRight', key: 'ArrowRight', arrow: '→' },
  { edge: 'top', word: 'top', name: 'openTop', key: 'ArrowUp', arrow: '↑' },
  { edge: 'bottom', word: 'bottom', name: 'openBottom', key: 'ArrowDown', arrow: '↓' }
] as const satisfies readonly { edge: Edge; word: string; name: string; key: string; arrow: string }[]

/** Die Seite, an die eine Pfeiltaste die Wahl legt; sonst keine. */
export const edgeOfKey = (key: string): Edge | undefined => pickerEdges.find((side) => side.key === key)?.edge

/** Die Seiten-Knöpfe: kurzes Wort mit Pfeiltaste, der lange Name als zugänglicher Name. */
export function sideChoices(words: Messages['environment']['picker']) {
  return pickerEdges.map(({ edge, word, name, key, arrow }) => ({
    edge,
    key,
    arrow,
    word: words[word],
    name: words[name]
  }))
}

/**
 * Die beiden Karten für Neues, nur daneben, nicht für ein leeres Feld (`into`). Gesperrt
 * nennt „Neue Session“ als Titel, warum (`blockText`), sonst steht dort ihr Name.
 */
export function newCards(
  into: boolean,
  words: Messages,
  block: { session: string | undefined; text: string | undefined }
) {
  if (into) return []
  const cards = [
    { what: 'session', icon: 'plus', label: words.sessionDialogs.newSession.native.newTerminalSession },
    { what: 'shell', icon: 'terminal', label: words.environment.shell.newTerminal }
  ] as const
  return cards.map((card) => {
    const blocked = isNewBlocked(card.what, block.session)
    return { ...card, blocked, title: (blocked && block.text) || card.label }
  })
}

interface PickerListInput {
  /** Die Sessions, die Anbieter, Art und Konto der Filter durchlassen. */
  sessions: readonly Session[]
  /** Die Terminals mit `blocked`, wenn sie schon in einem Feld stehen. */
  shells: readonly { shell: { id: string }; blocked: boolean }[]
  openHere: ReadonlySet<string>
  unavailable: (session: Session) => boolean
  titleOf: (session: Session) => string
  words: Parameters<typeof cardTitle>[2]
  /** Für ein leeres Feld: Die Wahl kommt hinein, statt daneben. */
  into: boolean
}

/**
 * Die Karten der Sessions im Popup: Was man wählen kann, steht vorn; gesperrte Karten folgen,
 * damit sie das Raster nicht zerstückeln, mit Titel und Grund. Dazu, was sich wählen lässt
 * (`available`), und für ein leeres Feld, ob es gar nichts gibt (`noItems`) oder nichts Freies
 * (`nothingToChoose`).
 */
export function pickerSessions(input: PickerListInput) {
  const choosable = input.sessions.filter((session) => !input.unavailable(session))
  const ordered = [...choosable, ...input.sessions.filter(input.unavailable)]
  const available = [
    ...choosable.map(({ id }): PickerChoice => ({ kind: 'session', id })),
    ...input.shells
      .filter(({ blocked }) => !blocked)
      .map(({ shell }): PickerChoice => ({ kind: 'shell', id: shell.id }))
  ]
  const rows = ordered.map((session): PickerSessionRow => {
    const state = { openHere: input.openHere.has(session.id), unavailable: input.unavailable(session) }
    const title = cardTitle(input.titleOf(session), state, input.words)
    return { session, blocked: state.unavailable, reason: blockReason(state), title }
  })
  const noItems = input.into && !input.sessions.length && !input.shells.length
  const nothingToChoose = input.into && !available.length
  return { rows, available, noItems, nothingToChoose, hasGrid: rows.length > 0 || input.shells.length > 0 || noItems }
}

/** Was die Karten der Terminals vom Shell-Store und vom Ziehen wissen müssen. */
interface ShellCardSources {
  shells: { titleOf: (id: string) => string; folderOf: (id: string) => string | undefined }
  /** Steht das Terminal noch in keinem Feld? */
  drag: { shellAvailable: (id: string) => boolean }
}

/**
 * Die Karten der Gruppe „Terminals“ im Popup (terminal/56): Ein Terminal, das schon in einem
 * Feld steht, ist gesperrt und nennt im Titel den Grund; dazu Zustandswort und Ordner.
 */
export function shellCards<S extends Parameters<typeof shellStateWord>[0] & { id: string }>(
  list: readonly S[],
  { shells, drag }: ShellCardSources,
  words: Pick<Messages['environment'], 'picker' | 'shell'>
) {
  return list.map((shell) => {
    const title = shells.titleOf(shell.id)
    const blocked = !drag.shellAvailable(shell.id)
    return {
      shell,
      title,
      cardTitle: blocked ? words.picker.withReason(title, words.picker.alreadyOpen) : title,
      status: shellStateWord(shell, words.shell),
      folder: shells.folderOf(shell.id),
      blocked
    }
  })
}

/** Für ein leeres Feld mit genau einer freien Wahl: diese Wahl, sonst `undefined`. */
export function onlyChoice(into: boolean, available: readonly PickerChoice[]): PickerChoice | undefined {
  const [only, ...others] = available
  return into && others.length === 0 ? only : undefined
}
