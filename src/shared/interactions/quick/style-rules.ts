/**
 * Prüfung und Designregeln der Stilauswahl (agent-driven-interactions/48, E9, gestaltung-c4.md): Farben der drei
 * Farbwelten, Kontrast mit genanntem Messumfang, Abweichungen eines Entwurfs von seiner Grundrichtung mit den
 * betroffenen Flächen der Beispieldaten und die Zeilen des DESIGN.md-Entwurfs. Rein, ohne Dateisystem; geschrieben
 * wird nur nach Vorschau und Bestätigung (`main/interaction-frame/style-rules.ts`).
 *
 * Der Entwurf nennt nur benannte Werte als Katalogwörter, die eigenen Farbwerte der App und fremden Text (Thema,
 * Richtung, Kommentar) als eine Zeile (`plainLine`). Er nennt keine Schriftdateien, keine Schriftnamen, keine
 * Adressen und keine Freigaben der Frage: Er überträgt keine fremden Rechte.
 */
import type { DiffView } from '../../git/diff-lines'
import { plainLine } from '../document-section'
import { frameQuestionOf } from '../frame-question'
import type { Interaction } from '../interaction'
import {
  STYLE_PROPERTIES,
  STYLE_TARGETS,
  stylePayloadOf,
  type StyleAnswer,
  type StyleFrame,
  type StyleLook,
  type StyleProperty,
  type StyleTarget
} from './style'

/** Die Farben je Farbwelt, wie `--style-<palette>-*` in `tokens.css` (ein Test hält beide gleich). */
export const STYLE_COLORS = {
  ink: { ground: '#202435', text: '#f3f5ff', accent: '#bbb5ff' },
  paper: { ground: '#f6f0df', text: '#30271c', accent: '#93341b' },
  mint: { ground: '#d4f5e1', text: '#072e2c', accent: '#116655' }
} as const satisfies Record<StyleLook['palette'], { ground: string; text: string; accent: string }>

/** Welche Flächen der Beispieldaten eine Eigenschaft verändert, in der Reihenfolge von `STYLE_TARGETS`. */
const STYLE_AREAS = {
  layout: ['page', 'chart'],
  palette: ['page', 'heading', 'chart', 'figures'],
  typeface: ['heading', 'figures'],
  density: ['page', 'chart']
} as const satisfies Record<StyleProperty, readonly StyleTarget[]>

/** Die Grenze für normalen Text (WCAG 2.2, 1.4.3). */
export const CONTRAST_MIN = 4.5

/** Die gemessenen Farbpaare: Text und Akzent je auf dem Grund der Farbwelt. */
export const CONTRAST_PAIRS = ['text', 'accent'] as const
type ContrastPair = (typeof CONTRAST_PAIRS)[number]

/** Ein gemessenes Paar: Verhältnis auf zwei Stellen und ob es die Grenze erreicht. */
export interface PairContrast {
  pair: ContrastPair
  ratio: number
  passes: boolean
}

/** Die relative Leuchtdichte einer Farbe `#rrggbb` (sRGB, WCAG 2.2). */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
  const linear = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0)
}

/** Das Kontrastverhältnis zweier Farben `#rrggbb`, auf zwei Stellen gerundet. */
export function contrastRatio(one: string, two: string): number {
  const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a)
  return Math.round((((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)) * 100) / 100
}

/** Der Kontrast einer Farbwelt: genau die Paare aus `CONTRAST_PAIRS`, sonst nichts. */
export function paletteContrast(palette: StyleLook['palette']): PairContrast[] {
  const colors = STYLE_COLORS[palette]
  return CONTRAST_PAIRS.map((pair) => {
    const ratio = contrastRatio(colors[pair], colors.ground)
    return { pair, ratio, passes: ratio >= CONTRAST_MIN }
  })
}

/** Eine Abweichung von der Grundrichtung: Eigenschaft, Wert vorher und nachher, betroffene Flächen. */
interface StyleChange {
  property: StyleProperty
  from: string
  to: string
  areas: readonly StyleTarget[]
}

/** Die Abweichungen eines Entwurfs von seiner Basis, in der Reihenfolge der Bedienung. */
export function styleChanges(base: StyleLook, look: StyleLook): StyleChange[] {
  return STYLE_PROPERTIES.filter((property) => base[property] !== look[property]).map((property) => ({
    property,
    from: base[property],
    to: look[property],
    areas: STYLE_AREAS[property]
  }))
}

/** Alle Flächen, die die Abweichungen zusammen betreffen, ohne Wiederholung. */
export const affectedAreas = (changes: readonly StyleChange[]): StyleTarget[] =>
  STYLE_TARGETS.filter((target) => changes.some((change) => change.areas.includes(target)))

/** Die Wörter des Entwurfs aus dem Katalog; die App schreibt sie, nie der Agent. */
export interface StyleRuleWords {
  heading(subject: string): string
  direction: string
  properties: Record<StyleProperty, string>
  values: { [P in StyleProperty]: Record<StyleLook[P], string> }
  targets: Record<StyleTarget, string>
  locked(value: string): string
  colors: string
  color: Record<'ground' | 'text' | 'accent', string>
  changes(label: string): string
  change(name: string, from: string, to: string, areas: string): string
  unchanged: string
  comment(target: string): string
}

/** Die Basis eines Entwurfs: die gewählte Richtung des Inhalts. */
const baseOf = (frame: StyleFrame, answer: StyleAnswer) =>
  frame.directions.find((direction) => direction.id === answer.directionId)

/** Ein Wert einer Eigenschaft als Katalogwort. */
const valueWord = (words: StyleRuleWords, property: StyleProperty, value: string): string =>
  (words.values[property] as Record<string, string>)[value] ?? value

/** Die Zeilen der Abweichungen von der Basis als Liste. */
function changeLines(words: StyleRuleWords, base: StyleLook, look: StyleLook): string[] {
  const changes = styleChanges(base, look)
  if (changes.length === 0) return [`- ${words.unchanged}`]
  return changes.map((change) => {
    const areas = change.areas.map((area) => words.targets[area]).join(', ')
    const from = valueWord(words, change.property, change.from)
    const to = valueWord(words, change.property, change.to)
    return `- ${words.change(words.properties[change.property], from, to, areas)}`
  })
}

/**
 * Die Zeilen des DESIGN.md-Entwurfs zu einer Auswahl: Thema als Überschrift, Richtung, die vier Eigenschaften mit
 * Fixierung, die Farben der Farbwelt, die Abweichungen von der Grundrichtung und der Kommentar mit Bezug.
 */
export function styleRuleLines(frame: StyleFrame, answer: StyleAnswer, words: StyleRuleWords): string[] {
  const base = baseOf(frame, answer)
  const label = plainLine(base?.label ?? answer.directionId)
  const colors = STYLE_COLORS[answer.palette]
  const lines = [
    `## ${words.heading(plainLine(frame.subject))}`,
    '',
    `- ${words.direction}: ${label}`,
    ...STYLE_PROPERTIES.map((property) => {
      const value = valueWord(words, property, answer[property])
      return `- ${words.properties[property]}: ${answer.locked.includes(property) ? words.locked(value) : value}`
    }),
    `- ${words.colors}: ${(['ground', 'text', 'accent'] as const).map((key) => `${words.color[key]} ${colors[key]}`).join(' · ')}`,
    '',
    `### ${words.changes(label)}`,
    '',
    ...(base ? changeLines(words, base, answer) : [`- ${words.unchanged}`])
  ]
  const comment = answer.comment && plainLine(answer.comment)
  return comment ? [...lines, '', `${words.comment(words.targets[answer.target])}: ${comment}`] : lines
}

/** Die Datei der Designregeln, im Projekt relativ zum Arbeitsordner, im Studio im neuen Ordner des Prototyps. */
export const DESIGN_FILE = 'DESIGN.md'

/** Die Ziele der Übergabe: ins Projekt über die geprüfte Übernahme (Ticket 38), ins Studio als neuer Prototyp. */
export const STYLE_RULE_TARGETS = ['project', 'studio'] as const
export type StyleRuleTarget = (typeof STYLE_RULE_TARGETS)[number]

/** Die Vorschau der Übergabe ins Studio: Ort der neuen Ablage und der Diff zur neuen Datei. */
export interface StudioRulesPreview {
  path: string
  diff: DiffView
}

/**
 * Inhalt und gesendete Antwort einer Stilauswahl in der gezeigten Fassung `version`; `undefined`, wenn die Frage
 * keine Stilauswahl ist, `null`, wenn diese Fassung nicht beantwortet ist. Nie ein Entwurf im Rahmen.
 */
export function sentStyleOf(
  interaction: Interaction,
  version: number
): { frame: StyleFrame; answer: StyleAnswer } | null | undefined {
  const frame = frameQuestionOf(interaction)?.style
  if (!frame) return undefined
  if (interaction.version !== version) return null
  const sent = interaction.events.findLast((event) => event.version === version && event.kind === 'answer')
  const answer = sent && stylePayloadOf(frame, sent.payload)
  return answer ? { frame, answer } : null
}
