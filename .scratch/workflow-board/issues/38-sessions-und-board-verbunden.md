# 38: Sessions und Board verbunden

**Früher:** `ai-workflow/38`

**What to build:** Der Weg zwischen Session und Ticket verliert keinen Zusammenhang (Bericht 5).

**Type:** task

**Blocked by:** 32

**Status:** resolved

## Abnahmekriterien

- [x] Der Ticket-Chip an Kachel und Kopf nennt das Feature („Alpha #02“).
- [x] Der Zurück-Knopf im Vollbild nennt sein Ziel („Board Alpha“ statt „Raster“).
- [x] Eine gescheiterte Verknüpfung bleibt als Hinweis mit „Erneut verknüpfen“ sichtbar; Sessions lassen sich nachträglich mit einem Ticket verknüpfen.
- [x] Mit Ticket-Vorgabe zeigt „Neue Session“ Ticket und Auftrag zuerst, Modell, Aufwand und Rechte als einklappbare Zeile; „Features“ steht im Menü „Gehe zu“ mit Tastenkürzel.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Umgesetzt (7. Dezember 2026): `TicketLink` zeigt „Alpha #02“ (Feature gekürzt, ganz im Tooltip). Der Zurück-Knopf im Vollbild heißt „Board Alpha“, „Features“ oder „Raster“, je nach Ziel. Eine gescheiterte Verknüpfung steht an Kachel und Kopf als „Alpha #04 nicht verknüpft“ mit „Erneut verknüpfen“ und Verwerfen, bis sie klappt (übersteht ein Neuladen über `pendingLinks`). „Verknüpfen …“ an Kopf und Kachel (dort unter Maus oder Fokus) öffnet „Mit Ticket verknüpfen“: offene Tickets nach Feature, mit Filter. „Neue Session“ mit Ticket-Vorgabe zeigt Phase, Ticket, Name und Auftrag zuerst; Modell, Aufwand und Rechte stehen in einer aufklappbaren Zeile („Standard · Standard · Standard – ändern“, „Alles erlauben“ bleibt rot). „Gehe zu → Features“ mit Cmd/Strg+Umschalt+F.
- Offen: nicht im Fenster geprüft; E2E-Schritte mit `.ticket-link` = „#01“ und `button*=Raster` nach dem Sprung ins Board müssen angepasst werden. Sessions aus „Neue Session“ im Board heißen weiter wie das Feature (`startBoardSession` im Workflow-Store), ein gescheiterter Start aus einem Ticket hinterlässt am Ticket noch keinen Hinweis (Start läuft im Terminals-Store).
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
