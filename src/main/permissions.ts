/**
 * Die Oberfläche zeigt nur eigene Seiten und braucht keine Rechte. Auch die
 * Zwischenablage läuft über den Vertrag (`clipboard.writeText`), nicht über
 * `navigator.clipboard`.
 */
export function allowsPermission(_permission: string): boolean {
  return false
}
