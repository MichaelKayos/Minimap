/**
 * Wer der mitgelieferte Agent ist (agents-actors-and-personas/71, E89): Kennung, Name und Adresse. Sie gehören zu den
 * Profilen im Kern, damit die Inbox ihn als Empfänger kennt, ohne das Agenten-Modul (`src/shared/agents/`) zu
 * importieren. Sein Verhalten steht dort.
 *
 * Er liegt nie als Datei im Projekt. Gibt es dort ein Profil mit seiner Kennung, gilt das Profil, und der
 * mitgelieferte Agent ruht in dieser Umgebung.
 */
import type { AgentProfile } from './model'

export const SHIPPED_AGENT_ID = 'assistant'
export const SHIPPED_AGENT_NAME = 'Minimap'
/** Seine Adresse in einem Chat. */
export const SHIPPED_AGENT_ADDRESS = `agent:${SHIPPED_AGENT_ID}`

/** Der mitgelieferte Agent als Empfänger in Verzeichnis und Composer; er liest nur und schreibt nur dem Menschen. */
export const shippedAgentProfile: AgentProfile = {
  id: SHIPPED_AGENT_ID,
  name: SHIPPED_AGENT_NAME,
  description: '',
  provider: 'claude-code',
  model: 'default',
  effort: 'default',
  activation: 'addressed',
  allowedTargets: ['human:owner'],
  capabilityProfile: 'read-only',
  maxConcurrentRuns: 1,
  body: ''
}
