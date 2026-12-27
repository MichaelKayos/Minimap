---
stage: build
---

# 03: Dialog „Tastenkürzel“

**What to build:** Der modale Dialog, der die Bereiche aus 02 einspaltig mit Filter zeigt, im Rahmen der Suche und so wie im Clickdummy.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ein modales `<dialog>` im Rahmen der Suche (`SearchDialog.vue`: Fläche, Rahmen, Schleier, oben abgesetzt), eine Spalte, etwa 600 px breit, im schmalen Fenster mit Rand; nur die Liste scrollt.
- [x] Kopf mit Titel „Tastenkürzel“ / „Keyboard shortcuts“, Filterfeld mit Fokus beim Öffnen und Schließen-Knopf; Fuß mit den Tasten des Dialogs (↑↓, Esc).
- [x] Je Bereich eine Überschrift, je Kürzel eine Zeile: Aktion, bei ortsgebundenen Kürzeln der Ort grau als zweite Angabe („Zurück ins Raster · Leseansicht, Vorschau“), rechts die Tasten als Kappen (`.key-hint`), Alternativen mit „oder“.
- [x] Der Filter wirkt beim Tippen und markiert den Treffer im Text; ohne Treffer steht „Keine Kürzel für „…““.
- [x] Esc leert zuerst den Filter, dann schließt es; ↑/↓ rollen die Liste; ein Klick neben den Dialog schließt ihn; der Fokus geht beim Schließen dorthin zurück, wo er war.
- [x] Alle Texte aus dem Katalog `src/shared/i18n/de/` und `en/`; kein Text unter 12 px, keine Statusfarben, keine Erklärsätze (DESIGN.md).
- [x] Komponententests unter `tests/unit/` (Rendern, Filter, Esc-Folge, leerer Zustand).
- [x] In der laufenden App (`npm run live`) bei 1280, 1030 und 700 px Breite angesehen, Deutsch und Englisch.
- [ ] `npm run check` und `npm run quality:change` laufen durch.

## Comments

- Vorlage: `prototype/uebersicht/clickdummy.html` (`#open`, `#q=shift`, `#q=zzz`, `#open&lang=en&host=linux`). Entscheidungen: `spec.md`, „Inhalt und Anordnung“.
- Gebaut in Welle 2 (93b079e19, 9297a0eaf, 3562137a1, f975b31f1), Prüfung am Ende. `check:fast` grün; live bei 1280/1030/700 px in Deutsch und Englisch angesehen (Writer, Screenshots unter /tmp/hk03-live/). Store-API für 04: `openKeyOverview()`, `toggleKeyOverview()` in `stores/dialogs.ts`.
- Gesamtprüfung am Ende (14.12.2026, Branch `feature/hotkeys-anzeigen`, Start 607506466):
  - `npm run check`: Unit-Tests 1320 Dateien, 13401 Tests grün (30 übersprungen); Format, Typprüfung, Lint, Build grün. Exit 1 nur in der Qualitätsstufe durch zwei Befunde, die schon auf `feature/gitintegration` bestehen und Dateien betreffen, die dieses Feature nicht anfasst: Komplexität `src/renderer/src/components/frame/EnvironmentView.vue:224 <template>` und ein Duplikat `GitDiffPane.vue:35-39` / `GitRemoteBranchesPane.vue:36-41`. Darum bleibt das Kriterium „`npm run check` … läuft durch“ offen.
  - `npm run quality:change -- --base 607506466`: ohne neuen Befund.
  - Fake-E2E-Stufe: 226 bestanden, 1 gescheitert (`31-workspace-ansichten.e2e.mjs:248`, scheitert auch auf dem Branch-Start 607506466, geprüft in eigenem Worktree), 8 übersprungen. `71-tastenkuerzel`: 4/4. `01-erster-start` scheiterte in einem Lauf und auf dem Branch-Start (Zwischenablage), im letzten Lauf grün.
  - Drei Reviews (Spec, Integration, Standards): zwei P1 (`?` in Explorer/Session-Baum verschluckt, `?` beim Start einer Session) und elf P2 behoben (Commits seit a1fcad9b5).
  - Von Hand prüfen: Cmd+/ auf deutscher Mac-Tastatur (Umschalt+7); F1 als echte Taste unter Windows und Linux (nur Unit-Test, E2E nimmt dort das Menü nur unter macOS); Dialog bei 1280/1030 px gegen den Clickdummy nach den Review-Korrekturen.
- Bleibt in „Bauen“ (Regel in `docs/agents/issue-tracker.md`: nur mit allen Kriterien in die Prüfspalte). Offen ist allein der grüne `npm run check`, der an den zwei Befunden aus `feature/gitintegration` scheitert; sind die dort behoben, kann das Ticket nach einem neuen Lauf in „Nachprüfen“.
