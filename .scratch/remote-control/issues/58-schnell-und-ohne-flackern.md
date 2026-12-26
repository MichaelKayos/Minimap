# 58: Handyseite schnell und ohne Flackern

**What to build:** Der Titel steht immer da, Bekanntes erscheint sofort, Neues ersetzt es ohne Sprung, und wo es dauert, sieht man es.

**Type:** bug

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 19, 44

**Anforderungen:** A1

## Anlass

Vom Nutzer am 25.12.2026: „die approvals im main chat scheinen nicht korrekt zu funktionieren. Ich werde immer gefragt und es sprint zwischen den buttons. Generell fühlt sich die seite sluggish an. Manchmal verschwindet der seiten titel. Inhalte laden oft spät rein, es gibt viel flash of content und wenig user feedback. Auch die UI beäuchte noch etwas polishing“

Im Code gelesen, nicht am Gerät gemessen:

- **Titel:** Solange die erste Liste fehlt, zeigt der Reiter „Chat“ nur `LoadingState`, ohne Titelleiste (`PhoneApp.vue`). Ob der Titel auch sonst verschwindet, etwa mit der Tastatur (`--visible-top`), ist zu prüfen.
- **Flackern:** Jedes Öffnen einer Session und jeder Wechsel zurück in den Chat beginnt leer; `useSession` behält keinen früheren Stand. Erst kommt die Liste, dann die Session.
- **Doppelt geladen:** Der Strom meldet beim Öffnen sofort „changed“ (`stream.ts`), also lädt `useLive` direkt nach dem ersten Laden noch einmal.
- **Spät:** Beim ersten Lesen wartet der Rechner auf die Modellliste, ob das Modell Bilder liest (`image-models.ts`, `FIRST_MS` 1 s). Ticket 54 begrenzt das auf das erste Lesen; vorher den Stand dort prüfen.
- **Rechner unter Last:** Der Hauptprozess liest große Transkripte immer wieder ganz (Ticket 53). Das kann die Seite zusätzlich bremsen.
- **Beim Messen beachten:** Am 25.12. lief die App als `electron-vite dev` aus diesem Worktree, während darin gearbeitet wurde.

## Abnahmekriterien

- [x] Vorher und nachher gemessen, am gebauten Stand: Zeit bis zum Titel, bis zum Verlauf und beim Wechsel des Reiters. Die Zahlen stehen im Kommentar.
  - Prüfung: standard · Messung im Browser mit gedrosseltem Netz · manual
- [ ] In jedem Zustand steht die Titelleiste mit Namen da: beim Laden, ohne Verbindung, mit Tastatur, beim Wechsel.
  - Prüfung: critical · Komponententest je Zustand und Bilder · manual
- [x] Wer zu einem schon gezeigten Reiter oder Chat zurückkehrt, sieht sofort den letzten Stand; das Neue kommt ohne leeren Zwischenstand und ohne Sprung der Leseposition.
  - Prüfung: critical · Komponententest · manual
- [x] Nach dem Entzug des Zugangs ist nichts davon mehr zu sehen oder gespeichert.
  - Prüfung: critical · Komponententest · manual
- [ ] Beim ersten Laden steht ein Platzhalter in der Form des Inhalts. Jede Aktion zeigt sofort, dass sie läuft, und danach, ob sie gelang.
  - Prüfung: standard · Komponententest und Bilder · manual
- [ ] Das Öffnen lädt jeden Stand nur einmal und wartet nicht auf die Modellliste.
  - Prüfung: standard · Unit-Test, der Anfragen zählt · manual

## Comments

- 25.12.2026, gemessen am gebauten Stand mit 150 ms je Anfrage, Median aus 5, vorher (`2d7dd9731a`) und nachher: Titel 283 und 114 ms, Verlauf 470 und 475 ms, Rückkehr in den Chat 173 und 13 ms.
- Der Verlauf selbst kommt beim ersten Öffnen nicht schneller. Er wird weiter zweimal gelesen: sofort und nach einer Sekunde, weil sich dazwischen etwas ändern kann, bevor der Strom steht. Der zweite Abruf lädt ohne sichtbaren Wechsel. Das Kriterium „nur einmal“ bleibt darum offen.
- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)). Offen: Titelleiste in jedem Zustand als Bild, Platzhalter in der Form des Inhalts und das einmalige Laden.
