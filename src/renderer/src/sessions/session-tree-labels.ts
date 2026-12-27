/**
 * Was eine Zeile des Session-Baums Vorlesern sagt (`aria-label`, SessionTree.vue):
 * Titel, Status als Wort, ob sie in einem Feld steht, was gerade an ihr läuft
 * und, eingeklappt oder als Überschrift, was unter ihr geschieht.
 */
import type { Messages } from '../../../shared/i18n'
import type { Session } from '../../../shared/session'
import type { SessionPlace, TreeNode as AnyTreeNode, TreeRow as AnyTreeRow } from './session-tree'
import { sessionStatusWord, waitingWord } from './status'
import { activityWords, descendantActivityCounts, groupActivityWords } from './tree-activity'
import { shellStateWord } from '../terminal/shell-facts'

type TreeNode = AnyTreeNode<Session>
type ShellNode = Extract<TreeNode, { kind: 'shell' }>

/** Was die Zeilen über den Baum hinaus wissen müssen, aus den Stores der Ansicht. */
export interface TreeLabelFacts {
  words: Messages
  /** Steht die Session schon in einem Feld der Anordnung (app-rahmen/39)? */
  inField: (session: Session) => boolean
  shellInField: (id: string) => boolean
  /** Der Zustand der Shell als Wort (Entscheidung 8). */
  shellWord: (id: string) => string
  /** Was an der Session gerade läuft (archivieren, fortsetzen), als Wort. */
  sessionBusy: (id: Session['id']) => string | undefined
  /** Werden die Sessions unter „n beendet“ gerade archiviert? */
  foldArchiving: (key: string) => boolean
}

/** Was an einer Zeile gerade läuft, als Wort; `undefined`, solange nichts läuft. */
export function busyWordOf(node: TreeNode, facts: TreeLabelFacts): string | undefined {
  if (node.kind === 'fold') return facts.foldArchiving(node.key) ? facts.words.sidebar.archiving : undefined
  return node.kind === 'session' ? facts.sessionBusy(node.session.id) : undefined
}

/** Titel und Zustand als Wort, ohne Farbe allein (Entscheidung 8). */
function shellLabel(node: ShellNode, facts: TreeLabelFacts): string {
  const { sidebar } = facts.words
  const placed = facts.shellInField(node.shell.id) ? sidebar.inField : ''
  return [node.title, sidebar.shells.kind, facts.shellWord(node.shell.id), placed].filter(Boolean).join(', ')
}

/** Ohne Gruppierung (app-rahmen/73): „Feature › Ticketnummer“ oder nur das Feature. */
export function placeWord(where: SessionPlace | undefined, words: Messages): string {
  return where ? words.sidebar.place(where.feature, where.ticket) : ''
}

function sessionLabel(node: Extract<TreeNode, { kind: 'session' }>, facts: TreeLabelFacts): string {
  const { session } = node
  const words = facts.words.sidebar
  const count = session.subagents?.length ?? 0
  const placed = facts.inField(session) ? words.inField : ''
  return [
    node.title,
    sessionStatusWord(session.status),
    placeWord(node.where, facts.words),
    waitingWord(session),
    count ? words.subagents(count) : '',
    placed,
    session.automatic ? facts.words.status.originAutomatic : '',
    facts.sessionBusy(session.id)
  ]
    .filter(Boolean)
    .join(', ')
}

/** Was unter einer Überschrift geschieht, als Wörter zum Punkt: „, 1 braucht dich, 2 laufen“. */
function headingActivity(node: TreeNode, words: Messages): string {
  return groupActivityWords(node, words)
    .map((part) => `, ${part}`)
    .join('')
}

export function rowLabel(row: AnyTreeRow<Session>, facts: TreeLabelFacts): string {
  const { node } = row
  const words = facts.words.sidebar
  if (node.kind === 'session') {
    // Eingeklappt sagt sie auch, was unter ihr geschieht: Ihr Punkt fasst es zusammen.
    const below = row.expanded === false ? activityWords(descendantActivityCounts(node), facts.words).join(', ') : ''
    return [sessionLabel(node, facts), below && `${words.beneath} ${below}`].filter(Boolean).join(', ')
  }
  if (node.kind === 'shell') return shellLabel(node, facts)
  if (node.kind === 'fold') {
    const busy = busyWordOf(node, facts)
    return [words.endedLabel(node.children.length), busy].filter(Boolean).join(', ')
  }
  const activity = headingActivity(node, facts.words)
  if (node.kind === 'ticket') {
    const prefix = node.featureTitle ? `${node.featureTitle}, ` : ''
    return `${prefix}${words.ticket(node.ticket.number, node.ticket.title)}${activity}`
  }
  return `${node.title}${activity}`
}

/** Steht die Zeile in einem Feld der Anordnung? Shells wie Sessions; Überschriften nie (app-rahmen/39). */
export function rowInField(node: TreeNode, facts: Pick<TreeLabelFacts, 'inField' | 'shellInField'>): boolean {
  if (node.kind === 'shell') return facts.shellInField(node.shell.id)
  return node.kind === 'session' && facts.inField(node.session)
}

/** Die Shell im aktiven Feld ist hervorgehoben wie die aktuelle Session. */
function isCurrentRow(node: TreeNode, shellHasKeys: (id: string) => boolean, currentKey: string | undefined): boolean {
  return node.kind === 'shell' ? shellHasKeys(node.shell.id) : node.key === currentKey
}

/** Was die Zeilen über den Baum hinaus wissen; SessionTree reicht die Stores herein. */
interface LabelSources extends Pick<TreeLabelFacts, 'inField' | 'shellInField' | 'sessionBusy' | 'foldArchiving'> {
  words: () => Messages
  shell: (id: string) => Parameters<typeof shellStateWord>[0] | undefined
  /** Hat die Shell im aktiven Feld die Tastatur? */
  shellHasKeys: (id: string) => boolean
  currentKey: () => string | undefined
}

/**
 * Was eine Zeile des Session-Baums zeigt und Vorlesern sagt (infrastructure/24): ob sie in einem Feld
 * steht, ob sie die aktuelle ist, ihr `aria-label` und was gerade an ihr läuft. Jede Frage liest
 * die Quellen beim Aufruf, in der Vorlage also reaktiv.
 */
export function treeRowLabels(sources: LabelSources) {
  /** Der Zustand der Shell als Wort, ohne Farbe allein (Entscheidung 8); unbekannt heißt beendet. */
  const shellWord = (id: string): string =>
    shellStateWord(sources.shell(id) ?? { state: 'ended' }, sources.words().environment.shell)
  const facts = (): TreeLabelFacts => ({ ...sources, words: sources.words(), shellWord })
  return {
    shellWord,
    inFieldRow: (row: AnyTreeRow<Session>): boolean => rowInField(row.node, sources),
    currentRow: (row: AnyTreeRow<Session>): boolean =>
      isCurrentRow(row.node, sources.shellHasKeys, sources.currentKey()),
    labelOf: (row: AnyTreeRow<Session>): string => rowLabel(row, facts()),
    busyWord: (node: TreeNode): string | undefined => busyWordOf(node, facts())
  }
}
