---
stage: verify
---

# 08: Prototypen erkennen, festhalten und im Reiter „Studio“ zeigen

**What to build:** Prototypen als `.minimap/studio/prototypes/pr-<id>.json`, Erkennung der Clickdummies, Reiter „Studio“ und die Zuordnung oder den Start ihrer Session (Q7, Q8, Q17, S7, S8).

**Type:** task

**Blocked by:** 02, 07

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S2, S4, S7, S8), [Konzept](../specs/design-studio.md), [Spike 07](../research/spikes/07-ablage-studio.md) §1, §2, §5; Beispieldateien `fixtures/design-studio/studio/prototypes/`, `fixtures/design-studio/newer/`, `fixtures/design-studio/cases.json`.

## Abnahmekriterien

- [x] Clickdummies unter `.scratch/<bereich>/prototype/<thema>/clickdummy.html` erscheinen als „nicht eingerichtet“; erstes Öffnen legt den Prototyp an.
- [x] „Dev-URL hinzufügen“ legt einen Prototyp mit lokaler URL an; gespeichert wird nur eine Loopback-Herkunft (`127.0.0.1`, `localhost`) plus Route ohne Query und Fragment, alles andere wird abgewiesen.
- [x] Prototyp-JSON nach den Beispieldateien: `schema_version`, `id`, `name`, `created_at`, `source` (`null`, `{ kind: file, path }` relativ ohne `..`, `{ kind: url, origin, route }`); snake_case; gelesen mit Valibot; die Fälle aus `cases.json` für Prototypen lesen sich wie erwartet (Test).
- [x] ID `pr-` plus 10 Zeichen Zeit und 8 Zeichen Zufall (Crockford-Base32), einmal beim Anlegen erzeugt; Anlegen mit `createExclusive`, ein zweiter Aufruf mit derselben ID bekommt `exists` und legt keine zweite Datei an (Test).
- [x] Ändern über `update` mit `expect: { version }` (SHA-256 des gelesenen Inhalts), nur im Hauptprozess; fremde Schlüssel bleiben erhalten (S2).
- [x] Prototyp mit neuerer `schema_version` erscheint read-only mit „Mit neuerer Version gespeichert“; Ändern und Löschen im Studio sind aus, die Datei bleibt byte-gleich (Test mit `fixtures/design-studio/newer/`).
- [x] Eine ungültige oder konfliktbehaftete Prototyp-Datei verhindert die übrigen nicht (Test mit `fixtures/design-studio/broken/`).
- [x] Das Studio liest und schreibt nur die `.minimap/studio/` der Umgebung des Fensters; Kopien in Worktrees erscheinen nicht im Reiter (S8, Test mit einem Worktree, der eine abweichende Kopie trägt).
- [x] Die Quelle vom Typ Datei wird gegen den Arbeitsordner der zugeordneten Session aufgelöst; arbeitet sie in einem Worktree, zeigt die Vorschau dessen Fassung (Test).
- [x] Ein Prototyp ohne Session bekommt eine zugeordnet (vorbelegt aus `sessions:` des Bereichs) oder startet eine über „Neue Session“ mit vorbelegtem Startauftrag.
- [x] „Prototyp erstellen“ startet eine Session ohne Quelle.
- [ ] Neue Sessions folgen der bevorzugten Session-Art, im Dialog für den einzelnen Start änderbar (N9).
- [x] Zuordnung Prototyp → Session lokal in den App-Daten je Umgebung; die JSON-Datei enthält keine Session-, Lauf- oder Konto-ID, keine absoluten Pfade und keine Query (N14; Scan wie `01-schema.mjs` aus Spike 07 als Test).
- [x] Reiter zeigt Name, Quelle, Session und offene Rückmeldungen; DE/EN aus dem Katalog.
- [x] „Im Studio öffnen“ im Explorer und am Board.

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Neu aus Spike 07: Dateiname und Felder (S7), Schreiben über `update` mit Hash (S2), neuere Fassung read-only, Worktree-Regel (S8). Die Auflösung der Dateiquelle gegen den Worktree der Session ist eine Folgerung aus Spike 07 §5, nicht gemessen.
- 2026-12-12: Entscheidungen S12–S16 des Nutzers eingearbeitet. Dateiquelle gegen den Arbeitsordner der Session ist entschieden (S12).
- 2026-12-12: gebaut in Welle 1 (Branch feature/design-studio-08, Commits 40b3574e, 68c7be5d, cb42120c, f5247b74, 3cec4883, 9cdf50df, d8b9c09b; Merge ce8af522), Prüfung am Ende. Offen: N9 (keine Einstellung für die bevorzugte Session-Art, bis die nativen Agenten-Sessions da sind). Nebenwirkung zu prüfen: „Clickdummy“ steht in der Vorlagenauswahl jetzt zuerst.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: deferred (Chat nach PR 34).
