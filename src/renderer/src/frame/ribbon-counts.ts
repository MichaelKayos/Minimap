/**
 * Die Zähler im Ribbon und die Summe in der Titelzeile (app-rahmen/69, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`, Entscheidungen 3, 5, 10 und 13;
 * Clickdummy Variante D, `placeCount` und `ribbonBadge`). Eine Zählregel für beide,
 * damit die Summe immer stimmt: „braucht dich“ in Amber zählt nur, was du
 * beantwortest, Sessions und Bereiche der Erweiterungen (die Inbox). Die Titelzeile zeigt die Summe genau dieser
 * Zähler als Wort. Die Filter der Seitenleiste wirken nicht darauf; die Quellen
 * kommen ungefiltert.
 */
import type { RibbonArea } from '../../../shared/ribbon-areas'
import type { Session, SessionStatus } from '../../../shared/session'
import { m } from '../composables/use-i18n'

type CountedSession = Pick<Session, 'id' | 'archived' | 'status'>

/**
 * Der Zähler eines Ribbon-Bereichs einer Erweiterung (`ribbonCount` im Renderer-Teil, erweiterungen/18): was dich
 * braucht (Amber, Zahl auf dem Symbol und in der Summe der Titelzeile), sonst ein Wort aus ihrem Katalog, sonst eine
 * bloße Zahl (`count`, nicht vorgelesen; die Worktrees, erweiterungen/08).
 */
export interface PluginAreaCount {
  needs?: number
  word?: string
  count?: number
  /** Die Sprache des Worts, wenn es aus dem Katalog einer Nutzer-Erweiterung kommt (Q19, erweiterungen/29). */
  lang?: 'de' | 'en'
}

/** Was die Zähler lesen, ungefiltert; `undefined`, solange die Sessions nicht geladen sind. */
export interface CountSources {
  sessions: readonly CountedSession[] | undefined
  /** Features im Feature Backlog. */
  features: number
  featureNeeds?: number
  pendingReviews?: number
  /** Laufende Workflows. */
  runs: number
  /** Felder der Anordnung. */
  panes: number
  /** Je Ribbon-Bereich einer Erweiterung sein Zähler (erweiterungen/18). */
  plugins?: Readonly<Record<string, PluginAreaCount>>
}

/** Der Zähler eines Bereichs: Text unter dem Namen, Statusfarbe nur mit Wort. */
export interface AreaCount {
  text: string
  tone?: 'needs-you' | 'running'
  /** Ein Wort, das auch in den Namen des Knopfs gehört; eine bloße Zahl nicht (Clickdummy). */
  spoken: boolean
  /** Die Sprache des Worts; ohne Angabe die des Fensters (erweiterungen/29). */
  lang?: 'de' | 'en'
}

export type AreaCounts = { [K in RibbonArea]?: AreaCount | undefined }

/** Nicht archivierte Sessions mit dem Status, jede ID einmal. */
function sessionsWith(sessions: readonly CountedSession[] | undefined, status: SessionStatus): number {
  return new Set(sessions?.filter((s) => !s.archived && s.status === status).map(({ id }) => id)).size
}

/** Sessions, die dich brauchen: dieselbe Menge für Ribbon und Titelzeile. */
export const sessionsNeedingYou = (sessions: readonly CountedSession[] | undefined): number =>
  sessionsWith(sessions, 'needs-you')

/** Was die Bereiche der Erweiterungen brauchen, je Bereich. */
const pluginNeeds = (sources: Pick<CountSources, 'plugins'>): [string, number][] =>
  Object.entries(sources.plugins ?? {}).flatMap(([area, { needs }]) => (needs ? [[area, needs]] : []))

/** Die Summe in der Titelzeile: Sessions und Bereiche der Erweiterungen (die Inbox), die dich brauchen. */
export const attentionTotal = (sources: Pick<CountSources, 'sessions' | 'plugins'>): number =>
  pluginNeeds(sources).reduce((sum, [, needs]) => sum + needs, sessionsNeedingYou(sources.sessions))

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

/** Der Zähler eines Bereichs einer Erweiterung: was dich braucht vor ihrem Wort. */
function pluginCount({ needs, word: text, count, lang }: PluginAreaCount): AreaCount | undefined {
  if (needs) return needsYou(needs)
  if (!text) return plain(count)
  return lang ? { ...word(text), lang } : word(text)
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
    ...Object.fromEntries(Object.entries(sources.plugins ?? {}).map(([area, count]) => [area, pluginCount(count)])),
    workspace: workspaceCount(sources),
    features: featureCount(sources),
    workflows: sources.runs ? running(sources.runs) : undefined
  }
}

/**
 * Die Zahl auf dem Symbol: nur Sessions (auf Workspace) und Bereiche der Erweiterungen, nur was dich
 * braucht, 0 zeigt nichts. Zusammen genau die Summe der Titelzeile (`attentionTotal`).
 */
export function ribbonBadges(sources: Pick<CountSources, 'sessions' | 'plugins'>): Partial<Record<RibbonArea, number>> {
  const sessions = sessionsNeedingYou(sources.sessions)
  return {
    ...Object.fromEntries(pluginNeeds(sources)),
    ...(sessions ? { workspace: sessions } : {})
  }
}

/** Ab 10 „9+“, damit die Zahl auf der Ecke klein bleibt. */
export const badgeText = (n: number): string => (n > 9 ? '9+' : String(n))
