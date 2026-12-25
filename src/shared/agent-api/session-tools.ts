/**
 * Die Werkzeuge des Servers `minimap`, wie ein eigener Lauf sie bekommen kann (agenten-zugriff/27): alle Operationen
 * des Katalogs. Welche davon gerade offen sind, ändert sich im Lauf (eine Erweiterung geht an, `list_changed`); darum
 * zählt für die Prüfung beim Start der ganze Katalog, nicht der Augenblick. Ob ein Aufruf gilt, entscheidet das Tor.
 */
import { AGENT_OPERATIONS } from './catalog'
import { toolNameOf } from './define-operation'
import { SESSION_SERVER_PREFIX } from './session-server'

const TOOLS: ReadonlySet<string> = new Set(AGENT_OPERATIONS.map(({ id }) => toolNameOf(id)))

/** Ist das ein Werkzeug des Servers, so wie er selbst es nennt (`view_show`)? */
export const isOperationTool = (name: string): boolean => TOOLS.has(name)

/** Bietet der Server `minimap` ein Werkzeug dieses Namens an, so wie Claude Code es nennt? */
export const isSessionServerTool = (name: string): boolean =>
  name.startsWith(SESSION_SERVER_PREFIX) && isOperationTool(name.slice(SESSION_SERVER_PREFIX.length))
