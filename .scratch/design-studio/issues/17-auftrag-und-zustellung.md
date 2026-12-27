---
stage: verify
---

# 17: Auftrag erstellen und an die Session zustellen

**What to build:** Ausgewählte Rückmeldungen als `.minimap/studio/handoffs/ho-<id>.md` im Arbeitsordner der empfangenden Session einfrieren, die Studio-Warteschlange mit lokalem Zustelljournal (N5, S5) und die Zustellung an eine Terminal-Session: kurzen Verweis ins Terminal tippen (Q10, N1). Die Zustellung im Agenten-Chat ist Ticket 23.

**Type:** task

**Blocked by:** 15, 16

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S2, S5, S7, S8), [Konzept](../specs/design-studio.md), [Spike 07](../research/spikes/07-ablage-studio.md) §1, §5 und §7; Beispieldatei `fixtures/design-studio/studio/handoffs/`.

## Abnahmekriterien

- [ ] Vorschau über der Liste zeigt Session, Anweisung, Revisionen und Belege vor dem Senden; kein eigener Dialog (N2).
- [x] Die ID `ho-` (Zeit und Zufall) entsteht einmal beim Öffnen der Vorschau; Anlegen mit `createExclusive`; Doppelklick auf „Senden“ ergibt genau eine Datei (Test).
- [x] Der Auftrag entsteht genau einmal im Arbeitsordner der empfangenden Session (Hauptordner oder Worktree), nie an zwei Orten; der getippte Verweis nennt den relativen Pfad dorthin (Test mit Session im Worktree).
- [x] Frontmatter nur `schema_version`, `id`, `prototype`, `created_at`, `items` (je `note` und `revision`, 1–10); im Text Anweisung, je Rückmeldung eine eingefrorene Kopie mit der Nummer zum Zeitpunkt des Auftrags und `## Ergebnis`; keine Session-, Lauf-, Konto-ID, kein Profil und kein Zustellstand (S5, N14; Scan als Test).
- [x] Der Auftragstext bittet den Agenten, die Auftragsdatei mit seiner Arbeit zu committen.
- [x] Zustellstand („Wartet“, „Gesendet“, „Zurückgehalten“, verworfen), Session und Lauf stehen im lokalen Zustelljournal je Umgebung in den App-Daten; „Zugewiesen“ an der Rückmeldung leitet sich daraus ab (S5).
- [x] Session *frei*: Verweis-Prompt wird getippt und mit Enter gesendet; Zustellung „Gesendet“ (N10).
- [x] Session *läuft* oder *braucht dich*: Auftrag steht als „Wartet“ und geht raus, sobald sie *frei* ist; „Zurückhalten“ bricht ab. Höchstens ein wartender Auftrag je Session; nach Neustart „Zurückgehalten“, nie automatisch gesendet (N5).
- [x] Beendete oder anderswo laufende Session: „Fortsetzen und senden“ nach `nextAccess`.
- [x] Nach dem Anlegen schreibt die App nicht mehr in die Auftragsdatei, solange der Dateiweg gilt (S8); nie zwei schreibende Prozesse.

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Aus Spike 07: Ort im Arbeitsordner der Session (Worktree-Fälle a, c, e), Frontmatter ohne Zustellstand (S5; der Clickdummy schreibt „verworfen“ noch in die Datei), ID mit der Vorschau statt je Klick. Committet der Agent die Datei nicht, zeigt der Worktree „ungespeicherte Änderungen“ und „Aufräumen“ geht nicht: gewollt sichtbar.
- 2026-12-12: gebaut in Welle 6 (Branch feature/design-studio-17, Commits fae48e488, 48b311a9c, 7a4f05f1b), Prüfung am Ende. Tippen wie /rename (frei, leerer Prompt, Verweis, dann Enter; gleiche Sperre). Offen: Vorschau ohne Belege (Aufnahme-ID nicht mit der gespeicherten Rückmeldung verknüpft); nicht gegen echtes Claude Code geprüft, ob der Verweis in der schmalen Leiste vollständig erscheint.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: Vorschau zeigt keine Belege (StudioHandoffPreview.vue: nur Nummer, Kommentar, Revision).
