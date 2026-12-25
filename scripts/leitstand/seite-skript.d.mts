/** Der Teil, der in der Seite läuft; hier nur für die Tests, die ihn im selben Prozess aufrufen. */
export function control(texts: Readonly<Record<string, string>>): void
/** Das Skript der Seite samt `<script>`: speichert Antworten, Tempo und Nachrichten oder gibt sie zum Kopieren aus. */
export function script(texts: Readonly<Record<string, string>>): string
