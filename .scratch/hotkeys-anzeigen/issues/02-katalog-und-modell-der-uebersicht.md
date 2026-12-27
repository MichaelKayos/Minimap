---
stage: build
---

# 02: Katalog und Modell der Übersicht

**What to build:** Ein Katalog der ortsgebundenen Kürzel und der Terminal-Tasten neben dem Befehls-Register und eine Funktion, die daraus und aus dem Register die Bereiche und Zeilen der Übersicht baut, samt Filter.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/shared/key-catalog.ts` (oder ein gleichwertiger Ort in `src/shared/`) enthält die ortsgebundenen Kürzel aus `docs/user-flows.md` („Tastenkürzel“) und die Terminal-Tasten unter Windows (Abschnitt 22), je mit Bereich, Tasten je System, optionalem Ort und Texten aus `src/shared/i18n/de/` und `en/`.
- [x] Eine Funktion liefert die Bereiche der Übersicht in der Reihenfolge der Spec (Allgemein, Suche, Gehe zu, Felder, Raster, Explorer und Session-Baum, Board, Ansicht, Terminal): Befehle mit Taste aus dem Register (`commands.ts`, `app-menu-commands.ts`, `pane-menu-commands.ts`), dazu der Katalog.
- [x] Sie nimmt System und Fensterart (Umgebung, Startseite) entgegen: nur Kürzel des eigenen Systems, im Fenster der Startseite nur die dort geltenden; Befehle mit `visible` false fehlen, Befehle mit `enabled` false bleiben.
- [x] Tasten sind beschriftet wie Menü und Tooltips (`keyLabel()` in `src/shared/command-keys.ts`).
- [x] Ein Filter findet nach Aktion, Bereich, Ort und Taste („shift+r“, „cmd+k“), ohne Groß- und Kleinschreibung; leere Bereiche fallen weg.
- [x] Unit-Tests unter `tests/unit/shared/` decken System, Fensterart, Sichtbarkeit und Filter ab; ein Test prüft, dass jeder Katalog-Eintrag Texte in beiden Sprachen hat.
- [x] Eine Anleitung in `docs/howto/` sagt, wohin ein neues Kürzel gehört: Befehl ins Register, ortsgebundenes Kürzel in den Katalog.
- [ ] `npm run check` und `npm run quality:change` laufen durch.

## Comments

- Entscheidungen: `spec.md`, „Inhalt und Anordnung“, „Quelle der Kürzel“, „Grenzen“. Daten und Gruppen zum Vergleich im Clickdummy (`prototype/uebersicht/clickdummy.html`, `GROUPS`).
- Gebaut in Welle 1 (b9aa14f39, c3bf417a0, 8fd3181cf), Prüfung am Ende. `check:fast` grün, `quality:change -- --base 607506466` ohne Befund.
- Gesamtprüfung am Ende (14.12.2026, Branch `feature/hotkeys-anzeigen`, Start 607506466):
  - `npm run check`: Unit-Tests 1320 Dateien, 13401 Tests grün (30 übersprungen); Format, Typprüfung, Lint, Build grün. Exit 1 nur in der Qualitätsstufe durch zwei Befunde, die schon auf `feature/gitintegration` bestehen und Dateien betreffen, die dieses Feature nicht anfasst: Komplexität `src/renderer/src/components/frame/EnvironmentView.vue:224 <template>` und ein Duplikat `GitDiffPane.vue:35-39` / `GitRemoteBranchesPane.vue:36-41`. Darum bleibt das Kriterium „`npm run check` … läuft durch“ offen.
  - `npm run quality:change -- --base 607506466`: ohne neuen Befund.
  - Fake-E2E-Stufe: 226 bestanden, 1 gescheitert (`31-workspace-ansichten.e2e.mjs:248`, scheitert auch auf dem Branch-Start 607506466, geprüft in eigenem Worktree), 8 übersprungen. `71-tastenkuerzel`: 4/4. `01-erster-start` scheiterte in einem Lauf und auf dem Branch-Start (Zwischenablage), im letzten Lauf grün.
  - Drei Reviews (Spec, Integration, Standards): zwei P1 (`?` in Explorer/Session-Baum verschluckt, `?` beim Start einer Session) und elf P2 behoben (Commits seit a1fcad9b5).
  - Von Hand prüfen: Cmd+/ auf deutscher Mac-Tastatur (Umschalt+7); F1 als echte Taste unter Windows und Linux (nur Unit-Test, E2E nimmt dort das Menü nur unter macOS); Dialog bei 1280/1030 px gegen den Clickdummy nach den Review-Korrekturen.
- Bleibt in „Bauen“ (Regel in `docs/agents/issue-tracker.md`: nur mit allen Kriterien in die Prüfspalte). Offen ist allein der grüne `npm run check`, der an den zwei Befunden aus `feature/gitintegration` scheitert; sind die dort behoben, kann das Ticket nach einem neuen Lauf in „Nachprüfen“.
