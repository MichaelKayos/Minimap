/** Die Grenzen der Autopiloten. Ohne Importe, damit der Katalog der Agenten-API und die Einstellungen klein bleiben. */

/** So viele Läufe eines Autopiloten arbeiten höchstens zugleich (workflows/74); ohne Angabe einer. */
export const MOST_PARALLEL = 10

/** So oft startet ein Autopilot durch Pull Requests in 24 Stunden, ohne andere Angabe und höchstens (workflows/86). */
export const STARTS_PER_DAY = 20
export const MOST_STARTS_PER_DAY = 100

/** So viele offene Vorschläge hat eine Umgebung höchstens (workflows/78): Die Liste soll ein Mensch prüfen können. */
export const MOST_PROPOSALS = 10

/** So viele Zeichen JSON hat ein Vorschlag höchstens. */
export const PROPOSAL_SIZE = 8_000
