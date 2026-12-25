/**
 * Die Belege eines C4-Modells gegen eine freigegebene lokale Kopie (agent-driven-interactions/52, specs/gestaltung-c4.md
 * „Vom Befund zum Auftrag“: „Die Codebelege führen zu genau dieser Revision. Quellenlose Angaben bleiben
 * Modellannahmen.“). Rein: Die Kopie kommt als Daten herein, mit ihrer Revision, dem freigegebenen Umfang, der
 * Zeilenzahl je Datei und optional den seit einer Revision geänderten Pfaden. Diese Datei liest nie selbst eine Datei.
 *
 * Je Element genau ein Zustand, in dieser Reihenfolge geprüft:
 * - `assumption`: Das Element nennt keine Quelle; es bleibt eine Modellannahme.
 * - `unchecked`: Die Quelle liegt außerhalb des freigegebenen Umfangs, oder es gibt keine Kopie. Nichts ist geprüft.
 * - `missing`: Im Umfang, aber die Datei fehlt in der Kopie oder hat die Zeile nicht.
 * - `stale`: Datei und Zeile stehen da, aber die Kopie hat eine andere Revision als das Modell und die Datei ist seither
 *   geändert, oder es ist unbekannt, was sich seither geändert hat.
 * - `evidenced`: Datei und Zeile stehen in der Kopie am Stand des Modells (oder unverändert seit ihm).
 *
 * Belegt heißt nur: Die Stelle gibt es an diesem Stand. Was dort im Laufzeitbetrieb geschieht, belegt das nicht.
 */
import * as v from 'valibot'
import { localIdSchema } from '../ids'
import { invalidInput, type Refusal } from '../reasons'
import type { C4Model } from './model'
import { isProjectPath, sourceOf } from './source'

export const EVIDENCE_STATES = ['evidenced', 'assumption', 'unchecked', 'missing', 'stale'] as const
export type EvidenceState = (typeof EVIDENCE_STATES)[number]

/** Ein Pfad im Projekt; ein Ordner endet mit `/`. */
const pathSchema = v.pipe(v.string(), v.maxLength(500), v.check(isProjectPath))

const MAX_FILES = 500

const evidenceCopySchema = v.strictObject({
  /** Die Revision der Kopie. */
  revision: localIdSchema,
  /** Was der Nutzer freigegeben hat: Dateien und Ordner (mit `/` am Ende). */
  scope: v.pipe(v.array(pathSchema), v.maxLength(50)),
  /** Die Dateien der Kopie mit ihrer Zeilenzahl. */
  files: v.pipe(
    v.array(v.strictObject({ path: pathSchema, lines: v.pipe(v.number(), v.integer(), v.minValue(0)) })),
    v.maxLength(MAX_FILES)
  ),
  /** Die Pfade, die sich seit `since` geändert haben; ohne ist unbekannt, was sich geändert hat. */
  changed: v.optional(
    v.strictObject({ since: localIdSchema, paths: v.pipe(v.array(pathSchema), v.maxLength(MAX_FILES)) })
  )
})
export type EvidenceCopy = v.InferOutput<typeof evidenceCopySchema>

/** Eine Kopie aus fremden Daten. */
export function readEvidenceCopy(value: unknown): { copy: EvidenceCopy } | Refusal<'invalid_input'> {
  const read = v.safeParse(evidenceCopySchema, value)
  return read.success ? { copy: read.output } : invalidInput(read.issues)
}

/** Der Zustand eines Elements; mit Quelle auch ihr Pfad und ihre Zeile. */
interface ElementEvidence {
  id: string
  state: EvidenceState
  path?: string
  line?: number
}

export interface C4Evidence {
  modelRevision: string
  /** Die Revision der Kopie; fehlt, wenn keine freigegeben ist. */
  copyRevision?: string
  elements: ElementEvidence[]
}

const granted = (scope: readonly string[], path: string): boolean =>
  scope.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry))

/** Ob die Datei seit dem Stand des Modells unverändert ist; bei gleicher Revision immer. */
function unchangedSince(copy: EvidenceCopy, revision: string, path: string): boolean {
  if (copy.revision === revision) return true
  return copy.changed?.since === revision && !copy.changed.paths.includes(path)
}

/**
 * Der Zustand eines gelesenen Belegs: `lines` ist die Zeilenzahl seiner Datei (ohne Datei `undefined`), `unchanged`, ob
 * die Datei noch dem Stand des Modells entspricht. Dieselbe Regel gilt für die App und das Kommando `check`.
 */
export function readSourceState(
  lines: number | undefined,
  line: number,
  unchanged: boolean
): 'missing' | 'evidenced' | 'stale' {
  if (lines === undefined || line > lines) return 'missing'
  return unchanged ? 'evidenced' : 'stale'
}

function stateOf(copy: EvidenceCopy | undefined, revision: string, path: string, line: number): EvidenceState {
  if (!copy || !granted(copy.scope, path)) return 'unchecked'
  const file = copy.files.find((each) => each.path === path)
  return readSourceState(file?.lines, line, unchangedSince(copy, revision, path))
}

/** Die Belege des Modells gegen die Kopie; ohne Kopie ist jede Quelle ungeprüft. */
export function c4Evidence(model: C4Model, copy: EvidenceCopy | undefined): C4Evidence {
  const elements = model.elements.map((element): ElementEvidence => {
    // Das Modell hat die Form des Belegs schon geprüft (`invalid_source`).
    const source = element.source === undefined ? undefined : sourceOf(element.source)
    if (!source) return { id: element.id, state: 'assumption' }
    const { path, line } = source
    return { id: element.id, state: stateOf(copy, model.revision, path, line), path, line }
  })
  return { modelRevision: model.revision, ...(copy && { copyRevision: copy.revision }), elements }
}

/** Die Element-IDs je Zustand, in Modellreihenfolge. */
export function evidenceGroups(evidence: C4Evidence): Record<EvidenceState, string[]> {
  const groups: Record<EvidenceState, string[]> = {
    evidenced: [],
    assumption: [],
    unchecked: [],
    missing: [],
    stale: []
  }
  for (const element of evidence.elements) groups[element.state].push(element.id)
  return groups
}
