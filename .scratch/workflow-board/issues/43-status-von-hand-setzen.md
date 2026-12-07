# 43: Status in den Details von Hand setzen

**Früher:** `ai-workflow/43`

**What to build:** Die Status-Zeile der Ticket-Details bietet die Triage-Status als Wörter an.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Ein Menü in der Status-Zeile bietet ungeklärt, wartet auf Angaben, bereit für Agent, für Menschen und verworfen an (Tracker-Wert im Tooltip); geschlossene und archivierte Tickets bleiben über ihre eigenen Aktionen.
- [x] Die Wahl schreibt die Status-Zeile mit dem üblichen Schutz vor fremden Änderungen; ein Kommentar hinter dem Status bleibt erhalten.
- [x] Die Karte folgt dem neuen Status in die passende Spalte, wie in Ticket 44 festgelegt.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 zurückgestellt.
- Entschieden mit dem Nutzer: Status-Menü (empfohlen). (7. Dezember 2026)
- Grundlage (7. Dezember 2026): Änderung `{ kind: 'status', status }` für needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix (`manualStatuses`), Store-Aktion `setStatus(path, status)`. Sie tauscht nur das Statuswort (Zeile oder Frontmatter), ein Kommentar dahinter bleibt, mit Hash-Schutz wie jede Änderung; geschlossene und archivierte Tickets lehnt sie ab (`closed`), Tickets eingestellter Features ebenso (`sunset`). Entscheidung: Sie entfernt `stage`, damit die Karte dem neuen Status in seine Spalte folgt. Offen: das Menü in der Status-Zeile; die Kriterien 2 und 3 gelten, sobald es die Aktion aufruft. Tests in `markdown.test.ts`, `workflow.test.ts`.
- Umgesetzt (7. Dezember 2026): `TicketStatusMenu.vue` macht das Statuswort in den Details zum Menü (`aria-haspopup="menu"`, Einträge `menuitemradio` mit `aria-checked` und Haken, Tracker-Wert im Tooltip, Pfeile/Pos1/Ende/Enter/Esc/Buchstabe, Hinweis unten im Menü) und ruft `setStatus`. Geschlossene, archivierte und eingestellte Tickets zeigen nur das Wort, bei geschlossenen und archivierten mit `statusMenu.closedHint` im Tooltip. Bei `needs-triage`/`needs-info` zeigen die Details die Spalte als Text mit „Folgt dem Status …“ statt einer Auswahl mit nur einer Spalte (workflow-board/44). Kriterien 2 und 3 über die Store-Aktion, Unit-Tests grün; nicht im Fenster geprüft, E2E nicht gelaufen (die Prüfung der Spaltenauswahl für #03 in `minimap.e2e.mjs` passt nicht mehr).
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests und E2E in der Stufe `fake` (ganze Stufe: alle Fälle außer den bekannten Linux-Ausfällen), Screenshots angesehen. Nicht unter macOS und Windows geprüft.
