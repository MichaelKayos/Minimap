/**
 * Die Listen der Seitenleiste unter einem Bereich mit Seite (app-rahmen/70, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`, Entscheidung 3; Clickdummy Variante D,
 * `placeListRow`, `workspaceList` und `backlogSideMeta`): je Eintrag eine Zeile mit
 * Symbol, Titel und rechts einem Wort oder einer Zahl. Reine Logik ohne Vue; die
 * Zeilen zeigt `SidebarPlaceList.vue`.
 */
import type { SessionId } from '../../../shared/brands'
import type { SessionStatus } from '../../../shared/session'
import type { Feature } from '../../../shared/workflow/model'
import type { Content, Pane } from './layout'
import { paneFacts, type PaneFacts } from './pane-announcement'

/** Die Statusfarbe am Wort rechts; beendet hat keine. */
type SideListTone = Exclude<SessionStatus, 'ended'>

/** Ein Symbol nach `AppIcon` vor dem Titel. */
type SideListIcon = 'terminal' | 'file' | 'workflow' | 'panel' | 'cards' | 'folder' | 'canvas' | 'layers'

/** Eine Zeile einer Liste der Seitenleiste. */
export interface SideListRow {
  key: string
  icon?: SideListIcon
  title: string
  /** Rechts: ein Wort oder eine Zahl. */
  meta?: string
  /** Was Vorleser statt einer bloßen Zahl hören, etwa „4 Tickets“. */
  spokenMeta?: string
  tone?: SideListTone
  /** Der Eintrag ist im Hauptbereich offen (`aria-current`). */
  current?: boolean
  /** Eingerückt unter dem Eintrag davor, etwa ein Lauf unter seinem Workflow (app-rahmen/71). */
  depth?: number
  /**
   * Ein Zweig mit Pfeil (whiteboards/04): aufgeklappt oder zu. Nur der Pfeil und ←/→ klappen;
   * Klick und Enter auf die Zeile öffnen sie weiterhin. `toggleLabel` benennt den Pfeil.
   */
  expanded?: boolean
  toggleLabel?: string
}

/**
 * Ein Abschnitt einer Liste mit Überschrift, etwa „Braucht dich“ in der Inbox (app-rahmen/71);
 * die Überschrift ist ein Wort, die Farbe kommt nur dazu.
 */
export interface SideListGroup {
  key: string
  heading?: string
  tone?: SideListTone
  rows: SideListRow[]
  /** Ein Knopf neben der Überschrift, etwa „Neue Gruppe“ (whiteboards/04); er meldet `action`. */
  action?: { label: string }
  /** Das Wort unter der Überschrift, solange der Abschnitt keine Zeile hat, etwa „Keine angeheftet“ (whiteboards/05). */
  empty?: string
  /**
   * Fest so viele Zeilen hoch, ob leer oder voll; weitere rollen im Abschnitt selbst. So rückt
   * nichts darunter, etwa die Gruppen unter „Angeheftet“ (whiteboards/08, Spec Entscheidung 13).
   */
  fixedRows?: number
}

/** Was die Liste der Felder über Sessions, Shells und Worktrees wissen muss. */
export interface PaneLookups {
  session(id: SessionId): { title: string; status: SessionStatus | undefined }
  shell(id: string): PaneFacts
  worktree(path: string): string
}

const tones: Record<SessionStatus, SideListTone | undefined> = {
  'needs-you': 'needs-you',
  running: 'running',
  free: 'free',
  ended: undefined
}

function iconOf(content: Content | undefined): SideListIcon {
  if (!content) return 'panel'
  if (content.kind === 'session' || content.kind === 'shell') return 'terminal'
  return content.kind === 'workflowRun' ? 'workflow' : 'file'
}

/** Wort und Farbe einer Session; ohne bekannten Status keins. */
function sessionMeta(status: SessionStatus | undefined, words: Record<SessionStatus, string>): Partial<SideListRow> {
  if (!status) return {}
  const tone = tones[status]
  return { meta: words[status], ...(tone && { tone }) }
}

/**
 * Je Feld der Anordnung eine Zeile, in Lesereihenfolge: bei einer Session Titel und
 * Statuswort in seiner Farbe, sonst Titel und Wort wie die Kopfzeile des Feldes.
 */
export function paneRows(
  panes: readonly Pane[],
  lookups: PaneLookups,
  words: { status: Record<SessionStatus, string>; empty: string }
): SideListRow[] {
  return panes.map(({ id, content }) => {
    const icon = iconOf(content)
    if (content?.kind === 'session') {
      const { title, status } = lookups.session(content.id)
      return { key: id, icon, title, ...sessionMeta(status, words.status) }
    }
    const facts = paneFacts(content, { ...lookups, session: () => ({ title: '', status: '' }) }, words.empty)
    return { key: id, icon, title: facts.title, ...(facts.status && { meta: facts.status }) }
  })
}

/**
 * Je sichtbarem Feature eine Zeile: „n läuft“ in Blau, wenn eine Session darin läuft,
 * sonst die Zahl der Tickets. „braucht dich“ steht hier nie (Zählregel, Entscheidung 3).
 */
export function featureRows(
  features: readonly Pick<Feature, 'id' | 'title'>[],
  of: { tickets(id: string): number; running(id: string): number; current: string | undefined },
  words: { running(count: number): string; tickets(count: number): string }
): SideListRow[] {
  return features.map(({ id, title }) => {
    const running = of.running(id)
    const tickets = of.tickets(id)
    const meta: Partial<SideListRow> = running
      ? { meta: words.running(running), tone: 'running' }
      : { meta: String(tickets), spokenMeta: words.tickets(tickets) }
    return { key: id, title, ...meta, current: of.current === id }
  })
}
