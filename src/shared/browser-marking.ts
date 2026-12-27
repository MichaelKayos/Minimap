/**
 * Markieren im Studio (design-studio/13 und 14): was ein Element- oder
 * Bereichsziel festhält und die Regeln dafür, ohne Electron und ohne Oberfläche.
 * Die Felder des Ankers folgen Spike 05 („Algorithmus“, „Folgen für Ticket 19“);
 * Rolle und Name kommen aus dem Accessibility-Baum, nie ein Eingabewert.
 */
import * as v from 'valibot'
import type { ViewportSize } from './browser'

/** Höchstens so viele Elementziele je Rückmeldung (Q20). */
export const MAX_TARGETS = 8
/** Höchstens so viele Werte von `data-testid` in der Schlüsselliste der Seite (S11). */
export const MAX_PAGE_KEYS = 200
/** Länge eines Namens im Anker (Spike 03, Spike 05). */
export const MAX_TARGET_NAME = 120
/** So viele benannte Kandidaten zeigt die Elementliste höchstens. */
export const MAX_CANDIDATES = 200
/** Ein Bereich ist mindestens so groß, in CSS-Pixeln der Seite (Konzept, Clickdummy C04). */
const MIN_AREA = 8
/**
 * Größte Kante eines Bereichs in CSS-Pixeln: mehr zeigt keine View (größte
 * Textur von Chromium); der Viewport selbst ist kleiner.
 */
const MAX_AREA = 16_384

/** Ein Rechteck in CSS-Pixeln der Seite. */
export interface PageRect {
  x: number
  y: number
  width: number
  height: number
}

/** Ein semantischer Vorfahr: Rolle, Name und sein eigener Schlüssel (`data-testid`). */
export interface AnchorAncestor {
  role: string
  name: string
  key?: string
}

/**
 * Was ein Elementziel zum Wiederfinden festhält (Ticket 19): kanonische Route,
 * Viewport, Tag, Rolle und Name aus dem AX-Baum, Test-ID, HTML-`id`, Klassen,
 * bis zu drei semantische Vorfahren, Pfad aus drei Vorfahren-Tags, Box in
 * Dokumentkoordinaten, Layout-Stilsatz und die Schlüsselliste der Seite.
 */
export interface ElementAnchor {
  route: string
  viewport: ViewportSize
  tag: string
  role: string
  name: string
  testId?: string
  htmlId?: string
  classes: string[]
  ancestors: AnchorAncestor[]
  path: string[]
  box: PageRect
  styles: Record<string, string>
  keys: string[]
}

/**
 * Ein gewähltes Element: die Referenz gilt nur für ihre Dokumentgeneration,
 * `box` steht im Viewport (für die Markierung), der Anker in Dokumentkoordinaten.
 */
export interface MarkedElement {
  backendNodeId: number
  documentEpoch: number
  anchor: ElementAnchor
  box: PageRect
}

/** Ein benanntes Element für die Elementliste (Tastaturweg). */
export interface ElementCandidate {
  backendNodeId: number
  role: string
  name: string
}

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))
const coordinate = v.pipe(v.number(), v.minValue(-1_000_000), v.maxValue(1_000_000))
const length = v.pipe(v.number(), v.minValue(0), v.maxValue(1_000_000))
const nodeId = v.pipe(v.number(), v.integer(), v.minValue(0))
export const pageRectSchema = v.object({ x: coordinate, y: coordinate, width: length, height: length })

/**
 * Ein Bereich der Aufnahme, wie ihn die Oberfläche schickt (design-studio/14):
 * ganz im Bild ab dem Ursprung, mindestens `MIN_AREA` × `MIN_AREA`, höchstens
 * `MAX_AREA` je Kante. Der Hauptprozess traut dem Rechteck sonst nicht.
 */
const areaEdge = v.pipe(v.number(), v.minValue(MIN_AREA), v.maxValue(MAX_AREA))
const areaOffset = v.pipe(v.number(), v.minValue(0), v.maxValue(MAX_AREA))
export const captureRectSchema = v.pipe(
  v.object({ x: areaOffset, y: areaOffset, width: areaEdge, height: areaEdge }),
  v.check((rect) => rect.x + rect.width <= MAX_AREA && rect.y + rect.height <= MAX_AREA)
)
const viewportSizeSchema = v.object({ width: length, height: length })

const elementAnchorSchema = v.object({
  route: text(2048),
  viewport: viewportSizeSchema,
  tag: text(64),
  role: text(64),
  name: text(MAX_TARGET_NAME),
  testId: v.exactOptional(text(256)),
  htmlId: v.exactOptional(text(256)),
  classes: v.pipe(v.array(text(256)), v.maxLength(64)),
  ancestors: v.pipe(
    v.array(v.object({ role: text(64), name: text(MAX_TARGET_NAME), key: v.exactOptional(text(256)) })),
    v.maxLength(3)
  ),
  path: v.pipe(v.array(text(64)), v.maxLength(3)),
  box: pageRectSchema,
  styles: v.record(text(64), text(256)),
  keys: v.pipe(v.array(text(256)), v.maxLength(MAX_PAGE_KEYS))
})

export const markedElementSchema = v.object({
  backendNodeId: nodeId,
  documentEpoch: nodeId,
  anchor: elementAnchorSchema,
  box: pageRectSchema
})

export const elementCandidateSchema = v.object({
  backendNodeId: nodeId,
  role: text(64),
  name: text(MAX_TARGET_NAME)
})

/** Ein Name auf `MAX_TARGET_NAME` Zeichen, Leerraum zusammengefasst. */
export function targetName(name: string): string {
  const plain = name.replace(/\s+/gu, ' ').trim()
  return plain.length > MAX_TARGET_NAME ? `${plain.slice(0, MAX_TARGET_NAME - 1)}…` : plain
}

/**
 * Die kanonische Route einer Adresse (S11): eine Hash-Route (`#/…`) ohne Query,
 * sonst der Pfad ohne Query und Hash. Eine Adresse, die sich nicht lesen lässt, ist `/`.
 */
export function canonicalRoute(url: string): string {
  try {
    const parsed = new URL(url)
    const hash = parsed.hash.replace(/^#/u, '')
    if (hash.startsWith('/')) return hash.split('?')[0] ?? '/'
    return parsed.pathname || '/'
  } catch {
    return '/'
  }
}

/** Dasselbe Element derselben Dokumentgeneration. */
const sameNode = (a: { backendNodeId: number; documentEpoch: number }, b: typeof a): boolean =>
  a.backendNodeId === b.backendNodeId && a.documentEpoch === b.documentEpoch

/**
 * Ein Klick auf ein Element: Ist es schon gewählt, fällt es weg; sonst kommt es
 * hinzu, solange weniger als `MAX_TARGETS` gewählt sind (`limit`).
 */
export function toggleTarget<T extends { backendNodeId: number; documentEpoch: number }>(
  selected: readonly T[],
  target: T
): T[] | 'limit' {
  if (selected.some((item) => sameNode(item, target))) return selected.filter((item) => !sameNode(item, target))
  if (selected.length >= MAX_TARGETS) return 'limit'
  return [...selected, target]
}

/** Ob ein Element schon gewählt ist. */
export const isSelected = (
  selected: readonly { backendNodeId: number; documentEpoch: number }[],
  node: { backendNodeId: number; documentEpoch: number }
): boolean => selected.some((item) => sameNode(item, node))

/**
 * Der Bereich aus zwei Punkten eines Ziehens, in ganzen CSS-Pixeln, beschnitten
 * auf den Viewport; kleiner als `MIN_AREA` × `MIN_AREA` ist kein Bereich.
 */
export function areaFromDrag(
  start: { x: number; y: number },
  end: { x: number; y: number },
  viewport: ViewportSize
): PageRect | undefined {
  const clampX = (value: number) => Math.min(Math.max(value, 0), viewport.width)
  const clampY = (value: number) => Math.min(Math.max(value, 0), viewport.height)
  const left = Math.round(clampX(Math.min(start.x, end.x)))
  const top = Math.round(clampY(Math.min(start.y, end.y)))
  const right = Math.round(clampX(Math.max(start.x, end.x)))
  const bottom = Math.round(clampY(Math.max(start.y, end.y)))
  const area = { x: left, y: top, width: right - left, height: bottom - top }
  return area.width >= MIN_AREA && area.height >= MIN_AREA ? area : undefined
}

/** Warum die eingegebenen Zahlen kein Bereich sind. */
type AreaFieldProblem = 'not-a-number' | 'too-small' | 'outside'

const wholeNumber = (field: string): number | undefined => {
  const trimmed = field.trim()
  return /^\d{1,6}$/u.test(trimmed) ? Number(trimmed) : undefined
}

/**
 * Die Felder x, y, Breite und Höhe als Bereich in CSS-Pixeln: ganze Zahlen ab 0,
 * mindestens `MIN_AREA` × `MIN_AREA`, ganz im Viewport.
 */
export function readAreaFields(
  fields: { x: string; y: string; width: string; height: string },
  viewport: ViewportSize
): PageRect | AreaFieldProblem {
  const x = wholeNumber(fields.x)
  const y = wholeNumber(fields.y)
  const width = wholeNumber(fields.width)
  const height = wholeNumber(fields.height)
  if (x === undefined || y === undefined || width === undefined || height === undefined) return 'not-a-number'
  if (width < MIN_AREA || height < MIN_AREA) return 'too-small'
  if (x + width > viewport.width || y + height > viewport.height) return 'outside'
  return { x, y, width, height }
}
