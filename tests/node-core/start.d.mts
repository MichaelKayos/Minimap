/** Ein berührtes Glied von `electron`; `known`: Es steht in der Liste des Laufs. */
export interface TouchedMember {
  path: string
  known: boolean
}
export interface NodeCoreRun {
  /** Zeit bis „bereit“; fehlt, wenn der Kern es nicht wurde. */
  readyMs: number | undefined
  touched: TouchedMember[]
  /** Was nicht stimmt; leer heißt grün. */
  problems: string[]
}
export function runNodeCore(options: {
  entry: string
  args?: string[]
  cwd?: string
  env?: NodeJS.ProcessEnv
  /** Ein frischer Ordner für Profil und Bericht. */
  folder: string
  /** So lange beobachtet der Kern nach „bereit“, bevor er abbauen soll. */
  holdMs: number
  timeoutMs: number
  onLine?: (line: string) => void
}): Promise<NodeCoreRun>
