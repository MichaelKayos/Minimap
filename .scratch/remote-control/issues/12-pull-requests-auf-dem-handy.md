---
stage: verify
---

# 12: Pull Requests auf dem Handy

**What to build:** Das Handy zeigt alle offenen Pull Requests der offenen Projekte mit Beschreibung, Tickets, Prüfungen, Dateien und Diskussion.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 5

**Anforderungen:** A2

## Hinweise zum Bau

- Entwurf: `prototype/ausbau/PrListe.vue`, `PrAnsicht.vue`, Daten in `modell.ts`.
- Naht: eine Fähigkeit in `src/shared/capabilities/`, wie `review-threads` in `src/main/ipc/routes/all.ts`; kein Import des Plugins im Kern.
- Es fehlen heute: Dauer der Prüfungen, Zeit und Ort der Kommentare, Zeit der letzten Änderung. GitHub-Diffs sind kein Git-Diff, sondern `Dateiname` und `patch`.

## Abnahmekriterien

- [x] Die Liste zeigt Stufe, Entwurf, CI und Blocker als Wort und lädt nichts aus dem Netz.
  - Prüfung: standard · Test ohne Netz · studio
  - Beleg: test · tests/unit/main/ipc/plugins/pull-request-view.test.ts („liest die offenen Pull Requests vom Rechner, ohne GitHub zu fragen“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/Pulls.test.ts („zeigt Zustände als Wort, das Alter des Abgleichs und lädt keine Einzelheiten“) · 19248692c
- [x] Details laden erst beim Öffnen: Beschreibung, Tickets mit Stand, Prüfungen mit Dauer, Dateien mit Diff, Diskussion.
  - Prüfung: standard · Test und Bild bei 390 px · studio
  - Beleg: test · tests/unit/renderer/src/phone/Pulls.test.ts („zeigt Beschreibung ohne wirksame Verweise, Tickets mit Stand und Details“, „zeigt Dateien mit Diff und nennt fehlende und gekürzte“, „zeigt Prüfungen mit Dauer und die Diskussion als reinen Text“) · 19248692c
  - Beleg: manuell · Bilder bei 390 px durchgesehen · 19248692c
- [x] Eine Datei ohne Diff (Bild, zu groß) steht als solche da und verdeckt die übrigen Details nicht.
  - Prüfung: standard · Test, der heute rot ist · manual
  - Beleg: test · tests/unit/main/pull-requests/changed-files.test.ts („behält eine Datei ohne Patch zwischen zwei anderen und die Zahlen von GitHub“) · 19248692c
  - Beleg: test · tests/unit/main/pull-requests/view.test.ts („nennt eine Datei ohne Diff und eine, deren Diff GitHub gekürzt hat“) · 19248692c
- [x] Offline oder ohne Anmeldung bei GitHub steht der Grund als Wort; Lokales bleibt sichtbar.
  - Prüfung: standard · Test je Grund · manual
  - Beleg: test · tests/unit/main/adapters/git-cli/pr-remote.test.ts („behält den lokalen Vergleich und nennt den Grund, wenn GitHub fehlt oder abweicht“, „unterscheidet offline und nicht angemeldet“) · 19248692c
  - Beleg: test · tests/unit/main/ipc/plugins/pull-request-view.test.ts („zeigt ohne GitHub Beschreibung und Tickets mit Spalte und nennt den Grund“) · 19248692c
- [x] Ist die Erweiterung Pull Requests aus oder entfernt, gibt es den Bereich nicht.
  - Prüfung: standard · Test und Probe „Entfernen“ · manual
  - Beleg: test · tests/unit/renderer/src/phone/Pulls.test.ts („fehlt ohne die Erweiterung und verschwindet, wenn sie am Rechner ausgeht“) · 19248692c
  - Beleg: befehl · Probe „Entfernen“ (pull-requests) bestanden, Prüfungen, Lauf 51623072847 · 19248692c
- [x] Das Handy kann an einem Pull Request nichts ändern.
  - Prüfung: critical · Test: keine schreibende Route · manual
  - Beleg: test · tests/unit/main/remote-control/pulls.test.ts („nimmt an keiner Adresse etwas an, auch nicht mit allen Rechten“) · 19248692c

## Comments

- Gebaut in Welle 5 (b3f430272, acac711c2, 1e64f4124, 1f234d97e, 0074c42f4, 0885f8afe, 6d37246f0, 95be404d3), Prüfung am Ende. Offen: Probe „Entfernen“ für pull-requests aus der CI (lokal ohne Ergebnis abgebrochen).
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847). Nicht geprüft: echtes Handy.
