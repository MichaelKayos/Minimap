/**
 * Port „Minimap-Agenten“ (agents-actors-and-personas/71): was die Oberfläche und der Rest des Kerns von der Laufzeit
 * der Agenten sehen. Nur der Zusammenbau importiert `src/main/agents/`; alle anderen nehmen diesen Port.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { AgentOverview, AgentThoughtRef } from '../../shared/contract/minimap-agents'
import type { Disposable } from './disposable'

export interface MinimapAgents {
  /** Die Agenten der Umgebung mit Status und „Warum?“; ohne Inbox oder ohne offene Umgebung keine. */
  overview(environment: AbsolutePath): Promise<AgentOverview[]>
  /** Bricht einen laufenden Gedanken dieser Umgebung ab; `false`: Er läuft nicht (mehr). */
  stop(environment: AbsolutePath, thought: AgentThoughtRef): boolean
  /** Meldet, dass sich der Stand eines Agenten geändert hat; das Ergebnis meldet ab. */
  onChange(listener: () => void): Disposable
}
