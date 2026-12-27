/**
 * Tableiste des Studios (design-studio/09, Konzept §4): Tasten bei Fokus auf einem
 * Tab, wohin der Fokus nach dem Schließen geht und welche Fläche ein Tab zeigt.
 */
import type {
  BrowserReason,
  CommentDraft,
  GuestState,
  StoredBrowserTabs,
  StoredTab,
  TabSource,
  Viewport
} from '../../../shared/browser'
import type { NoteDraftFields } from '../../../shared/studio/note-schema'
import { devUrlSource } from '../../../shared/studio/source'
import { presetOf, readCustomViewport } from './viewport'

/** Ein Tab, wie die Oberfläche ihn hält. */
export interface BrowserTab {
  id: string
  /** Fehlt bei einem neuen, leeren Tab, bis das Adressfeld eine Quelle lädt (Konzept §4). */
  source?: TabSource | undefined
  prototypeId?: string
  viewport: Viewport
  /** Der Stand des Gastes, sobald der Hauptprozess ihn meldet. */
  guest?: GuestState
  /** Warum das letzte Laden scheiterte; ein neues Dokument räumt es weg. */
  problem?: BrowserReason
  /** Der abgewiesene Text des Adressfelds (`invalid-address`); die Fehlerfläche nennt ihn statt der alten Adresse. */
  rejected?: string
  /** Der Gast ist geöffnet; nach einem Neustart erst, wenn der Tab sichtbar wird. */
  opened: boolean
  /** Die Datei wurde gespeichert, während ein Entwurf oder eine Markierung offen war (design-studio/11). */
  newVersion?: true
  /** Der Prüftab (design-studio/20): eigene flüchtige Partition, kommt nach einem Neustart nicht zurück. */
  check?: true
  chat?: true
}

/** Pfeile wandern im Kreis, Home und End zum Rand; sonst `undefined`. */
export function tabKeyTarget(key: string, index: number, count: number): number | undefined {
  if (count === 0) return undefined
  switch (key) {
    case 'ArrowLeft':
      return (index - 1 + count) % count
    case 'ArrowRight':
      return (index + 1) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return undefined
  }
}

/** Nach dem Schließen: der rechte Nachbar, sonst der linke, sonst „Neuer Tab“. */
export function neighbourAfterClose(ids: readonly string[], closed: string): string | 'new-tab' {
  const index = ids.indexOf(closed)
  const rest = ids.filter((id) => id !== closed)
  if (!rest.length) return 'new-tab'
  return rest[Math.min(Math.max(index, 0), rest.length - 1)] ?? 'new-tab'
}

/** Was die Fläche eines Tabs zeigt: die Seite oder eine Fehlerfläche. */
export type TabSurface = 'blank' | 'guest' | 'crashed' | 'blocked' | 'unreachable' | 'unavailable' | 'failed'

/** Je Grund die Fläche; `failed` und `timeout` heißen bei einer URL „Dev-Server nicht erreichbar“. */
const problemSurfaces: Record<BrowserReason, TabSurface> = {
  'invalid-address': 'blocked',
  'blocked-origin': 'blocked',
  crashed: 'crashed',
  'capability-unavailable': 'unavailable',
  failed: 'unreachable',
  timeout: 'unreachable',
  busy: 'failed',
  gone: 'failed',
  hidden: 'failed',
  limit: 'failed',
  'stale-document': 'failed'
}

export function surfaceOf(tab: Pick<BrowserTab, 'guest' | 'problem' | 'source'>): TabSurface {
  if (tab.problem === 'invalid-address') return 'blocked'
  if (!tab.source) return 'blank'
  // Beendet bleibt beendet, auch wenn ein späterer Aufruf in eine Zeitgrenze läuft.
  if (tab.guest?.crashed) return 'crashed'
  if (!tab.problem) return 'guest'
  const surface = problemSurfaces[tab.problem]
  return surface === 'unreachable' && tab.source.kind === 'file' ? 'failed' : surface
}

/** Ob zwei Quellen dasselbe zeigen. */
export const sameSource = (a: TabSource | undefined, b: TabSource): boolean =>
  a === undefined
    ? false
    : a.kind === 'file'
      ? b.kind === 'file' && a.path === b.path
      : b.kind === 'url' && a.origin === b.origin && a.route === b.route

/**
 * Die Route nach einem neuen Dokument: Bleibt die Seite auf derselben Herkunft,
 * gilt die neue Route (für die Wiederherstellung, Q18); sonst bleibt die Quelle.
 */
export function followedSource(source: TabSource | undefined, url: string): TabSource | undefined {
  if (source?.kind !== 'url') return source
  try {
    const next = new URL(url)
    return next.origin === source.origin ? { ...source, route: `${next.pathname}${next.search}${next.hash}` } : source
  } catch {
    return source
  }
}

/** Der Ursprung eines Kommentars bleibt auch nach Navigation oder Schließen unverändert. */
export function storedTab(tab: BrowserTab | undefined): StoredTab | undefined {
  if (!tab?.source || tab.chat) return undefined
  const { source, viewport, prototypeId } = tab
  return { source, viewport, ...(prototypeId !== undefined && { prototypeId }) }
}

/** Was gespeichert wird: nur Tabs mit Quelle; ein leerer Tab ist nach dem Neustart nichts wert, ein Prüftab auch nicht. */
export function storedTabsOf(
  tabs: readonly BrowserTab[],
  activeId: string | undefined,
  draft: CommentDraft | null
): StoredBrowserTabs {
  const kept = tabs.filter((tab) => tab.source && !tab.check)
  return {
    tabs: kept.map((tab) => storedTab(tab)!),
    active: Math.max(
      kept.findIndex((tab) => tab.id === activeId),
      0
    ),
    draft
  }
}

export function showsOrigin(tab: BrowserTab | undefined, origin: StoredTab): boolean {
  return !!tab && !tab.check && tab.prototypeId === origin.prototypeId && sameSource(tab.source, origin.source)
}

/** „Alle Prototypen“: Quelle des Prototyps, Route und Größe der gelesenen Rückmeldung. */
export function noteOrigin(
  note: Pick<NoteDraftFields, 'prototype' | 'route' | 'viewport'>,
  source: TabSource
): StoredTab | undefined {
  const { prototype: prototypeId, route, viewport: size } = note
  const preset = presetOf(size)
  const custom = readCustomViewport(String(size.width), String(size.height))
  const viewport: Viewport = preset ? { preset } : custom === 'out-of-range' ? { preset: 'fit' } : custom
  if (source.kind === 'file') return { prototypeId, source, viewport }
  const target = devUrlSource(source.origin + route)
  if ('reason' in target || target.origin !== source.origin || target.route !== route) return undefined
  return { prototypeId, source: target, viewport }
}
