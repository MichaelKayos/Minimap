/**
 * Der Export einer Architekturansicht (agent-driven-interactions/52, specs/gestaltung-c4.md: „JSON transportiert das
 * Modell, SVG eine Sicht und der lokale HTML-Bericht die aktive Sicht mit Hinweisen. Für die spätere
 * Produktintegration gilt der Exportvertrag von Ticket 24“). Rein: aus der gemerkten Fassung, nie aus der Oberfläche.
 *
 * - Modell-JSON ist das Modell selbst (`c4ModelJson`), so wie der C4-Editor es einfügen kann.
 * - SVG zeigt eine Sicht, angeordnet und gezeichnet wie die Bilder ohne App (`src/shared/diagrams/`). Ohne Skript, ohne
 *   Verweis, ohne fremde Schrift; jeder Text des Agenten ist maskiert.
 * - Der Bericht ist ein Abschnitt der HTML-Datei aus Ticket 24: dieselbe Sicht als eingebettetes SVG, die Belege nach
 *   Zustand und die Hinweise, jeweils mit Namen und ID. Eine Exportdatei hat keine freigegebene Kopie, darum ist dort jeder Beleg
 *   ungeprüft: Sie behauptet nichts, was sie nicht selbst zeigen kann.
 */
import * as v from 'valibot'
import { c4Evidence, EVIDENCE_STATES, evidenceGroups, type EvidenceState } from '../c4/evidence'
import { c4Findings, type C4FindingKind } from '../c4/findings'
import { c4ModelJson, readC4Model } from '../c4/read'
import { resolveC4View, type C4ResolvedView } from '../c4/resolve'
import type { C4Model } from '../c4/model'
import type { DiagramWords } from '../../diagrams/diagram-type'
import { drawPicture } from '../../diagrams/picture'
import { openC4Model } from '../../diagrams/types/c4'

/** Die Wörter des Architekturexports aus dem Katalog. */
export interface ArchitectureExportWords extends DiagramWords {
  view: string
  evidenceHeading: string
  findingsHeading: string
  evidence: Readonly<Record<EvidenceState, string>>
  kinds: Readonly<Record<C4FindingKind, string>>
}

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}
const escapeXml = (text: string): string => text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char)

/** Das Modell einer gemerkten Fassung `architecture`; jede andere oder unlesbare ist keines. */
export function architectureModelOf(content: Readonly<Record<string, unknown>>): C4Model | undefined {
  if (content['type'] !== 'architecture') return undefined
  const { type: _type, ...model } = content
  const read = readC4Model(model)
  return 'reason' in read ? undefined : read.model
}

/** Die Sicht des Exports: die genannte, sonst die Ausgangssicht wie im Baustein (Kontext, sonst die erste). */
export function exportViewOf(model: C4Model, viewId?: string): C4ResolvedView | undefined {
  const id = viewId ?? (model.views.find((view) => view.kind === 'context') ?? model.views[0])?.id
  return id === undefined ? undefined : resolveC4View(model, id)
}

/** Das Modell als JSON-Datei. */
export const modelExportJson = (model: C4Model): string => `${c4ModelJson(model)}\n`

/**
 * Eine Sicht als eigenständiges SVG mit Legende, vom selben Zeichner wie die Bilder ohne App; hell, für jedes Papier.
 * `undefined`: Das Modell lässt sich nicht zeichnen.
 */
export async function c4Svg(
  model: C4Model,
  { view }: C4ResolvedView,
  words: ArchitectureExportWords,
  bare = false
): Promise<string | undefined> {
  const diagram = openC4Model(model)
  if (!diagram) return undefined
  const target = { diagram, view, focus: [] }
  const picture = await drawPicture(target, { words, theme: 'light', revision: model.revision, bare })
  return 'reason' in picture ? undefined : picture.svg
}

const list = (items: readonly string[]) =>
  items.length === 0 ? '<span class="empty">–</span>' : `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`

/** Was ein Hinweis meint: eine Sicht, eine Beziehung oder sonst ein Element. */
const TARGET_OF: Partial<Record<C4FindingKind, 'views' | 'relations'>> = {
  large_view: 'views',
  hidden_relation: 'relations',
  vague_action: 'relations',
  relation_cycle: 'relations'
}

/**
 * Die Namen je Art und ID: Ohne App kennt der Leser die IDs nicht (52/3). Getrennt, denn eine Sicht und ein Element
 * dürfen dieselbe ID tragen.
 */
function namesOf(model: C4Model) {
  return {
    views: new Map(model.views.map((view) => [view.id, view.title])),
    relations: new Map(model.relations.map((relation) => [relation.id, relation.label])),
    elements: new Map(model.elements.map((element) => [element.id, element.label]))
  }
}

/** Der Abschnitt des Offline-Berichts: Sicht als SVG, Belege nach Zustand, Hinweise mit Namen und IDs. */
export async function architectureReportHtml(
  model: C4Model,
  shown: C4ResolvedView,
  words: ArchitectureExportWords
): Promise<string | undefined> {
  const svg = await c4Svg(model, shown, words, true)
  if (svg === undefined) return undefined
  const evidence = c4Evidence(model, undefined)
  const groups = evidenceGroups(evidence)
  const names = namesOf(model)
  /** Der Name vorn, die ID daneben; ohne Namen nur die ID. */
  const named = (id: string, code = id, kind: 'views' | 'relations' | 'elements' = 'elements') => {
    const name = names[kind].get(id)
    return `${name === undefined ? '' : `${escapeXml(name)} `}<code>${escapeXml(code)}</code>`
  }
  const evidenceRows = EVIDENCE_STATES.filter((state) => groups[state].length > 0).map(
    (state) =>
      `<strong>${escapeXml(words.evidence[state])}</strong> · ${groups[state].map((id) => named(id)).join(', ')}`
  )
  const findings = c4Findings(model, evidence).map(
    (finding) =>
      `${escapeXml(words.kinds[finding.kind])} · ${named(finding.target, finding.id, TARGET_OF[finding.kind])}`
  )
  return [
    `<section><h2>${escapeXml(words.view)}</h2>`,
    `<p class="meta">${escapeXml(words.revision(model.revision))}</p>`,
    `<figure>${svg}</figure></section>`,
    `<section><h2>${escapeXml(words.evidenceHeading)}</h2>${list(evidenceRows)}</section>`,
    `<section><h2>${escapeXml(words.findingsHeading)}</h2>${list(findings)}</section>`
  ].join('')
}

/** Eine Sicht-ID aus der Anfrage: kurz und ohne Steuerzeichen; geprüft wird sie gegen das Modell. */
export const exportViewIdSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
