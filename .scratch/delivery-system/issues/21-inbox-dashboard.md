---
stage: verify
---

# 21: Dashboard für den Nutzer aus dem Kanal

**What to build:** Ein Befehl macht aus dem Kanal eine HTML-Seite, auf der der Nutzer den Stand des Teams sieht und jede Arbeit nachvollziehen kann.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

**Wortlaut des Nutzers (28.12.2026, Inbox):** „ich brauche ein deterministisches inbox dashboard das du mir aus dem delivery system daten erstellst. Ich brauche eine Übersicht um den Überblick zu behalten und Arbeit nachvollziehen zu können. Das Dashboard und die nötigen tools stimme bitte mit dem Product Owner ab damit sie in die nächste version aufgenommen werden. Du kannst die erstimplementierung jetzt selber bereits machen und dann dem PO übergeben“

**Wo:** `.claude/skills/session-channel/`: Daten aus `channel.mjs fortschritt --json --alles --commit`, Ordnen in `dashboard.mjs`, Zeichnen in `dashboard-page.mjs`.

**Grenzen:** Nur der Kanal, keine Tickets und keine Pull Requests. Die Seite schreibt nichts, lädt nichts nach und wird nicht von selbst veröffentlicht.

## Abnahmekriterien

- [x] Derselbe Commit des Kanals ergibt Byte für Byte dieselbe Seite, unabhängig von der Uhr; Commit und Zeit stehen oben.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-dashboard.platform.test.ts`, erster Fall; dazu zweimal mit dem laufenden Kanal gebaut, gleiche Prüfsumme · 80eb081f50
- [x] Oben steht, was auf den Nutzer wartet: nur offene Fragen und Aufträge an die Rolle mit `anlaufstelle`. Fehlt die Rolle oder `ENTSCHEIDUNGEN.md`, sagt die Seite das.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-dashboard.platform.test.ts`, Fälle „wartet auf den Nutzer“ und „leerer Kanal“ · 80eb081f50
- [x] Jeder Auftrag zeigt seinen Zustand als Wort und beim Aufklappen alles, was darauf kam, mit Verweis auf den Beleg.
  - Prüfung: critical · Test und Blick in den Browser · manual
  - Beleg: test · `tests/unit/scripts/session-channel-dashboard.platform.test.ts`, zweiter Fall; Faden im Browser aufgeklappt · 80eb081f50
- [x] Text aus dem Kanal wird nie zu Markup, Skript oder nachgeladener Adresse.
  - Prüfung: critical · Test mit bösartiger Nachricht · manual
  - Beleg: test · `tests/unit/scripts/session-channel-dashboard.platform.test.ts`, Fall „bösartiger Text“ · 80eb081f50
- [x] Eine Pause steht über allem, mit Grund.
  - Prüfung: standard · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-dashboard.platform.test.ts`, Fall „Pause“ · 80eb081f50
- [x] Die Seite ist am Handy ohne seitliches Scrollen lesbar und lässt sich nach Rolle, Art und Text filtern.
  - Prüfung: standard · Browser bei 390 und 1180 Pixeln · manual
  - Beleg: manual · Chromium bei 390 und 1180 Pixeln mit dem laufenden Kanal: kein Querscrollen, Filter zählt, kein Skriptfehler · 80eb081f50

## Comments

- 2026-12-28: Erste Fassung von der Inbox auf Wort des Nutzers gebaut, Plan vorher mit dem Product Owner abgestimmt. Die Prüfung des Product Owners steht unten, die des Delivery Managers steht aus.
- 2026-12-28, Delivery Manager: unabhängig geprüft an d4aef85046, ein P2 und sechs P3, alle behoben. P2: „Keine offene Frage an dich“ stand auch da, wenn die Inbox nur einen Zwischenstand geschickt hatte. Jetzt antwortet sie erst mit dem Wort des Nutzers (Rollenvorlage), und die Überschrift sagt nur, was der Kanal weiß. Dazu: „haben sich zuletzt gemeldet“ statt „arbeiten“, überzählige Tabellenzellen und Codeblöcke bleiben erhalten, gleiche Kurznamen stehen ausgeschrieben, Fragen an alle zählen, Nachrichten ohne gültige Zeit werden genannt, Umstieg 1.3 berichtigt.
- 2026-12-28, Nachprüfung des Delivery Managers an adc5fbf54e: P2 und P3 behoben, eine Zeile offen. Die Überschrift heißt jetzt „Keine unbeantwortete Frage an dich im Kanal“, geprüft mit einer offenen Frage zwischen zwei anderen Rollen. Die übrigen Kleinigkeiten stehen in Ticket 22.
- Der laufende Kanal (431 Nachrichten) braucht unter Linux rund 5 s und ergibt rund 780 KB; der größte Teil sind einzelne Git-Aufrufe, siehe Ticket 20.
- „Angenommen“ zählt auch alte Aufträge, die nur beantwortet wurden. Die Seite sagt das; ändern soll es Inkrement I an `fortschritt`, nicht das Dashboard.
- Ändert sich nichts im Kanal, bleibt der Stand stehen: Schweigt das ganze Team, zeigt nur das Alter oben, dass Zeit vergangen ist.
- 2026-12-28, Product Owner: Ganz gelesen und mit dem laufenden Kanal zweimal gebaut (434 Nachrichten, 5 s, Byte für Byte gleich; bei 390 und 1180 Pixeln kein Querscrollen, kein Skriptfehler, nichts nachgeladen). Behoben: Lag die Uhr einer Session zurück, fehlte eine Antwort ab der zweiten Stufe im Faden. Der neue Test war vorher rot. Rollenvorlage der Inbox und Version 1.3 ergänzt.
- Der Befehl läuft nur in dem Klon, in dem die Session am Kanal angemeldet ist, nicht in einem zweiten Worktree davon.
- Die Factory-Ansicht (16) nimmt dieselben Daten: `fortschritt --json --alles --commit`.
- Nicht geprüft: Windows, macOS, volle CI.
