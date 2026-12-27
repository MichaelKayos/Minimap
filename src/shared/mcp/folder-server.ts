/**
 * Der MCP-Server „folder“ (agent-inbox/17): der Ordner, auf den er begrenzt ist, kommt als Variable in seinen Eintrag;
 * kein Werkzeug nimmt einen anderen entgegen.
 */
export const FOLDER_SERVER_NAME = 'minimap_folder'
export const FOLDER_SERVER_VARIABLE = 'MINIMAP_TURN_FOLDER'
/**
 * Schaltet das Schreiben ein: die Ordner aus `core.hooksPath` als JSON-Liste, meist `[]`. Fehlt die Variable oder ist sie
 * nicht lesbar, liest der Server nur.
 */
export const FOLDER_SERVER_WRITES = 'MINIMAP_TURN_WRITES'
