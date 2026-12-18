/**
 * Die Zähler im Ribbon und die Summe in der Titelzeile (app-rahmen/69, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`, Entscheidungen 3, 5, 10 und 13;
 * Clickdummy Variante D, `placeCount` und `ribbonBadge`). Eine Zählregel für beide,
 * damit die Summe immer stimmt: „braucht dich“ in Amber zählt nur, was du
 * beantwortest, Sessions und Inbox. Die Titelzeile zeigt die Summe genau dieser
 * Zähler als Wort. Die Filter der Seitenleiste wirken nicht darauf; die Quellen
 * kommen ungefiltert.
 */
import type { RibbonArea } from '../../../shared/ribbon-areas'
import type { Session, SessionStatus } from '../../../shared/session'
import { m } from '../composables/use-i18n'

type CountedSession = Pick<Session, 'id' | 'archived' | 'status'>

/** Was die Zähler lesen, ungefiltert; `undefined`, solange die Sessions nicht geladen sind. */
export interface CountSources {
  sessions: readonly CountedSession[] | undefined
  /** Einträge der Inbox, die dich brauchen. */
  inboxNeeds: number
  /** Gespräche der Inbox mit Ungelesenem. */
  inboxUnread: number
  /** Features im Feature Backlog. */
  features: number
  featureNeeds?: number
  pendingReviews?: number
  /** Laufende Workflows. */
  runs: number
  /** Felder der Anordnung. */
  panes: number
  worktrees: number
  prototypes: number
  /** Offene Rückmeldungen über alle Prototypen. */
  openNotes: number
}

/** Der Zähler eines Bereichs: Text unter dem Namen, Statusfarbe nur mit Wort. */
export interface AreaCount {
  text: string
  tone?: 'needs-you' | 'running'
  /** Ein Wort, das auch in den Namen des Knopfs gehört; eine bloße Zahl nicht (Clickdummy). */
  spoken: boolean
}

export type AreaCounts = { [K in RibbonArea]?: AreaCount | undefined }

/** Nicht archivierte Sessions mit dem Status, jede ID einmal. */
function sessionsWith(sessions: readonly CountedSession[] | undefined, status: SessionStatus): number {
  return new Set(sessions?.filter((s) => !s.archived && s.status === status).map(({ id }) => id)).size
}

/** Sessions, die dich brauchen: dieselbe Menge für Ribbon und Titelzeile. */
export const sessionsNeedingYou = (sessions: readonly CountedSession[] | undefined): number =>
  sessionsWith(sessions, 'needs-you')

/** Die Summe in der Titelzeile: Sessions und Inbox, die dich brauchen. */
export const attentionTotal = (sources: Pick<CountSources, 'sessions' | 'inboxNeeds'>): number =>
  sessionsNeedingYou(sources.sessions) + sources.inboxNeeds

const needsYou = (n: number): AreaCount => ({ text: m().workflow.needsYou.count(n), tone: 'needs-you', spoken: true })
const running = (n: number): AreaCount => ({ text: m().workflow.needsYou.running(n), tone: 'running', spoken: true })
const word = (text: string): AreaCount => ({ text, spoken: true })
const plain = (n: number | undefined): AreaCount | undefined => (n ? { text: String(n), spoken: false } : undefined)

/**
 * Workspace trägt seit dem Zusammenlegen mit Sessions deren Zähler: was dich braucht, sonst
 * was läuft, sonst die Zahl der Felder der Anordnung.
 */
function workspaceCount(sources: CountSources): AreaCount | undefined {
  const needing = sessionsNeedingYou(sources.sessions)
  if (needing) return needsYou(needing)
  const active = sessionsWith(sources.sessions, 'running')
  return active ? running(active) : plain(sources.panes)
}

function inboxCount({ inboxNeeds, inboxUnread }: CountSources): AreaCount | undefined {
  if (inboxNeeds) return needsYou(inboxNeeds)
  return inboxUnread ? word(m().inbox.unread(inboxUnread)) : undefined
}

/** Die betroffenen Sessions zählen bereits in der Titelsumme. Kein zweites Badge. */
function featureCount({ featureNeeds, pendingReviews, features }: CountSources): AreaCount | undefined {
  if (featureNeeds) return needsYou(featureNeeds)
  if (pendingReviews) return word(m().workflow.reviewList.count(pendingReviews))
  return features ? word(m().sidebar.ribbon.features(features)) : undefined
}

/** Der Zähler je Bereich; ohne Eintrag steht nichts unter dem Namen. Dateien haben keinen. */
export function areaCounts(sources: CountSources): AreaCounts {
  return {
    workspace: workspaceCount(sources),
    features: featureCount(sources),
    inbox: inboxCount(sources),
    workflows: sources.runs ? running(sources.runs) : undefined,
    worktrees: plain(sources.worktrees),
    studio: sources.openNotes ? word(m().studio.openNotes(sources.openNotes)) : plain(sources.prototypes)
  }
}

/**
 * Die Zahl auf dem Symbol: nur Sessions (auf Workspace) und Inbox, nur was dich braucht, 0 zeigt nichts.
 * Zusammen genau die Summe der Titelzeile (`attentionTotal`).
 */
export function ribbonBadges(
  sources: Pick<CountSources, 'sessions' | 'inboxNeeds'>
): Partial<Record<RibbonArea, number>> {
  const sessions = sessionsNeedingYou(sources.sessions)
  return {
    ...(sessions ? { workspace: sessions } : {}),
    ...(sources.inboxNeeds ? { inbox: sources.inboxNeeds } : {})
  }
}

/** Ab 10 „9+“, damit die Zahl auf der Ecke klein bleibt. */
export const badgeText = (n: number): string => (n > 9 ? '9+' : String(n))
