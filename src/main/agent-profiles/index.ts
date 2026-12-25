/**
 * Agentenprofile im Hauptprozess (erweiterungen/08, Entscheidung des Nutzers: zum Kern). Workflows, Autopilot und
 * die Inbox lesen hier; schreiben und zeigen bleibt bei der Inbox. Das Format liest `src/shared/agent-profiles/read.ts`.
 */
export { profileFolder, profileWithId, readAgentProfile } from './read'
