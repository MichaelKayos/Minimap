/**
 * Die Oberfläche zeigt nur eigene Seiten und braucht keine Rechte. Einzige
 * Ausnahme: Die Knöpfe „Kopieren“ schreiben mit `navigator.clipboard.writeText`
 * Text in die Zwischenablage. Lesen darf die Seite sie nicht.
 */
const allowed = new Set(['clipboard-sanitized-write'])

export function allowsPermission(permission: string): boolean {
  return allowed.has(permission)
}
