/**
 * Der Export einer Architekturansicht (agent-driven-interactions/52, specs/gestaltung-c4.md: „JSON transportiert das
 * Modell, SVG eine Sicht und der lokale HTML-Bericht die aktive Sicht mit Hinweisen. Für die spätere
 * Produktintegration gilt der Exportvertrag von Ticket 24“). Rein: aus der gemerkten Fassung, nie aus der Oberfläche.
 *
 * - Modell-JSON ist das Modell selbst (`c4ModelJson`), so wie der C4-Editor es einfügen kann.
 * - SVG zeigt eine Sicht mit demselben Layout wie der Baustein (`layout.ts`): Kästen, Grenzen, Pfeile, Aktionen. Ohne
 *   Skript, ohne Verweis, ohne fremde Schrift; jeder Text des Agenten ist maskiert.
 * - Der Bericht ist ein Abschnitt der HTML-Datei aus Ticket 24: dieselbe Sicht als eingebettetes SVG, die Belege nach
 *   Zustand und die Hinweise, jeweils mit Namen und ID. Eine Exportdatei hat keine freigegebene Kopie, darum ist dort jeder Beleg
 *   ungeprüft: Sie behauptet nichts, was sie nicht selbst zeigen kann.
 */
import * as v from 'valibot'
import { c4Evidence, EVIDENCE_STATES, evidenceGroups, type EvidenceState } from '../c4/evidence'
import { c4Findings, type C4FindingKind } from '../c4/findings'
import { layoutC4View } from '../c4/layout'
import { c4ModelJson, readC4Model } from '../c4/read'
import { resolveC4View, type C4ResolvedView } from '../c4/resolve'
import type { C4ElementKind, C4Model, C4ViewKind } from '../c4/model'

/** Die Wörter des Architekturexports aus dem Katalog. */
export interface ArchitectureExportWords {
  elementKind: Readonly<Record<C4ElementKind, string>>
  viewKind: Readonly<Record<C4ViewKind, string>>
  assumption: string
  stepped(step: number, text: string): string
  view: string
  evidenceHeading: string
  findingsHeading: string
  evidence: Readonly<Record<EvidenceState, string>>
  kinds: Readonly<Record<C4FindingKind, string>>
  revision(revision: string): string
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

/** Kürzt einen Text für einen festen Kasten; der ganze Text steht im Titel des Kastens. */
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

const STYLE =
  'text{font:12px system-ui,sans-serif;fill:#1d1d1f}.muted{fill:#555}.box{fill:#fff;stroke:#1d1d1f}' +
  '.group{fill:none;stroke:#888;stroke-dasharray:6 4}.line{fill:none;stroke:#555}.label{fill:#f4f4f5}'

/** Eine Sicht als eigenständiges SVG. */
export function c4Svg(model: C4Model, shown: C4ResolvedView, words: ArchitectureExportWords): string {
  const layout = layoutC4View(model, shown)
  const elements = new Map(model.elements.map((element) => [element.id, element]))
  const text = (x: number, y: number, body: string, kind = '') =>
    `<text x="${x}" y="${y}"${kind && ` class="${kind}"`}>${escapeXml(body)}</text>`
  const groups = layout.groups.flatMap((group) => {
    const element = elements.get(group.id)
    if (!element) return []
    return [
      `<rect class="group" x="${group.x}" y="${group.y}" width="${group.width}" height="${group.height}"/>`,
      text(group.head.x + 8, group.head.y + 16, clip(element.label, 40)),
      text(group.head.x + 8, group.head.y + 32, words.elementKind[element.kind], 'muted')
    ]
  })
  const boxes = layout.boxes.flatMap((box) => {
    const element = elements.get(box.id)
    if (!element) return []
    const kind = `${words.elementKind[element.kind]}${element.source === undefined ? ` · ${words.assumption}` : ''}`
    return [
      `<g><title>${escapeXml(element.label)}</title>`,
      `<rect class="box" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="6"/>`,
      text(box.x + 10, box.y + 20, clip(kind, 30), 'muted'),
      text(box.x + 10, box.y + 40, clip(element.label, 26)),
      ...(element.technology === undefined
        ? []
        : [text(box.x + 10, box.y + 58, clip(element.technology, 28), 'muted')]),
      text(box.x + 10, box.y + 80, clip(element.description, 28)),
      '</g>'
    ]
  })
  const edges = layout.edges.flatMap((edge) => {
    const link = shown.links[edge.index]
    if (!link) return []
    const action = link.step === undefined ? link.relation.label : words.stepped(link.step, link.relation.label)
    const points = edge.points.map(([x, y]) => `${x},${y}`).join(' ')
    const { label } = edge
    return [
      `<polyline class="line" points="${points}" marker-end="url(#arrow)"/>`,
      `<rect class="label" x="${label.x}" y="${label.y}" width="${label.width}" height="${label.height}"/>`,
      text(label.x + 4, label.y + 18, clip(action, 22)),
      text(label.x + 4, label.y + 36, `[${clip(link.relation.protocol, 20)}]`, 'muted')
    ]
  })
  const title = `${words.viewKind[shown.view.kind]} · ${shown.view.title}`
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" role="img">`,
    `<title>${escapeXml(title)}</title><style>${STYLE}</style>`,
    '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">',
    '<path d="M0,0 L10,5 L0,10 z" fill="#555"/></marker></defs>',
    ...groups,
    ...edges,
    ...boxes,
    '</svg>'
  ].join('')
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
export function architectureReportHtml(model: C4Model, shown: C4ResolvedView, words: ArchitectureExportWords): string {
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
    `<figure>${c4Svg(model, shown, words)}</figure></section>`,
    `<section><h2>${escapeXml(words.evidenceHeading)}</h2>${list(evidenceRows)}</section>`,
    `<section><h2>${escapeXml(words.findingsHeading)}</h2>${list(findings)}</section>`
  ].join('')
}

/** Eine Sicht-ID aus der Anfrage: kurz und ohne Steuerzeichen; geprüft wird sie gegen das Modell. */
export const exportViewIdSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
