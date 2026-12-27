---
stage: verify
---

# 06: Persönliche und projektbezogene Whiteboards speichern

**What to build:** Die Bibliothek je nach Auswahl aus dem Minimap-Profil oder der aktiven Projektumgebung laden und Inhalte im gewählten Bereich speichern. Die persönlichen Prioritäten liegen im Profil.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 7, 9, 15.

## Abnahmekriterien

- [x] Mit Testdaten für Board, Gruppenbaum, Zuordnung und Vorlage kann ein zweites Profil die geteilten Daten aus dem Projektindex lesen. Persönliche Priorisierungen sind ausgeschlossen.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „liest im zweiten Profil Board, Gruppen, Zuordnung und Vorlage“ · 82c2cbaa8
- [x] Persönliche Boards bleiben bei einem Projektwechsel lokal verfügbar. Ihre Inhalte und Metadaten landen nicht in Projektdateien.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „legt Boards im Profil an, nie im Projekt“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-groups.test.ts` › „bleiben im Profil und gelangen nicht ins Projekt“ · 82c2cbaa8
- [x] Projektboards liegen in der jeweiligen Umgebung am Speicherort aus `ENVIRONMENT.md` (Feld `whiteboards`, Standard `Whiteboards/`). Bestehende Canvas-Dateien der Umgebung bleiben an ihrem Ort.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-location.test.ts` › „nehmen den Ordner aus ENVIRONMENT.md“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „legt Boards am Speicherort an und lässt vorhandene Canvas-Dateien an ihrem Ort“ · 82c2cbaa8
- [x] Gleichnamige Boards bleiben unabhängig. Suche, Gruppen und Priorisierung berücksichtigen den ausgewählten Bereich.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „hält gleichnamige Boards unabhängig“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/views.test.ts` › „ändert nur das eigene Profil“ · 82c2cbaa8
- [x] Ein Bereichswechsel schützt offene Änderungen. Fehlende Schreibrechte führen zu einer verständlichen Meldung ohne Wechsel des Speicherziels.
  - Beleg: test · `unit/renderer/src/composables/use-canvas-leave.test.ts` › „fragt erst das Board“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „meldet fehlende Schreibrechte, ohne in den anderen Bereich auszuweichen“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardPriority.test.ts` › „nimmt einen abgewiesenen Pin zurück, lädt den gespeicherten Stand und nennt den Grund“ · 82c2cbaa8
- [x] Für beide Speicherorte sind Lesen, Schreiben, erneutes Öffnen und der Wechsel zwischen zwei Projekten geprüft.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „liest, schreibt und öffnet ein persönliches Board erneut“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „zeigt nach dem Wechsel nur die Boards des neuen Projekts“ · 82c2cbaa8
- [x] Speicherzugriffe beider Bereiche mit Testprofilen und temporären Ordnern prüfen. Version und Bereich gehören zur Schreibprüfung. Ein fremdes Ziel außerhalb des erlaubten Wurzelordners wird abgewiesen.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „weist ein Ziel außerhalb der Wurzel des Bereichs“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „schreibt nicht über einen veralteten Stand“ · 82c2cbaa8

## Comments

[Clickdummy](../prototype/bibliothek/clickdummy.html#personal) · Projektvorlagen werden geteilt. Reihenfolge und Anheftungen bleiben lokal.

15.12.2026 · Übergabe an den Autopilot. Getrennte Speicher und Metadaten mit zwei Profilen.

17.12.2026 · Gebaut in Welle 1 des Umsetzungslaufs (`feature/whiteboards`), Commits c118c4784,f415a4f71,9775be7c4. Prüfung am Ende.

25.12.2026 · Kriterium 3 nennt jetzt den Speicherort aus `ENVIRONMENT.md`, nach Entscheidung 1 in [Gemeinsames System](../specs/gemeinsames-system.md).

25.12.2026 · Der Teil „Archiv“ des vierten Kriteriums steht jetzt in [10](10-kachelaktionen.md), das es in der Oberfläche baut (Entscheidung des Nutzers).

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Grenzen: Der Editor sucht Dateien eines persönlichen Boards im Projekt des Fensters; verschobene Dateien findet er dort nicht wieder. Von Hand prüfen: Ein persönliches Board anlegen, zeichnen und nach einem Projektwechsel wieder öffnen (live nur bis zum Dialog angesehen).
