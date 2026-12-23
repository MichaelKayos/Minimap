/**
 * Erfundene Daten der Projektkarte (Clickdummy, projektkarte/01): ein Modell, wie es der Hauptprozess später aus
 * Ideen, Board, Sessions aller Anbieter, Worktrees und Pull Requests ableitet (Spec, Entscheidungen 7–10). Rein, ohne Vue.
 * Beim Bau zieht das Modell nach `src/shared/project-map/`; die Daten bleiben hier.
 */

import workflowTickets from './workflow-tickets.json'

/** Die Stufen von links nach rechts, eine Spalte je Stufe (Entscheidung 1, 8). */
export const STAGES = ['idea', 'feature', 'ticket', 'session', 'worktree', 'pr'] as const
export type Stage = (typeof STAGES)[number]

export type SessionStatus = 'needs-you' | 'free' | 'running' | 'ended'
export type Provider = 'claude' | 'codex' | 'gemini' | 'ollama'
export type IdeaStatus = 'open' | 'pursued' | 'done' | 'dropped'
/** Spalten des Boards in der Vorgabe; das Ticket zeigt den Titel seiner Spalte als Wort. */
export type Column = 'inbox' | 'clarify' | 'ready' | 'build' | 'verify' | 'closed'
export type WorktreeState = 'clean' | 'dirty' | 'ahead' | 'merged'
export type PrState = 'open' | 'ci-red' | 'ci-green' | 'merged'

interface Base {
  id: string
  title: string
}
export interface IdeaNode extends Base {
  stage: 'idea'
  status: IdeaStatus
}
export interface FeatureNode extends Base {
  stage: 'feature'
  ideas: string[]
  epic?: string | undefined
}
export interface TicketNode extends Base {
  stage: 'ticket'
  feature: string
  number: string
  column: Column
}
export interface SessionNode extends Base {
  stage: 'session'
  ticket: string
  provider: Provider
  status: SessionStatus
  /** Abgezweigt aus oder gestartet aus (Session-Baum). */
  from?: { session: string; how: 'fork' | 'started' } | undefined
  automatic?: boolean | undefined
  agent?: string | undefined
  subagents?: number | undefined
}
export interface WorktreeNode extends Base {
  stage: 'worktree'
  session: string
  state: WorktreeState
  ahead?: number | undefined
}
export interface PrNode extends Base {
  stage: 'pr'
  worktree: string
  number: number
  state: PrState
  /** Stand der Daten; älter als die letzte Abfrage heißt verblasst (Entscheidung 10). */
  asOf: string
  stale?: boolean | undefined
}
export type MapNode = IdeaNode | FeatureNode | TicketNode | SessionNode | WorktreeNode | PrNode

export interface MapData {
  nodes: MapNode[]
  /** Erledigte Tickets je Feature, zusammengefaltet (Entscheidung 15). */
  folded: Record<string, number>
}

const idea = (id: string, title: string, status: IdeaStatus): IdeaNode => ({ stage: 'idea', id, title, status })
const feature = (id: string, title: string, ideas: string[], epic?: string): FeatureNode => ({
  stage: 'feature',
  id,
  title,
  ideas,
  epic
})
const ticket = (feature: string, number: string, title: string, column: Column): TicketNode => ({
  stage: 'ticket',
  id: `${feature}/${number}`,
  feature,
  number,
  title,
  column
})
const session = (id: string, ticket: string, title: string, provider: Provider, status: SessionStatus, more: Partial<SessionNode> = {}): SessionNode => ({
  stage: 'session',
  id,
  ticket,
  title,
  provider,
  status,
  ...more
})
const worktree = (session: string, title: string, state: WorktreeState, ahead?: number): WorktreeNode => ({
  stage: 'worktree',
  id: `wt:${session}`,
  session,
  title,
  state,
  ahead
})
const pr = (worktree: string, number: number, title: string, state: PrState, asOf: string, stale = false): PrNode => ({
  stage: 'pr',
  id: `pr:${number}`,
  worktree,
  number,
  title,
  state,
  asOf,
  stale
})

/** Ein Ordner wie dieses Repo, mit allen vier Anbietern. */
export function sampleMap(longNames = false): MapData {
  const long = (text: string): string =>
    longNames ? `${text} – mit einem sehr langen Namen, der in keine Zeile passt und umbrechen muss` : text
  return {
    folded: { kosten: 12, git: 7 },
    nodes: [
      // Die Idee ist ein Beispiel. Feature und Ticket stammen aus dem Minimap-Bestand.
      idea('ideen/studio', 'Feedback am Prototyp behalten', 'pursued'),
      feature('design-studio', 'Design-Studio', ['ideen/studio']),
      ticket('design-studio', '19', 'Markierungen nach Änderungen wiederfinden', 'verify'),
      idea('ideen/workflows', 'Abläufe mit Agenten gestalten', 'pursued'),
      feature('workflows', 'Workflows', ['ideen/workflows']),
      ...workflowTickets.map(item => ticket('workflows',String(item.id).padStart(2,'0'),item.title,
        item.state === 'verify' ? 'verify' : item.state.startsWith('needs-info') ? 'clarify' :
        item.state.startsWith('ready-') ? 'ready' : 'inbox')),
      idea('ideen/01', long('Projekt als Karte sehen'), 'pursued'),
      idea('ideen/02', 'Agenten von außen steuern', 'pursued'),
      idea('ideen/03', 'Kosten je Ticket sehen', 'pursued'),
      idea('ideen/04', 'Sessions vorlesen lassen', 'open'),
      idea('ideen/05', 'Tabs statt Felder', 'dropped'),
      feature('projektkarte', long('Projektkarte'), ['ideen/01'], 'agentic-development'),
      feature('agenten-zugriff', 'Agenten-Zugriff', ['ideen/02'], 'agentic-development'),
      feature('kosten', 'Kosten', ['ideen/03']),
      feature('git', 'Git', []),
      ticket('projektkarte', '01', 'Ideen lesen', 'closed'),
      ticket('projektkarte', '02', long('Modell der Karte'), 'build'),
      ticket('projektkarte', '03', 'Seite Projektkarte', 'ready'),
      ticket('projektkarte', '04', 'Liste der Karte', 'inbox'),
      ticket('agenten-zugriff', '03', 'Grundgerüst der API', 'build'),
      ticket('agenten-zugriff', '04', 'Token je Agent', 'verify'),
      ticket('kosten', '14', 'Kosten je Anbieter', 'clarify'),
      ticket('git', '22', 'Stash im Verlauf', 'build'),
      session('s1', 'projektkarte/02', long('Modell aus Board und Sessions'), 'claude', 'running', { subagents: 3 }),
      session('s2', 'projektkarte/02', 'Layout ausprobieren', 'codex', 'needs-you', { from: { session: 's1', how: 'fork' } }),
      session('s3', 'agenten-zugriff/03', 'Grundgerüst umsetzen', 'claude', 'free', { automatic: true, agent: 'Orchestrator' }),
      session('s4', 'agenten-zugriff/03', 'Review der Routen', 'gemini', 'needs-you', {
        from: { session: 's3', how: 'started' },
        agent: 'Reviewer'
      }),
      session('s5', 'agenten-zugriff/04', 'Token prüfen', 'ollama', 'ended'),
      session('s6', 'git/22', 'Stash anzeigen', 'codex', 'running'),
      session('s7', 'projektkarte/02', 'Erster Entwurf des Modells', 'claude', 'ended'),
      session('s8', 'projektkarte/02', 'Kanten aus Worktrees', 'gemini', 'running'),
      session('s9', 'projektkarte/02', 'Tests der Herkunft', 'ollama', 'free'),
      worktree('s1', 'minimap/projektkarte/02-modell', 'ahead', 3),
      worktree('s3', 'minimap/agenten-zugriff/03-api', 'dirty'),
      worktree('s5', 'minimap/agenten-zugriff/04-token', 'merged'),
      worktree('s6', 'minimap/git/22-stash', 'clean'),
      pr('wt:s3', 271, 'Grundgerüst der API', 'ci-red', '14:02', true),
      pr('wt:s5', 262, 'Token je Agent', 'merged', '09:40')
    ]
  }
}

/** Last: 8 Ideen, 24 Features, eines mit zwölf offenen Tickets, über 150 Sessions. */
export function loadMap(): MapData {
  const base = sampleMap()
  const nodes: MapNode[] = [...base.nodes]
  const folded: Record<string, number> = { ...base.folded }
  const providers: Provider[] = ['claude', 'codex', 'gemini', 'ollama']
  const statuses: SessionStatus[] = ['running', 'free', 'ended', 'needs-you', 'ended', 'running']
  const columns: Column[] = ['build', 'ready', 'verify', 'inbox', 'clarify', 'build']
  for (let i = 6; i <= 8; i++) nodes.push(idea(`ideen/0${i}`, `Idee ${i}`, i === 8 ? 'open' : 'pursued'))
  let s = 100
  for (let f = 1; f <= 20; f++) {
    const id = `bereich-${String(f).padStart(2, '0')}`
    nodes.push(feature(id, `Bereich ${f}`, f <= 9 ? [`ideen/0${(f % 3) + 6}`] : []))
    folded[id] = f % 5
    const count = f === 1 ? 12 : 2 + (f % 3)
    for (let t = 1; t <= count; t++) {
      const number = String(t).padStart(2, '0')
      nodes.push(ticket(id, number, `Ticket ${number} in Bereich ${f}`, columns[(f + t) % columns.length] ?? 'build'))
      const sessions = (f + t) % 3
      for (let k = 0; k < sessions; k++) {
        s++
        const sid = `s${s}`
        nodes.push(
          session(sid, `${id}/${number}`, `Session ${s}`, providers[s % 4] ?? 'claude', statuses[s % statuses.length] ?? 'running', {
            from: k > 0 ? { session: `s${s - 1}`, how: k % 2 ? 'fork' : 'started' } : undefined
          })
        )
        if (k === 0 && s % 2) {
          nodes.push(worktree(sid, `minimap/${id}/${number}`, s % 7 ? 'ahead' : 'merged', 2))
          if (s % 3 === 0) nodes.push(pr(`wt:${sid}`, 300 + s, `PR ${300 + s}`, s % 7 ? 'open' : 'merged', '13:10', s % 6 === 0))
        }
      }
    }
  }
  return { nodes, folded }
}

/** Ein leerer Ordner: keine Ideen, keine Features. */
export const emptyMap = (): MapData => ({ nodes: [], folded: {} })
