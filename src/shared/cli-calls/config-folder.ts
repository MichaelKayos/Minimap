/**
 * Der Name der Variable für den Konfigurationsordner von Claude Code (mehrere-konten/04, ADR 0037). Eigenes Modul, weil
 * Katalog (`claude.ts`) und Zusammensetzung (`compose.ts`) ihn brauchen.
 */
export const CONFIG_FOLDER_VARIABLE = 'CLAUDE_CONFIG_DIR'

export const isConfigFolderVariable = (name: string): boolean => name.toUpperCase() === CONFIG_FOLDER_VARIABLE
