/**
 * Der MCP-Server `minimap-interactions` im Hauptprozess (agent-driven-interactions/02):
 * Gateway an der Pipe, Vorbereitung je Lauf, Aktivierung je Umgebung und ein
 * kleiner Controller auf dem Buch aus 01 für Tests und Ticket 04.
 */
export { createBookController } from './book-controller'
export { createInteractionGateway, type InteractionGrant } from './gateway'
export { environmentOfRun, type RunPlaces } from './environment-of'
export { createInteractionLaunch } from './launch'
export { createInteractionSettings } from './settings'
export { createStoredController, type StoredController } from './stored-controller'
