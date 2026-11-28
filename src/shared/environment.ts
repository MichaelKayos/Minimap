/** Ein Projektordner, den die App öffnet. */
export interface Environment {
  /** Name des Ordners. */
  name: string
  path: string
}

export interface RecentEnvironment extends Environment {
  /** Zeitpunkt des letzten Öffnens in Millisekunden seit 1970. */
  openedAt: number
}
