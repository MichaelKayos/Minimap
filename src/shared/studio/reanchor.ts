/**
 * Markierungen nach Änderungen wiederfinden (design-studio/19, Spike 05
 * „Algorithmus“, S3, S11, S13), ohne Electron und ohne Oberfläche: ein Ziel
 * der Rückmeldung (`AnchorFacts`) gegen die Elemente der Seite
 * (`PageFacts`) bewerten und daraus den Zustand je Ziel ableiten. Rolle und
 * Name kommen auf beiden Seiten aus dem Accessibility-Baum. Die Gewichte und
 * Schwellen sind die des Spikes; sie werden hier nicht kalibriert.
 */
import type { AnchorAncestor, PageRect } from '../browser-marking'
import { confirmedElement } from './confirmed-target'
import type { Note, NoteTarget } from './note'

/** Gewichte (Konzept §7, S3): Summe der Höchstwerte 145, die Punktzahl wird auf 0–100 begrenzt. */
const WEIGHTS = { key: 80, roleName: 25, ancestors: 20, selector: 15, geometry: 5 } as const
/** Eindeutiger Schlüssel auf passender Elementart: mindestens so viele Punkte. */
const KEY_SHORTCUT = 95
/** Schwellen (S3): automatisch ab 90 mit 30 Abstand zum Zweiten, Vorschlag ab 45. */
export const THRESHOLDS = { auto: 90, gap: 30, suggest: 45 } as const
/** So viele Ziele sucht eine Anfrage höchstens (Rückmeldungen einer Seite mal acht Ziele). */
export const MAX_REANCHOR = 400
/** So viele bewertete Kandidaten behält ein Ziel. */
const MAX_SCORED = 5

/** Was ein Ziel zum Wiederfinden hält: der Anker beim Markieren und die Seite, auf der es lag. */
export interface AnchorFacts {
  route: string
  viewport: { width: number; height: number }
  tag: string
  role: string
  name: string
  testId?: string | undefined
  htmlId?: string | undefined
  classes: string[]
  ancestors: AnchorAncestor[]
  /** Bis zu drei Vorfahren-Tags, von innen nach außen. */
  path: string[]
  /** In Dokumentkoordinaten; fehlt, wenn unbekannt. */
  box?: PageRect | undefined
  /** Die Schlüssel der Seite beim Markieren (S11); leer, wenn unbekannt. */
  pageKeys: string[]
  /** Die Rückmeldung in der Anfrage (Reihenfolge, kein Bezeichner); doppelte Treffer zählen nur in ihr (S11). */
  group?: number | undefined
  /** Vom Nutzer bestätigt (`confirmed-target.ts`); gilt nur ohne Projektschlüssel. */
  confirmed?: boolean | undefined
}

/** Ein Element der Seite, wie das Wiederfinden es sieht. `box` fehlt, wenn es nicht gerendert ist. */
export interface PageElement {
  backendNodeId: number
  tag: string
  role: string
  name: string
  testId?: string | undefined
  htmlId?: string | undefined
  classes: readonly string[]
  ancestors: readonly AnchorAncestor[]
  path: readonly string[]
  box?: PageRect | undefined
}

/** Die Seite jetzt: Route, Layoutgröße, alle Schlüssel und die Elemente, die als Kandidat taugen. */
export interface PageFacts {
  route: string
  viewport: { width: number; height: number }
  keys: readonly string[]
  elements: readonly PageElement[]
  /** Die Seite hat geschlossene Shadow Roots oder Canvas: Was dort liegt, ist nicht zu sehen (S11). */
  opaque: boolean
}

/** Was eine Suche braucht: die Rollen und Schlüssel ihrer Anker; mehr Elemente der Seite bewertet sie nie. */
export interface PageWanted {
  roles: readonly string[]
  keys: readonly string[]
}

/** Rollen und Schlüssel der Anker, für die Seite nur einmal je Wert. */
export const wantedBy = (anchors: readonly AnchorFacts[]): PageWanted => ({
  roles: [...new Set(anchors.map((anchor) => anchor.role))],
  keys: [...new Set(anchors.flatMap((anchor) => (anchor.testId === undefined ? [] : [anchor.testId])))]
})

/** Warum ein Schlüssel nicht voll zählt oder abzieht (Spike 05, S3, S11). */
type KeyFlag = 'duplicate' | 'kind' | 'name-conflict' | 'conflict'

export interface ScoredElement {
  element: PageElement
  score: number
  /** Der Kandidat trägt den Schlüssel des Ankers und zählt voll (eindeutig, passende Art, kein Widerspruch). */
  keyed: boolean
  flags: KeyFlag[]
}

/**
 * Zustand je Ziel (Konzept §6): `attached` automatisch gefunden, `suggested`
 * bis der Nutzer bestätigt, `ambiguous` mehrere Kandidaten, `missing` nicht
 * da, `unsupported` womöglich in einem Teil der Seite, den das Studio nicht
 * durchsucht (geschlossene Shadow Roots, Canvas).
 */
type TargetState = 'attached' | 'suggested' | 'ambiguous' | 'missing' | 'unsupported'

/** Das Wort je Ziel: ein gefundenes, aber nicht gerendertes Ziel heißt „verborgen“ (S13). */
export type TargetWord = TargetState | 'hidden'
/** Das Wort je Rückmeldung; „teilweise zugeordnet“, wenn die Ziele auseinandergehen (Konzept §6). */
export type GroupWord = TargetWord | 'partial'

export interface TargetCandidate {
  backendNodeId: number
  role: string
  name: string
  score: number
  /** In Dokumentkoordinaten; fehlt bei einem verborgenen Element. */
  box?: PageRect | undefined
}

/**
 * Das Ergebnis je Ziel: der Zustand, ob das gefundene oder vorgeschlagene
 * Element verborgen ist (`display: none`, S13), und die Kandidaten: beim
 * Treffer und beim Vorschlag einer, bei „mehrdeutig“ alle ab der Vorschlagsschwelle.
 */
export interface TargetMatch {
  state: TargetState
  hidden: boolean
  candidates: TargetCandidate[]
}

/** Rollen gleicher Elementart (Spike 05): Aktion, Textfeld, Auswahl, Eintrag. */
const KIND: Readonly<Record<string, string>> = {
  button: 'action',
  link: 'action',
  textbox: 'text',
  searchbox: 'text',
  combobox: 'choice',
  listbox: 'choice',
  row: 'item',
  listitem: 'item',
  article: 'item'
}
export const kindOf = (role: string): string => KIND[role] ?? role

const normal = (text: string): string => text.replace(/\s+/gu, ' ').trim().toLowerCase()

function bigrams(text: string): Map<string, number> {
  const grams = new Map<string, number>()
  for (let index = 0; index < text.length - 1; index++) {
    const gram = text.slice(index, index + 2)
    grams.set(gram, (grams.get(gram) ?? 0) + 1)
  }
  return grams
}

/** Bigramm-Dice zweier Namen, ohne Groß- und Kleinschreibung und Leerraum an den Enden. */
export function dice(first: string, second: string): number {
  const a = normal(first)
  const b = normal(second)
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const grams = bigrams(b)
  let common = 0
  for (const [gram, count] of bigrams(a)) common += Math.min(count, grams.get(gram) ?? 0)
  return (2 * common) / (a.length - 1 + (b.length - 1))
}

/** Zwei leere Namen sagen nichts: halbe Ähnlichkeit. */
const nameSimilarity = (a: string, b: string): number => (!a && !b ? 0.5 : dice(a, b))

const roleFactor = (a: string, b: string): number => (a === b ? 1 : kindOf(a) === kindOf(b) ? 0.8 : 0)

/** Je aufgenommenem Vorfahr der beste Treffer; tragen beide einen Schlüssel, zählt nur Gleichheit. */
function ancestorSimilarity(anchor: readonly AnchorAncestor[], candidate: readonly AnchorAncestor[]): number {
  if (!anchor.length) return candidate.length ? 0.5 : 1
  let sum = 0
  for (const wanted of anchor) {
    let best = 0
    for (const other of candidate) {
      if (wanted.role !== other.role) continue
      const value =
        wanted.key && other.key ? Number(wanted.key === other.key) : 0.5 + 0.5 * nameSimilarity(wanted.name, other.name)
      best = Math.max(best, value)
    }
    sum += best
  }
  return sum / anchor.length
}

/** Kurzer Selektor: Tag 4, Klassen-Jaccard 4, Pfad 4, gleiche `id` 3, von 15. */
function selectorSimilarity(anchor: AnchorFacts, candidate: PageElement): number {
  let points = anchor.tag === candidate.tag ? 4 : 0
  const union = new Set([...anchor.classes, ...candidate.classes])
  const shared = anchor.classes.filter((name) => candidate.classes.includes(name)).length
  points += union.size ? (4 * shared) / union.size : 4
  const same = anchor.path.filter((tag, index) => candidate.path[index] === tag).length
  points += anchor.path.length ? (4 * same) / anchor.path.length : 4
  if (anchor.htmlId && anchor.htmlId === candidate.htmlId) points += 3
  return points / 15
}

const visible = (box: PageRect | undefined): box is PageRect => !!box && box.width > 0 && box.height > 0

/** Abstand der Mittelpunkte, 0 ab 300 px; bei anderem Viewport oder unsichtbarem Element 0 (kein Abzug). */
function geometrySimilarity(anchor: PageRect | undefined, candidate: PageRect | undefined, same: boolean): number {
  if (!same || !anchor || !visible(candidate)) return 0
  const dx = anchor.x + anchor.width / 2 - (candidate.x + candidate.width / 2)
  const dy = anchor.y + anchor.height / 2 - (candidate.y + candidate.height / 2)
  return Math.max(0, 1 - Math.hypot(dx, dy) / 300)
}

/** Das Schlüsselschema gilt als intakt, solange ≥ 50 % der aufgenommenen Schlüssel noch da sind (S11). */
function schemeIntact(anchor: AnchorFacts, page: PageFacts): boolean {
  if (!anchor.pageKeys.length) return false
  const present = new Set(page.keys)
  return anchor.pageKeys.filter((key) => present.has(key)).length / anchor.pageKeys.length >= 0.5
}

interface Parts {
  element: PageElement
  key: number
  rest: number
  names: number
  flags: KeyFlag[]
}

function keyPoints(anchor: AnchorFacts, element: PageElement, holders: number, intact: boolean) {
  if (!anchor.testId) return { key: 0, flags: [] as KeyFlag[] }
  if (element.testId === anchor.testId) {
    if (holders > 1) return { key: WEIGHTS.key / 2, flags: ['duplicate' as const] }
    if (roleFactor(anchor.role, element.role) === 0) return { key: WEIGHTS.key / 2, flags: ['kind' as const] }
    return { key: WEIGHTS.key, flags: [] }
  }
  if (intact && element.testId !== undefined) return { key: -WEIGHTS.key / 2, flags: ['conflict' as const] }
  return { key: 0, flags: [] }
}

/**
 * Die Kandidaten eines Ziels mit Punktzahl, beste zuerst, höchstens fünf:
 * alle Elemente gleicher Art und alle Träger des Schlüssels. Rundung auf 0,1
 * wie im Spike.
 */
export function scoreCandidates(anchor: AnchorFacts, page: PageFacts): ScoredElement[] {
  const holders = anchor.testId ? page.elements.filter((element) => element.testId === anchor.testId).length : 0
  const intact = schemeIntact(anchor, page)
  const sameViewport = Math.abs(page.viewport.width - anchor.viewport.width) <= 1
  const kind = kindOf(anchor.role)
  const pool = page.elements.filter(
    (element) => (anchor.testId !== undefined && element.testId === anchor.testId) || kindOf(element.role) === kind
  )
  const parts: Parts[] = pool.map((element) => {
    const names = nameSimilarity(anchor.name, element.name)
    const rest =
      WEIGHTS.roleName * roleFactor(anchor.role, element.role) * names +
      WEIGHTS.ancestors * ancestorSimilarity(anchor.ancestors, element.ancestors) +
      WEIGHTS.selector * selectorSimilarity(anchor, element) +
      WEIGHTS.geometry * geometrySimilarity(anchor.box, element.box, sameViewport)
    return { element, names, rest, ...keyPoints(anchor, element, holders, intact) }
  })
  // Namenswiderspruch (S3): Der Schlüsselträger heißt anders, ein anderer Kandidat trägt Rolle und Namen des Ankers.
  for (const part of parts) {
    if (part.key !== WEIGHTS.key || part.names >= 0.5) continue
    const rival = parts.some(
      (other) => other !== part && other.names >= 0.9 && roleFactor(anchor.role, other.element.role) === 1
    )
    if (rival) {
      part.key = WEIGHTS.key / 2
      part.flags.push('name-conflict')
    }
  }
  return parts
    .map(({ element, key, rest, flags }) => {
      const keyed = key === WEIGHTS.key
      const sum = keyed ? Math.max(key + rest, KEY_SHORTCUT) : key + rest
      return { element, keyed, flags, score: Math.round(Math.min(100, Math.max(0, sum)) * 10) / 10 }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SCORED)
}

/**
 * Die Entscheidung über die bewerteten Kandidaten (S3, S11): automatisch nur
 * mit Projektschlüssel, ab 90 Punkten und 30 Abstand zum Zweiten, nie bei
 * doppeltem, artfremdem oder widersprüchlichem Schlüssel. Sonst ab 45 ein
 * Vorschlag, oder „mehrdeutig“, wenn auch der Zweite ab 45 liegt und der
 * Abstand unter 30 bleibt. Darunter „Ziel fehlt“.
 */
export function decide(scored: readonly ScoredElement[]): 'attached' | 'suggested' | 'ambiguous' | 'missing' {
  const [top, second] = scored
  if (!top || top.score < THRESHOLDS.suggest) return 'missing'
  const gap = top.score - (second?.score ?? 0)
  if (top.keyed && top.score >= THRESHOLDS.auto && gap >= THRESHOLDS.gap) return 'attached'
  if (second && second.score >= THRESHOLDS.suggest && gap < THRESHOLDS.gap) return 'ambiguous'
  return 'suggested'
}

const candidateOf = ({ element, score }: ScoredElement): TargetCandidate => ({
  backendNodeId: element.backendNodeId,
  role: element.role,
  name: element.name,
  score,
  ...(visible(element.box) ? { box: element.box } : {})
})

function matchOf(scored: readonly ScoredElement[], page: PageFacts): TargetMatch {
  const state = decide(scored)
  if (state === 'missing') return { state: page.opaque ? 'unsupported' : 'missing', hidden: false, candidates: [] }
  if (state === 'ambiguous')
    return {
      state,
      hidden: false,
      candidates: scored.filter(({ score }) => score >= THRESHOLDS.suggest).map(candidateOf)
    }
  const top = scored[0] as ScoredElement
  return { state, hidden: !visible(top.element.box), candidates: [candidateOf(top)] }
}

const missing = (): TargetMatch => ({ state: 'missing', hidden: false, candidates: [] })

/** Ein Ziel auf seiner Route: bestätigt und eindeutig wiedererkannt automatisch, sonst nach den Schwellen. */
function matchHere(anchor: AnchorFacts, page: PageFacts): TargetMatch {
  const scored = scoreCandidates(anchor, page)
  const element = confirmedElement(anchor, page)
  if (!element) return matchOf(scored, page)
  const score = scored.find((item) => item.element === element)?.score ?? THRESHOLDS.suggest
  const candidate = candidateOf({ element, score, keyed: false, flags: [] })
  return { state: 'attached', hidden: !visible(element.box), candidates: [candidate] }
}

/**
 * Alle Ziele einer Seite auf einmal: Weicht die kanonische Route ab, fehlt
 * jedes Ziel (Kontext). Landen zwei automatische Treffer derselben
 * Rückmeldung (`group`) auf demselben Element, werden beide „mehrdeutig“
 * (S11); zwei Rückmeldungen dürfen auf dasselbe Element zeigen.
 */
export function reanchor(anchors: readonly AnchorFacts[], page: PageFacts): TargetMatch[] {
  const matches = anchors.map((anchor) => (anchor.route === page.route ? matchHere(anchor, page) : missing()))
  const slotOf = (match: TargetMatch, at: number): string | undefined => {
    const node = match.state === 'attached' ? match.candidates[0]?.backendNodeId : undefined
    return node === undefined ? undefined : `${anchors[at]?.group ?? ''}:${node}`
  }
  const attachedTo = new Map<string, number>()
  matches.forEach((match, at) => {
    const slot = slotOf(match, at)
    if (slot !== undefined) attachedTo.set(slot, (attachedTo.get(slot) ?? 0) + 1)
  })
  return matches.map((match, at) => {
    const slot = slotOf(match, at)
    return slot !== undefined && (attachedTo.get(slot) ?? 0) > 1
      ? { ...match, state: 'ambiguous', hidden: false }
      : match
  })
}

/**
 * Ein Ziel einer Rückmeldung als Anker: Route, Viewport und Schlüssel der
 * Seite stehen an der Rückmeldung, der Pfad als `main > div > button` (die
 * Vorfahren von außen nach innen, zuletzt das Ziel selbst, `noteTarget`).
 * Fehlt ein Feld (Datei von Hand), zählt es als leer.
 */
export function anchorFactsOf(note: Pick<Note, 'route' | 'viewport' | 'pageKeys'>, target: NoteTarget): AnchorFacts {
  const parts = (target.path ?? '')
    .split('>')
    .map((part) => part.trim())
    .filter(Boolean)
  const last = parts.pop() ?? ''
  const tag = target.tag ?? /^[a-z][\w-]*/iu.exec(last)?.[0]?.toLowerCase() ?? ''
  return {
    route: note.route,
    viewport: note.viewport,
    tag,
    role: target.role,
    name: target.name,
    testId: target.testId,
    htmlId: target.htmlId,
    classes: target.classes ?? [],
    ancestors: (target.ancestors ?? []).map(({ role, name, key }) => ({ role, name, ...(key ? { key } : {}) })),
    path: parts
      .reverse()
      .map((part) => /^[a-z][\w-]*/iu.exec(part)?.[0]?.toLowerCase() ?? part)
      .slice(0, 3),
    box: target.box,
    pageKeys: note.pageKeys ?? [],
    ...(target.confirmed && { confirmed: true })
  }
}
