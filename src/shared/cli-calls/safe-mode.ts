/**
 * Die Wege von Claude mit dem Eintrag `safe-mode` (cli-aufrufe/08, Q29): Chat, versiegelte Prüfung, Proben und
 * Kontingent. Ein Schalter in den Einstellungen setzt ihn auf allen zugleich; die Migration von `claudeSafeMode` auch.
 * Eine eigene Datei, damit das Fenster die Liste ohne den Katalog bekommt.
 */
export const CLAUDE_SAFE_MODE_PATHS: readonly string[] = [
  'claude.chat',
  'claude.sealed-review',
  'claude.probe',
  'claude.quota'
]
