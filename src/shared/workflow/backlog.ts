/**
 * Was das Feature Backlog zeigt, ohne Oberfläche (workflow-board/49): die Epic-
 * Karten in ihrer Reihenfolge, ihre Summen und die Zeile „braucht dich: … ·
 * läuft: …“, die Features ohne Epic, die Zeile „brauchen dich“ im Kopf und die
 * flache Suche. Das Epic eines Features löst `epics.ts` auf; die Features in
 * Epic und ohne Epic stehen nach der Priorität (`priority.ts`, workflow-board/60).
 */
import { matchesFeature, type AttentionCounts } from './board'
import { featureEpic, unlistedEpicIds } from './epics'
import type { BacklogSection } from './backlog-sections'
import type { Feature, WorkflowEpic } from './model'
import { ordered } from './priority'

/** Der Abschnitt klappt zu, war er offen, und auf, war er zu. */
export function toggled(sections: readonly BacklogSection[], section: BacklogSection): BacklogSection[] {
  return sections.includes(section) ? sections.filter((one) => one !== section) : [...sections, section]
}

/**
 * Features, bei denen eine Session dich braucht, zuerst, dann die mit laufender
 * Session; sonst bleibt die Folge (nach Name, wie gelesen).
 */
export function byAttention<T extends { id: string }>(
  features: readonly T[],
  attentionOf: (id: string) => AttentionCounts
): T[] {
  const rank = (id: string): number => {
    const { needsYou, running } = attentionOf(id)
    return needsYou ? 0 : running ? 1 : 2
  }
  return features
    .map((feature, index) => ({ feature, index, rank: rank(feature.id) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ feature }) => feature)
}

/** Die Zähler eines Features, die eine Summe braucht (`FeatureStats` der Übersicht erfüllt sie). */
export interface Figures {
  open: number
  blocked: number
  closed: number
  /** Alle Tickets des Features, auch archivierte: ohne sie gibt es keinen Balken. */
  total: number
}

/** Summe über mehrere Features, für Karte, Abschnitt und Kopf. `done` und `stuck`: Anteile in Prozent, wie beim Feature. */
export interface Sums extends Figures, AttentionCounts {
  done: number
  stuck: number
}

const NO_SUMS: Sums = { open: 0, blocked: 0, closed: 0, total: 0, done: 0, stuck: 0, needsYou: 0, running: 0 }

interface Lookups {
  figuresOf: (id: string) => Figures | undefined
  attentionOf: (id: string) => AttentionCounts
}

export function sumsOf(features: readonly Pick<Feature, 'id'>[], { figuresOf, attentionOf }: Lookups): Sums {
  const sum = { ...NO_SUMS }
  for (const { id } of features) {
    const figures = figuresOf(id)
    if (figures) {
      sum.open += figures.open
      sum.blocked += figures.blocked
      sum.closed += figures.closed
      sum.total += figures.total
    }
    const attention = attentionOf(id)
    sum.needsYou += attention.needsYou
    sum.running += attention.running
  }
  const active = sum.open + sum.closed
  return { ...sum, done: active ? (sum.closed / active) * 100 : 0, stuck: active ? (sum.blocked / active) * 100 : 0 }
}

/** Ein Epic als Karte der Übersicht. */
export interface EpicCard {
  id: string
  /** Mit Eintrag in `epics`; sonst nur über `epic:` bekannt: Titel ist die ID, es fehlt die Beschreibung. */
  listed: boolean
  title: string
  description: string
  /** Alle Features des Epics, auch eingestellte. */
  featureCount: number
  /** Die sichtbaren Features nach der Priorität des Epics; Zahl und Summen zählen nur sie. */
  members: Feature[]
  sums: Sums
  /** Features, die dich brauchen, und, ohne diese, die mit laufender Session; in der Folge von `members`. */
  needsYou: Feature[]
  running: Feature[]
  /** `empty`: kein Feature. `all-sunset`: Features da, aber alle eingestellt und ausgeblendet. */
  state: 'empty' | 'all-sunset' | undefined
}

export interface BacklogInput extends Lookups {
  features: readonly Feature[]
  epics: readonly WorkflowEpic[]
  showSunset: boolean
}

function buildCard(input: BacklogInput, id: string, entry: WorkflowEpic | undefined): EpicCard {
  const all = input.features.filter((feature) => feature.epic === id)
  const members = ordered(
    all.filter((feature) => input.showSunset || !feature.sunset),
    entry?.features ?? []
  )
  return {
    id,
    listed: !!entry,
    title: entry?.title ?? id,
    description: entry?.description ?? '',
    featureCount: all.length,
    members,
    sums: sumsOf(members, input),
    needsYou: members.filter((feature) => input.attentionOf(feature.id).needsYou),
    running: members.filter(
      (feature) => !input.attentionOf(feature.id).needsYou && input.attentionOf(feature.id).running
    ),
    state: !all.length ? 'empty' : !members.length ? 'all-sunset' : undefined
  }
}

/**
 * Die Epic-Karten in fester Reihenfolge (Entscheidung 6): die eingetragenen
 * in der Reihenfolge von `epics`, danach die nur über `epic:` bekannten
 * alphabetisch nach ID. Wie viele Features dich brauchen, ändert nichts daran.
 */
export function epicCards(input: BacklogInput): EpicCard[] {
  return [
    ...input.epics.map((entry) => buildCard(input, entry.id, entry)),
    ...unlistedEpicIds(input.features, input.epics).map((id) => buildCard(input, id, undefined))
  ]
}

/** Die Karte eines Epics, `undefined`, wenn es keins mehr gibt (gelöscht, von außen entfernt). */
export function epicCardOf(input: BacklogInput, id: string): EpicCard | undefined {
  const entry = input.epics.find((one) => one.id === id)
  if (entry) return buildCard(input, id, entry)
  return input.features.some((feature) => feature.epic === id) ? buildCard(input, id, undefined) : undefined
}

/**
 * Die sichtbaren Features ohne Epic in der Reihenfolge von `looseFeatures` der
 * Konfiguration (`list`), nicht gelistete alphabetisch dahinter. Ein Feature mit
 * unbekanntem Epic gehört zu dessen Karte.
 */
export function looseFeatures(visible: readonly Feature[], list: readonly string[]): Feature[] {
  return ordered(
    visible.filter((feature) => !feature.epic),
    list
  )
}

/** So viele Namen nennt die Zeile einer Epic-Karte je Gruppe; der Rest steht als „+n“. */
const NAMES_PER_GROUP = 2

interface AttentionGroup {
  names: string[]
  more: number
}

function group(features: readonly Feature[]): AttentionGroup | undefined {
  if (!features.length) return undefined
  return {
    names: features.slice(0, NAMES_PER_GROUP).map(({ title }) => title),
    more: Math.max(0, features.length - NAMES_PER_GROUP)
  }
}

/** Die Zeile „braucht dich: A, B +n · läuft: C“ einer Epic-Karte; nur die Gruppen, in denen etwas ist. */
export function attentionLine(card: Pick<EpicCard, 'needsYou' | 'running'>): {
  needsYou?: AttentionGroup
  running?: AttentionGroup
} {
  const needsYou = group(card.needsYou)
  const running = group(card.running)
  return { ...(needsYou ? { needsYou } : {}), ...(running ? { running } : {}) }
}

/** Das Epic eines Features zum Anzeigen: Titel, bei einem nicht eingetragenen die ID, ohne Epic `undefined`. */
export function epicLabel(feature: Pick<Feature, 'epic'>, epics: readonly WorkflowEpic[]): string | undefined {
  const epic = featureEpic(feature, epics)
  return epic ? (epic.kind === 'listed' ? epic.epic.title : epic.id) : undefined
}

export interface NeedsYouEntry {
  feature: Feature
  /** Das Epic in Klammern, bei Features ohne Epic `undefined`. */
  epic: string | undefined
}

/**
 * Die Zeile „5 Features brauchen dich: …“ im Kopf (Entscheidung 20): alle
 * sichtbaren Features, die dich brauchen, nach Dringlichkeit, mit ihrem Epic.
 * Sie gleicht aus, dass Epic-Karten fest stehen.
 */
export function needsYouEntries(
  visible: readonly Feature[],
  epics: readonly WorkflowEpic[],
  attentionOf: (id: string) => AttentionCounts
): NeedsYouEntry[] {
  return byAttention(visible, attentionOf)
    .filter(({ id }) => attentionOf(id).needsYou)
    .map((feature) => ({ feature, epic: epicLabel(feature, epics) }))
}

/** Ob ein Feature zur Suche passt: wie `matchesFeature`, dazu über den Titel seines Epics (Entscheidung 12). */
function matchesBacklogFeature(feature: Feature, epics: readonly WorkflowEpic[], query: string): boolean {
  if (matchesFeature(feature, query)) return true
  const wanted = query.trim().toLocaleLowerCase()
  return (epicLabel(feature, epics) ?? '').toLocaleLowerCase().includes(wanted)
}

/** Ob eine Epic-Karte zur Suche passt: Titel, ID oder Beschreibung. */
export function matchesEpic(card: Pick<EpicCard, 'id' | 'title' | 'description'>, query: string): boolean {
  const wanted = query.trim().toLocaleLowerCase()
  if (!wanted) return true
  return [card.title, card.id, card.description].join(' ').toLocaleLowerCase().includes(wanted)
}

/**
 * Die Treffer der Suche in der Übersicht, flach (Entscheidung 12): passende
 * Epic-Karten und alle passenden sichtbaren Features, auch die in Epics, nach
 * Dringlichkeit. Ohne Epics sind es die Features wie bisher.
 */
export function searchBacklog(input: BacklogInput, query: string): { epics: EpicCard[]; features: Feature[] } {
  const visible = input.features.filter((feature) => input.showSunset || !feature.sunset)
  return {
    epics: epicCards(input).filter((card) => matchesEpic(card, query)),
    features: byAttention(
      visible.filter((feature) => matchesBacklogFeature(feature, input.epics, query)),
      input.attentionOf
    )
  }
}

/** Im geöffneten Epic filtert die Suche nur seine Features (Entscheidung 12). */
export function searchEpic(card: EpicCard, query: string): Feature[] {
  return card.members.filter((feature) => matchesFeature(feature, query))
}
