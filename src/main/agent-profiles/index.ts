/**
 * Agentenprofile im Hauptprozess (erweiterungen/08, Entscheidung des Nutzers: zum Kern). Workflows, Autopilot und
 * die Inbox lesen hier; schreiben und zeigen bleibt bei der Inbox.
 */
export { readFrontmatter, readProfile, readProfileDocument } from './markdown'
export { profileFolder, profileWithId, readAgentProfile } from './read'
