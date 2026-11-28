/** Eine Session der Umgebung, so wie ihre Kachel sie zeigt. */
export interface Session {
  id: string
  /** Arbeitsordner. */
  cwd: string
  /** Zeitpunkt der letzten Aktivität in Millisekunden seit 1970. */
  lastActivity: number
  // Was sich nicht feststellen lässt, fehlt.
  title?: string
  model?: string
  lastMessage?: string
}
