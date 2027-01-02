/**
 * Die Browser-Tabs des Studios (design-studio/09): Gründe, Quellen, der Zustand
 * eines Gastes und was nach einem Neustart zurückkommt. Reine Daten und
 * Entscheidungen, ohne Electron; den Port dazu beschreibt
 * `src/main/ports/browser-host.ts` (Adaptervertrag aus Spike 03, ADR 0020).
 */
import { noteDraftSchema, type NoteDraftFields } from './studio/note-schema'
import * as v from 'valibot'
import { isRecord } from './util/as-object'

/** Höchstens so viele Browser-Tabs je Fenster (S14); ein weiterer ergibt `limit`. */
export const MAX_BROWSER_TABS = 8

/**
 * Warum ein Aufruf am Browser-Tab nicht ging:
 * - `gone`: Den Tab gibt es nicht mehr (geschlossen, Fenster zu).
 * - `crashed`: Der Renderer ist abgestürzt; erst nach Neuladen wieder.
 * - `stale-document`: Die Referenz gehört zu einer älteren Dokumentgeneration.
 * - `busy`: Der Tab ist gerade eingefroren oder lädt die Aufnahme.
 * - `timeout`: CDP oder Aufnahme hat die Zeitgrenze überschritten.
 * - `hidden`: Aufnahme bei verborgener View nicht möglich.
 * - `capability-unavailable`: Debugger nicht anhängbar oder gelöst.
 * - `limit`: schon `MAX_BROWSER_TABS` Tabs in diesem Fenster.
 * - `invalid-address`, `blocked-origin`: Navigation abgewiesen (Regeln aus SP-02).
 * - `failed`: sonst; bei einer Quelle mit URL heißt das „Dev-Server nicht erreichbar“.
 */
const BROWSER_REASONS = [
  'gone',
  'crashed',
  'stale-document',
  'busy',
  'timeout',
  'hidden',
  'capability-unavailable',
  'limit',
  'invalid-address',
  'blocked-origin',
  'failed'
] as const
export type BrowserReason = (typeof BROWSER_REASONS)[number]
export const browserReasonSchema = v.picklist(BROWSER_REASONS)

/** Die Kennung eines Browser-Tabs; die Oberfläche vergibt sie beim Öffnen. */
export type TabId = string
export const tabIdSchema = v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]{1,64}$/))

const MAX_ADDRESS = 2048

/**
 * Was ein Tab zeigt: eine HTML-Datei der Umgebung (relativ, mit `/`) oder eine
 * Adresse aus Herkunft und Route. Wie eine Datei geladen wird, entscheidet der
 * Adapter (Ticket 11); hier ist sie nur ein Pfad.
 */
export type TabSource = { kind: 'file'; path: string } | { kind: 'url'; origin: string; route: string }

const relativePath = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(1024),
  v.check((path) => isRelativeFilePath(path))
)
export const tabSourceSchema = v.variant('kind', [
  v.object({ kind: v.literal('file'), path: relativePath }),
  v.object({
    kind: v.literal('url'),
    origin: v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_ADDRESS)),
    route: v.pipe(v.string(), v.maxLength(MAX_ADDRESS))
  })
])

/**
 * Die Größe, mit der der Tab die Seite zeigt (design-studio/12): „An Fläche
 * anpassen“ folgt der Fläche, die anderen geben der Seite eine feste Layoutgröße
 * in CSS-Pixeln.
 */
const VIEWPORT_PRESETS = ['fit', 'desktop', 'tablet', 'mobile'] as const
export type Viewport =
  | { preset: (typeof VIEWPORT_PRESETS)[number] }
  | { preset: 'custom'; width: number; height: number }

/** Eine Layoutgröße in CSS-Pixeln. */
export interface ViewportSize {
  width: number
  height: number
}

/** Die Grenzen der eigenen Größe (Konzept, Viewport-Steuerung). */
export const CUSTOM_VIEWPORT_LIMITS = { width: { min: 320, max: 1920 }, height: { min: 320, max: 1440 } } as const

/** Die Maße der festen Presets (Konzept und Clickdummy). */
export const VIEWPORT_SIZES: Readonly<Record<'desktop' | 'tablet' | 'mobile', ViewportSize>> = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 }
}

const viewportSchema = v.variant('preset', [
  v.object({ preset: v.picklist(VIEWPORT_PRESETS) }),
  v.object({
    preset: v.literal('custom'),
    width: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(CUSTOM_VIEWPORT_LIMITS.width.min),
      v.maxValue(CUSTOM_VIEWPORT_LIMITS.width.max)
    ),
    height: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(CUSTOM_VIEWPORT_LIMITS.height.min),
      v.maxValue(CUSTOM_VIEWPORT_LIMITS.height.max)
    )
  })
])

/**
 * Neue Tabs starten mit „An Fläche anpassen“: Entscheidung aus Runde 1 des
 * abgenommenen Clickdummys (Ticket 02); Desktop ließe neben beiden Seitenleisten
 * nur rund 28 %.
 */
export const DEFAULT_VIEWPORT: Viewport = { preset: 'fit' }

/** Die feste Layoutgröße eines Viewports; `undefined` bei „An Fläche anpassen“. */
export function viewportSize(viewport: Viewport): ViewportSize | undefined {
  if (viewport.preset === 'fit') return undefined
  if (viewport.preset === 'custom') return { width: viewport.width, height: viewport.height }
  return VIEWPORT_SIZES[viewport.preset]
}

/** Ein Pfad relativ zur Umgebung: nicht leer, ohne Laufwerk, ohne führenden Trenner, ohne `..`. */
function isRelativeFilePath(path: string): boolean {
  if (/^[a-z][\w+.-]*:/iu.test(path) || /^[\\/]/u.test(path)) return false
  return path.split(/[\\/]/u).every((part) => part !== '..' && part !== '')
}

/** Die Adresse, wie das Adressfeld sie zeigt. */
export function addressOf(source: TabSource): string {
  return source.kind === 'file' ? source.path : `${source.origin}${source.route}`
}

/**
 * Der Text des Adressfelds als Quelle: `http` und `https` als Herkunft und Route,
 * ein Pfad relativ zur Umgebung auf `.html` als Datei; alles andere (auch
 * Zugangsdaten in der Adresse) ist `invalid-address`.
 * Ob die Herkunft erlaubt ist (`blocked-origin`), entscheidet der Hauptprozess.
 */
export function sourceFromAddress(text: string): TabSource | 'invalid-address' {
  const trimmed = text.trim()
  if (!trimmed || trimmed.length > MAX_ADDRESS) return 'invalid-address'
  if (/^https?:\/\//iu.test(trimmed)) {
    try {
      const url = new URL(trimmed)
      if (url.username || url.password) return 'invalid-address'
      return { kind: 'url', origin: url.origin, route: `${url.pathname}${url.search}${url.hash}` }
    } catch {
      return 'invalid-address'
    }
  }
  const path = trimmed.replace(/\\/gu, '/')
  return isRelativeFilePath(path) && /\.html?$/iu.test(path) ? { kind: 'file', path } : 'invalid-address'
}

/** Wie die Leiste die Herkunft als Wort nennt. */
type OriginKind = 'file' | 'local-server' | 'external'

export function originKindOf(source: TabSource): OriginKind {
  if (source.kind === 'file') return 'file'
  try {
    const { hostname } = new URL(source.origin)
    return ['localhost', '127.0.0.1', '[::1]'].includes(hostname) ? 'local-server' : 'external'
  } catch {
    return 'external'
  }
}

/** Dokumentgeneration: steigt bei jedem Dokumentwechsel (Laden, Reload, Prozesswechsel, Absturz). */
export interface DocumentRef {
  tabId: TabId
  documentEpoch: number
}
export interface NodeRef extends DocumentRef {
  backendNodeId: number
}

/** Was der Gast eines Tabs meldet (Port `BrowserHost`, Ereignis `on`). */
export type BrowserHostEvent =
  | {
      kind: 'document'
      document: DocumentRef
      url: string
      title: string
      /** Der Verlauf des Gastes, auch nach Links in der Seite. */
      canGoBack: boolean
      canGoForward: boolean
    }
  | { kind: 'loading'; tabId: TabId; loading: boolean }
  | { kind: 'crashed'; tabId: TabId }
  | { kind: 'debugger-detached'; tabId: TabId }
  | { kind: 'escape'; tabId: TabId }
  | { kind: 'closed'; tabId: TabId }

/**
 * Der Stand eines Gastes, wie die Oberfläche ihn zeigt. `crashed` bleibt stehen,
 * bis ein neues Dokument kommt (bewusstes Neuladen); ein Aufruf, der danach in
 * eine Zeitgrenze läuft, ändert daran nichts. Zurück und Vorwärts meldet der
 * Gast mit jedem Dokument, auch nach Links in der Seite (design-studio/10).
 */
export interface GuestState {
  tabId: TabId
  documentEpoch: number
  url: string
  title: string
  loading: boolean
  crashed: boolean
  canGoBack: boolean
  canGoForward: boolean
}

export const guestStateSchema = v.object({
  tabId: tabIdSchema,
  documentEpoch: v.pipe(v.number(), v.integer(), v.minValue(0)),
  url: v.string(),
  title: v.string(),
  loading: v.boolean(),
  crashed: v.boolean(),
  canGoBack: v.boolean(),
  canGoForward: v.boolean()
})

export const emptyGuest = (tabId: TabId): GuestState => ({
  tabId,
  documentEpoch: 0,
  url: '',
  title: '',
  loading: false,
  crashed: false,
  canGoBack: false,
  canGoForward: false
})

/** Der neue Stand nach einem Ereignis des Gastes; `undefined`, wenn sich nichts ändert. */
export function applyHostEvent(state: GuestState, event: BrowserHostEvent): GuestState | undefined {
  switch (event.kind) {
    case 'document':
      if (event.document.documentEpoch < state.documentEpoch) return undefined
      return {
        ...state,
        documentEpoch: event.document.documentEpoch,
        url: event.url,
        title: event.title,
        crashed: false,
        canGoBack: event.canGoBack,
        canGoForward: event.canGoForward
      }
    case 'loading':
      return state.loading === event.loading ? undefined : { ...state, loading: event.loading }
    case 'crashed':
      return { ...state, crashed: true, loading: false }
    case 'debugger-detached':
    case 'escape':
    case 'closed':
      return undefined
  }
}

/** Ein Tab, wie er nach einem Neustart zurückkommt (Q18): Quelle, Prototyp, Viewport; nie der Gastzustand. */
export interface StoredTab {
  source: TabSource
  prototypeId?: string
  viewport: Viewport
}

/** Ein offener Kommentar-Entwurf (Ticket 15 schreibt ihn) mit dem Tab, an dem er steht. */
export interface CommentDraft {
  tab: StoredTab
  text: string
  /** Ziel, ID und gelesener Stand der Rückmeldung (design-studio/15); fehlt bei einem alten Entwurf. */
  note?: NoteDraftFields | undefined
}

/** Was je Umgebung in den App-Daten steht. */
export interface StoredBrowserTabs {
  tabs: StoredTab[]
  active: number
  draft: CommentDraft | null
}

export const prototypeIdSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(128))
const storedTabSchema = v.object({
  source: tabSourceSchema,
  prototypeId: v.exactOptional(prototypeIdSchema),
  viewport: viewportSchema
})
const draftSchema = v.object({
  tab: storedTabSchema,
  text: v.pipe(v.string(), v.maxLength(2000)),
  // Ein unpassender Teil fällt weg; Text und Tab bleiben.
  note: v.fallback(v.optional(noteDraftSchema), undefined)
})
export const storedBrowserTabsSchema = v.object({
  tabs: v.pipe(v.array(storedTabSchema), v.maxLength(MAX_BROWSER_TABS)),
  active: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_BROWSER_TABS - 1)),
  draft: v.nullable(draftSchema)
})

export const noStoredTabs = (): StoredBrowserTabs => ({ tabs: [], active: 0, draft: null })

/**
 * Liest gespeicherte Tabs nachsichtig: Ein ungültiger Tab fällt weg, mehr als
 * `MAX_BROWSER_TABS` werden abgeschnitten. Alte Indizes vor dem Filtern auflösen.
 */
export function readStoredBrowserTabs(value: unknown): StoredBrowserTabs {
  if (!isRecord(value)) return noStoredTabs()
  const raw: readonly unknown[] = Array.isArray(value['tabs']) ? value['tabs'] : []
  const tabs = raw.flatMap((tab) => {
    const parsed = v.safeParse(storedTabSchema, tab)
    return parsed.success ? [parsed.output] : []
  })
  const kept = tabs.slice(0, MAX_BROWSER_TABS)
  const active = v.safeParse(v.pipe(v.number(), v.integer(), v.minValue(0)), value['active'])
  const saved = value['draft']
  const draft = v.safeParse(
    draftSchema,
    isRecord(saved) && typeof saved['tab'] === 'number' ? { ...saved, tab: raw[saved['tab']] } : saved
  )
  return {
    tabs: kept,
    active: active.success && active.output < kept.length ? active.output : 0,
    draft: draft.success ? draft.output : null
  }
}
