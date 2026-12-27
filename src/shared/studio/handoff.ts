/**
 * Aufträge des Studios (design-studio/17, Spike 07 §1, S5, S7, S8, Q10, N5):
 * je Auftrag eine Datei `.minimap/studio/handoffs/ho-<id>.md` im Arbeitsordner
 * der empfangenden Session. Hier stehen der Text der Datei, der getippte
 * Verweis und die Entscheidung, ob jetzt getippt, gewartet oder erst
 * fortgesetzt wird; ohne Dateisystem, Zeit als Parameter.
 *
 * In der Datei stehen nie Session-, Lauf- oder Konto-IDs, kein Profil und kein
 * Zustellstand (S5, N14); die stehen im Zustelljournal in den App-Daten.
 */
import type { SessionId } from '../brands'
import type { SessionLocation, SessionStatus } from '../session'
import type { HandoffView } from './handoff-result'
import type { Note } from './note'
import type { PrototypeSource } from './source'
import type { CheckEvidence } from './check-tab'
import type { StudioRefusal } from './studio-refusal'

/** So viele Rückmeldungen nimmt ein Auftrag höchstens (Spike 07 §1). */
export const MAX_HANDOFF_ITEMS = 10
/** So lang ist die Anweisung höchstens. */
export const MAX_INSTRUCTION = 2000

/** Der Ordner der Aufträge, relativ zum Arbeitsordner, mit `/`. */
export const HANDOFFS_PATH = '.minimap/studio/handoffs'

/**
 * Der Zustellstand im Journal (S5): „Wartet“, „Gesendet“, „Zurückgehalten“,
 * verworfen. Ein „Wartet“ aus einem früheren Lauf der App gilt als
 * „Zurückgehalten“ und geht nie von selbst hinaus (N5).
 */
export const HANDOFF_STATES = ['waiting', 'sent', 'held', 'discarded'] as const
export type HandoffState = (typeof HANDOFF_STATES)[number]

/**
 * Wie der Lauf nach dem Zustellen ausging (N11, design-studio/18), nur im
 * Journal: `running` gesehen, `done` danach wieder *frei*, `interrupted`
 * danach *frei* mit der Marke des Abbruchs am Ende des Transkripts (Esc),
 * `unknown` ohne erkennbares Ende (Session beendet).
 */
export const RUN_OUTCOMES = ['running', 'done', 'interrupted', 'unknown'] as const
export type RunOutcome = (typeof RUN_OUTCOMES)[number]

/** Ein Eintrag des Zustelljournals, je Auftrag; nur lokal (S5). */
export interface HandoffRecord {
  id: string
  prototype: string
  /** Die empfangende Session. */
  session: SessionId
  /** Der Lauf, sobald ihn ein Anbieter nennt (Agenten-Chat, Ticket 23); im Terminal keiner. */
  run?: string | undefined
  /** Die Rückmeldungen des Auftrags; daraus leitet sich „Zugewiesen“ ab. */
  notes: string[]
  state: HandoffState
  /** Der Pfad, den der Verweis nennt, relativ zum Arbeitsordner der Session. */
  path: string
  /** `session`: Die Datei liegt im Worktree der Session; `window`: im Ordner des Fensters. */
  where: 'session' | 'window'
  /** ISO-Zeitpunkt der letzten Änderung. */
  updatedAt: string
  /** Der Ausgang des Laufs nach dem Senden; fehlt, solange keiner zu sehen war. */
  outcome?: RunOutcome | undefined
  /** Die Rückmeldungen, die nach dem Ergebnis schon auf „Zur Prüfung“ standen oder gesetzt wurden; nie zweimal. */
  reviewed?: string[] | undefined
  /**
   * Wie das Ergebnis zurückkommt (design-studio/24, N4, N15): über `report_result` oder über
   * `## Ergebnis` in der Datei; beim Dateiweg mit dem Grund. Fehlt bei Aufträgen von vorher.
   */
  via?: ResultWay | undefined
  /** Abweisungen des Studio-Werkzeugs für diesen Auftrag, die jüngste zuletzt (design-studio/24). */
  refusals?: { reason: StudioRefusal; at: string }[] | undefined
  /** App-geprüfte Belege aus dem Prüftab während des Laufs, der jüngste zuletzt (design-studio/20, N4). */
  checks?: CheckEvidence[] | undefined
  /** Ein „Übernehmen“-Auftrag (design-systems/09, D17, D27); dann ohne Rückmeldungen. */
  apply?: HandoffApply | undefined
}

/**
 * Was ein „Übernehmen“-Auftrag übernimmt (design-systems/09, D17, D30): das
 * Designsystem und der `guidance_hash`, für den er gesendet wurde. Kommt sein
 * Ergebnis zurück, setzt der Hauptprozess genau diesen Hash am Prototyp, nicht
 * den dann aktuellen: Eine spätere Änderung bleibt „Designsystem geändert“.
 * `applied`: Der Hash ist gesetzt oder es gibt nichts mehr zu setzen; nie zweimal.
 */
export interface HandoffApply {
  designSystem: string
  guidanceHash: string
  applied?: boolean | undefined
}

/** Warum ein Auftrag auf dem Dateiweg bleibt (N15): nicht aus dem Studio gestartet, oder dieser Build hat kein Werkzeug. */
export const FILE_WAY_REASONS = ['not-studio-started', 'unavailable'] as const
export type ResultWay = { kind: 'tool' } | { kind: 'file'; reason: (typeof FILE_WAY_REASONS)[number] }

export interface HandoffsSnapshot {
  /** Zählt je Fenster hoch; ein größerer Wert ist neuer. */
  revision: number
  /** Die Aufträge der Umgebung, der neueste zuerst. */
  handoffs: HandoffRecord[]
  /** Was in ihren Dateien steht, gefunden über die ID (design-studio/18, S8). */
  files?: HandoffView[] | undefined
}

export const emptyHandoffs = (revision = 0): HandoffsSnapshot => ({ revision, handoffs: [] })

/**
 * „Zugewiesen“ (S5): Rückmeldungen in einem Auftrag, der gesendet ist oder
 * wartet. Ein zurückgehaltener oder verworfener Auftrag weist nichts zu, eine
 * Rückmeldung, die nach dem Ergebnis zur Prüfung ging, auch nicht mehr (N11).
 */
export function assignedNotes(
  handoffs: readonly Pick<HandoffRecord, 'notes' | 'state' | 'reviewed'>[]
): ReadonlySet<string> {
  const assigned = new Set<string>()
  for (const { notes, state, reviewed = [] } of handoffs)
    if (state === 'sent' || state === 'waiting')
      notes.filter((id) => !reviewed.includes(id)).forEach((id) => assigned.add(id))
  return assigned
}

/** Eine Rückmeldung, wie sie eingefroren in den Auftrag kommt: mit der Nummer zum Zeitpunkt des Auftrags. */
export interface HandoffItem {
  no: string
  note: Pick<Note, 'id' | 'revision' | 'route' | 'viewport' | 'targets' | 'area' | 'comment'>
}

export interface HandoffContent {
  id: string
  prototype: { id: string; name: string; source?: PrototypeSource | null | undefined }
  /** ISO-Zeitpunkt des Anlegens. */
  createdAt: string
  instruction: string
  items: HandoffItem[]
  /**
   * Die `DESIGN.md` des verknüpften Designsystems, wie die Session sie findet
   * (`designReferencePath`): Dann steht die Verweiszeile im Text (D12), keine Kopie.
   */
  designFile?: string | undefined
  /** Ein „Übernehmen“-Auftrag (design-systems/09): Anweisung aus dem Katalog, ohne Rückmeldungen. */
  apply?: boolean | undefined
}

/** Die Texte der Datei, in der Sprache der App (`studio.handoff.file`). */
export interface HandoffWords {
  title: (name: string) => string
  prototype: (name: string, source: string) => string
  prototypeWithout: (name: string) => string
  instruction: string
  notes: string
  result: string
  /** Bittet den Agenten um sein Ergebnis je Rückmeldung unter `## Ergebnis`. */
  resultHint: string
  /** Statt `resultHint`, wenn die Session das Werkzeug `report_result` hat (design-studio/24, S8). */
  toolHint: string
  /** Die Zeilen, die der Agent je Rückmeldung unter `## Ergebnis` schreibt (`readHandoffBody`). */
  fields: { change: string; files: string; check: string; open: string }
  /** Bittet den Agenten, die Auftragsdatei mit seiner Arbeit zu committen (Spike 07 §5). */
  commit: string
  area: (width: number, height: number) => string
  target: (role: string, name: string) => string
  more: (count: number) => string
  viewport: (width: number, height: number) => string
  /** Der Verweis, den die App ins Terminal tippt (Q10). */
  prompt: (path: string) => string
  /** Die Verweiszeile auf die `DESIGN.md` eines verknüpften Prototyps (design-systems/09, D12). */
  designSystem: (path: string) => string
  /** Neben der Verweiszeile eines gewöhnlichen Auftrags (D16): nur die `--ds-*`-Variablen. */
  designRule: string
  /** Die Anweisung eines „Übernehmen“-Auftrags (D21): Datei und Regeln, keine Kopie der `DESIGN.md`. */
  applyInstruction: (path: string) => string
  /** Statt `resultHint` an einem „Übernehmen“-Auftrag: Er hat keine Rückmeldungen. */
  applyHint: string
}

/** Eine Zeile ohne Zeilenumbrüche: Was in einer Überschrift steht, bleibt dort. */
const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

function sourceText(source: PrototypeSource | null | undefined): string | undefined {
  if (!source) return undefined
  return source.kind === 'file' ? `\`${source.path}\`` : `${source.origin}${source.route}`
}

function targetText({ targets, area }: HandoffItem['note'], words: HandoffWords): string | undefined {
  if (area) return words.area(Math.round(area.width), Math.round(area.height))
  const [first, ...rest] = targets ?? []
  if (!first) return undefined
  const named = words.target(oneLine(first.role), oneLine(first.name))
  return rest.length ? `${named} ${words.more(rest.length)}` : named
}

function itemText({ no, note }: HandoffItem, words: HandoffWords): string {
  const target = targetText(note, words)
  const viewport = words.viewport(note.viewport.width, note.viewport.height)
  const head = [no, `${note.id}@${note.revision}`, target, oneLine(note.route), viewport].filter(Boolean)
  return `### ${head.join(' · ')}\n\n${note.comment.trim()}\n`
}

/**
 * Der Text der Auftragsdatei: Frontmatter nur `schema_version`, `id`,
 * `prototype`, `created_at`, `items` (je `note` und `revision`); im Text die
 * Anweisung mit der Bitte zu committen, je Rückmeldung eine eingefrorene
 * Kopie und `## Ergebnis` für den Agenten. Aufbau wie das Beispiel unter
 * `fixtures/design-studio/studio/handoffs/`. Ein verknüpfter Prototyp bekommt
 * die Verweiszeile auf seine `DESIGN.md` (D12); ein „Übernehmen“-Auftrag
 * (design-systems/09) hat `items: []` und die Anweisung aus dem Katalog.
 */
export function handoffText(content: HandoffContent, words: HandoffWords): string {
  const { id, prototype, createdAt, items, designFile, apply } = content
  const front = [
    '---',
    'schema_version: 1',
    `id: ${id}`,
    `prototype: ${prototype.id}`,
    `created_at: ${createdAt}`,
    ...(items.length
      ? ['items:', ...items.flatMap(({ note }) => [`  - note: ${note.id}`, `    revision: ${note.revision}`])]
      : ['items: []']),
    '---'
  ]
  const name = oneLine(prototype.name)
  const source = sourceText(prototype.source)
  const instruction = apply && designFile ? words.applyInstruction(designFile) : content.instruction.trim()
  const notes = items.length ? [`## ${words.notes}`, '', items.map((item) => itemText(item, words)).join('\n')] : []
  return [
    front.join('\n'),
    '',
    `# ${words.title(name)}`,
    '',
    source ? words.prototype(name, source) : words.prototypeWithout(name),
    '',
    // D16: Ein „Übernehmen“ nennt die Regel in seiner Anweisung, ein gewöhnlicher Auftrag neben dem Verweis.
    ...(designFile ? [words.designSystem(designFile), ...(apply ? [] : [words.designRule]), ''] : []),
    `## ${words.instruction}`,
    '',
    instruction,
    '',
    words.commit,
    '',
    ...notes,
    `## ${words.result}`,
    '',
    apply ? words.applyHint : words.resultHint,
    ''
  ].join('\n')
}

/**
 * Wie die Session die `DESIGN.md` findet (D12, D33): `designFile` relativ zum
 * Ordner des Fensters, mit `/`. Arbeitet die Session dort, relativ zu ihrem
 * Arbeitsordner (`cwdEntry` wie bei `handoffPath`). Arbeitet sie in einem
 * Worktree, führt `windowFromCwd` (der Ordner des Fensters relativ zu ihrem
 * Arbeitsordner, mit `/`) dorthin: Sie liest die Leitlinien aus dem Ordner
 * des Fensters, nicht den Stand ihres Worktrees. Nie ein absoluter Pfad (S5).
 */
export function designReferencePath(designFile: string, cwdEntry: string, windowFromCwd?: string): string {
  const up =
    windowFromCwd === undefined
      ? cwdEntry
          .split('/')
          .filter(Boolean)
          .map(() => '..')
      : windowFromCwd.split('/').filter((part) => part && part !== '.')
  return [...up, designFile].join('/')
}

/** Die Anweisung, wie sie gespeichert wird: ohne Leerraum an den Enden, 1–2.000 Zeichen; sonst `undefined`. */
export function instructionOf(text: string): string | undefined {
  const instruction = text.trim()
  return instruction.length >= 1 && instruction.length <= MAX_INSTRUCTION ? instruction : undefined
}

/**
 * Der Pfad der Auftragsdatei, wie der Verweis ihn nennt: relativ zum
 * Arbeitsordner der Session (`cwdEntry`: ihr Ordner relativ zur Wurzel, in der
 * die Datei liegt, mit `/`; `''` für die Wurzel selbst). Startete die Session
 * in einem Unterordner, führt der Pfad mit `..` hinauf.
 */
export function handoffPath(id: string, cwdEntry: string): string {
  const up = cwdEntry
    ? cwdEntry
        .split('/')
        .filter(Boolean)
        .map(() => '..')
    : []
  return [...up, HANDOFFS_PATH, `${id}.md`].join('/')
}

/** Was die Session gerade sagt: Status und Ort aus der Liste, ob die App an ihr hängt und ob sie geändert wird. */
interface DeliveryFacts {
  listed?: { status?: SessionStatus | undefined; location?: SessionLocation | undefined } | undefined
  /** Ein `claude attach` der App hängt an ihr; nur dort tippt die App. */
  attached: boolean
  /** Die App setzt sie gerade fort, beendet oder benennt sie um. */
  changing: boolean
}

/**
 * Was mit einem Auftrag jetzt geschieht (Q10, N5): `type` bei *frei* in einem
 * Terminal der App; `wait` bei *läuft* und *braucht dich* oder während die App
 * die Session ändert; `resume`, wenn sie beendet ist oder nicht in der App
 * hängt („Fortsetzen und senden“ nach `nextAccess`). Ob die Eingabe wirklich
 * leer ist, sieht erst der Bildschirm.
 */
export function deliveryStep({ listed, attached, changing }: DeliveryFacts): 'type' | 'wait' | 'resume' {
  if (!listed || listed.status === 'ended') return 'resume'
  if (!attached) return 'resume'
  if (changing) return 'wait'
  return listed.status === 'free' ? 'type' : 'wait'
}
