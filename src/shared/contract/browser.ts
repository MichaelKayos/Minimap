/**
 * Der Bereich `browser`: die Browser-Tabs des Studios (design-studio/09). Antworten
 * sind ein Wert oder `{ reason }` aus `BrowserReason`, dieselbe Form wie am Port
 * (Adaptervertrag aus Spike 03), kein `{ ok: false, … }`. Was nur dieses Fenster und
 * seine Fläche bedient (Rechteck, Einfrieren, Lesen), trägt `reads: true`.
 */
import * as v from 'valibot'
import {
  browserReasonSchema,
  guestStateSchema,
  prototypeIdSchema,
  storedBrowserTabsSchema,
  tabIdSchema,
  tabSourceSchema
} from '../browser'
import { captureResultSchema } from '../browser-capture'
import {
  MAX_CANDIDATES,
  MAX_PAGE_KEYS,
  MAX_TARGET_NAME,
  captureRectSchema,
  elementCandidateSchema,
  markedElementSchema,
  pageRectSchema
} from '../browser-marking'
import { MAX_REANCHOR, type AnchorFacts, type TargetMatch } from '../studio/reanchor'
import { event, message, none, nothing, request, schemaOf } from './define'
import { bytes } from './values'

const refused = v.object({ reason: browserReasonSchema })
const opened = v.union([v.object({ documentEpoch: v.number() }), refused])
const tab = v.object({ tabId: tabIdSchema })

/** Grenzen statt `finite`: Das Manifest kennt keine Aktion `finite`. */
const coordinate = v.pipe(v.number(), v.minValue(-100_000), v.maxValue(100_000))
const length = v.pipe(v.number(), v.minValue(0), v.maxValue(100_000))
const generation = v.pipe(v.number(), v.integer(), v.minValue(0))
const rect = v.object({ x: coordinate, y: coordinate, width: length, height: length })
/** Die Layoutgröße der Seite (Viewport-Preset, design-studio/12): ganze CSS-Pixel. */
const layoutLength = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100_000))
const layout = v.object({ width: layoutLength, height: layoutLength })

/** Die Aufnahme beim Einfrieren: JPEG, gemalt über der Gastfläche, solange eine Fläche der App darüber liegt. */
const frozenView = v.union([
  v.object({
    frozenId: v.pipe(v.string(), v.maxLength(64)),
    documentEpoch: v.number(),
    /** Die Layoutgröße der Seite in CSS-Pixeln: Damit rechnet die Fläche Punkte über dem Bild um (design-studio/13). */
    viewport: v.object({ width: length, height: length }),
    jpeg: bytes,
    /** Wie weit die Seite gerollt war: Die Marker der Rückmeldungen liegen in Dokumentkoordinaten (design-studio/15). */
    scroll: v.optional(v.object({ x: v.number(), y: v.number() }))
  }),
  refused
])

/** Ein Dokument, wie die Oberfläche es sieht (das eingefrorene Bild), design-studio/13. */
const seen = { tabId: tabIdSchema, documentEpoch: generation }
/** Ein Punkt in CSS-Pixeln des Viewports der Seite. */
const pagePoint = v.object({ ...seen, point: v.object({ x: coordinate, y: coordinate }) })
const marked = v.union([markedElementSchema, refused])

const words = (max: number) => v.pipe(v.string(), v.maxLength(max))
/** Ein Ziel einer Rückmeldung zum Wiederfinden (design-studio/19), wie `anchorFactsOf` es baut. */
const anchorFacts = schemaOf<AnchorFacts>()(
  v.object({
    route: words(2048),
    viewport: v.object({ width: length, height: length }),
    tag: words(64),
    role: words(64),
    name: words(200),
    testId: v.optional(words(256)),
    htmlId: v.optional(words(256)),
    classes: v.pipe(v.array(words(256)), v.maxLength(64)),
    ancestors: v.pipe(
      v.array(v.object({ role: words(64), name: words(200), key: v.exactOptional(words(256)) })),
      v.maxLength(3)
    ),
    path: v.pipe(v.array(words(64)), v.maxLength(3)),
    box: v.optional(pageRectSchema),
    pageKeys: v.pipe(v.array(words(256)), v.maxLength(MAX_PAGE_KEYS)),
    confirmed: v.optional(v.boolean()),
    group: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_REANCHOR)))
  })
)
const targetMatch = schemaOf<TargetMatch>()(
  v.object({
    state: v.picklist(['attached', 'suggested', 'ambiguous', 'missing', 'unsupported']),
    hidden: v.boolean(),
    candidates: v.array(
      v.object({
        backendNodeId: generation,
        role: v.string(),
        name: v.pipe(v.string(), v.maxLength(MAX_TARGET_NAME)),
        score: v.number(),
        box: v.optional(pageRectSchema)
      })
    )
  })
)

export const browser = {
  /** Die gespeicherten Tabs der Umgebung des Fensters (Q18). */
  restore: request('browser.restore', { in: none, out: storedBrowserTabsSchema, reads: true }),
  /** Bestätigt die lokale Sicherung vor dem Schließen eines Kommentar-Tabs. */
  save: request('browser.save', { in: storedBrowserTabsSchema, out: v.boolean() }),
  /** `prototypeId`: Der Tab zeigt einen Prototyp; eine Datei gilt dann im Arbeitsordner seiner Session (S12). */
  openTab: request('browser.open-tab', {
    in: v.object({
      tabId: tabIdSchema,
      source: tabSourceSchema,
      prototypeId: v.exactOptional(prototypeIdSchema),
      // Der Prüftab (design-studio/20): eigene flüchtige Partition, zählt zu den 8 Tabs.
      check: v.exactOptional(v.literal(true)),
      /** Die Chat-Vorschau verwendet einen eigenen, nur für diese Session freigegebenen Prüftab. */
      chat: v.exactOptional(v.literal(true))
    }),
    out: opened
  }),
  navigate: request('browser.navigate', {
    in: v.object({
      tabId: tabIdSchema,
      action: v.variant('kind', [
        v.object({ kind: v.literal('load'), source: tabSourceSchema }),
        v.object({ kind: v.picklist(['reload', 'stop']) })
      ])
    }),
    out: opened
  }),
  history: request('browser.history', {
    in: v.object({ tabId: tabIdSchema, direction: v.picklist(['back', 'forward']) }),
    out: opened
  }),
  closeTab: request('browser.close-tab', { in: tab, out: nothing }),
  /**
   * Das Rechteck der Gastfläche in CSS-Pixeln (ohne Zoom) oder verborgen, mit
   * steigender Generation; `layout` ist die Layoutgröße eines Viewport-Presets.
   */
  reportBounds: message('browser.report-bounds', {
    in: v.union([
      v.object({ tabId: tabIdSchema, generation, rect, layout: v.exactOptional(layout) }),
      v.object({ tabId: tabIdSchema, generation, shown: v.literal(false) })
    ]),
    reads: true
  }),
  freeze: request('browser.freeze', { in: tab, out: frozenView, reads: true }),
  hide: message('browser.hide', {
    in: v.object({ tabId: tabIdSchema, frozenId: v.pipe(v.string(), v.maxLength(64)) }),
    reads: true
  }),
  thaw: message('browser.thaw', { in: tab, reads: true }),
  /** Markieren (design-studio/13): der Knoten unter dem Zeiger und sein Rahmen im Viewport. */
  hover: request('browser.hover', {
    in: pagePoint,
    out: v.union([v.object({ backendNodeId: generation, box: pageRectSchema }), refused]),
    reads: true
  }),
  /** Das Element unter einem Punkt, mit Anker; die Seite bekommt keine Eingabe. */
  pick: request('browser.pick', { in: pagePoint, out: marked, reads: true }),
  /** Ein Element aus der Elementliste derselben Dokumentgeneration. */
  pickNode: request('browser.pick-node', {
    in: v.object({ ...seen, backendNodeId: generation }),
    out: marked,
    reads: true
  }),
  /** Die benannten Elemente der Seite (Elementliste, Tastaturweg). */
  candidates: request('browser.candidates', {
    in: v.object(seen),
    out: v.union([v.pipe(v.array(elementCandidateSchema), v.maxLength(MAX_CANDIDATES)), refused]),
    reads: true
  }),
  /**
   * Die Ziele der Rückmeldungen auf dieser Dokumentgeneration wiederfinden
   * (design-studio/19): je Anker in derselben Reihenfolge ein Zustand mit Kandidaten.
   */
  reanchor: request('browser.reanchor', {
    in: v.object({ ...seen, anchors: v.pipe(v.array(anchorFacts), v.maxLength(MAX_REANCHOR)) }),
    out: v.union([v.array(targetMatch), refused]),
    reads: true
  }),
  /**
   * Aufnahme eines Bereichs in CSS-Pixeln des Viewports (design-studio/14): PNG in
   * Gerätepixeln in den lokalen App-Daten, nie unter `.minimap/`; zurück kommen Kennung und Maße.
   */
  capture: request('browser.capture', {
    in: v.object({ ...seen, rect: captureRectSchema }),
    out: captureResultSchema
  }),
  /** Löscht eine Aufnahme, die keine Rückmeldung bekam: Kommentar abgebrochen (design-studio/15). */
  discardCapture: message('browser.discard-capture', {
    in: v.object({ captureId: v.pipe(v.string(), v.regex(/^cp-[0-9a-hjkmnp-tv-z]{18}$/)) })
  }),
  /** Der Stand eines Gastes, mit Sequenznummer; die Oberfläche verwirft ältere. */
  snapshotChanged: event('browser.snapshot-changed', v.object({ seq: v.number(), guest: guestStateSchema })),
  /** Esc im Gast; die Oberfläche behandelt es wie Esc in der App. */
  escape: event('browser.escape', tab),
  /** Der Gast ist weg (geschlossen oder das Fenster endet). */
  closed: event('browser.closed', tab),
  /** Die Datei des Tabs wurde gespeichert (gebündelt); die Oberfläche lädt neu oder zeigt „Neue Version verfügbar“. */
  sourceChanged: event('browser.source-changed', tab)
}
