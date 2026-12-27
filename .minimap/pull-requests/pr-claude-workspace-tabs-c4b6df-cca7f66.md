---
schema_version: 3
id: "pr-claude-workspace-tabs-c4b6df-cca7f66"
title: "app-rahmen: Tabs im Hauptbereich (ADR 0049, Tickets 91–100)"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T08:30:01.001Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/workspace-tabs-c4b6df"
base: "main"
worktree: ".claude/worktrees/claude-workspace-tabs-c4b6df"
created_at: "2026-12-20T07:45:42Z"
updated_at: "2026-12-23T06:30:30.488Z"
github:
  number: 277
  url: "https://github.com/MichaelKayos/Minimap/pull/277"
  node_id: "PR_kwDOWAAyNc8AAAABYagVRA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "7ab85ed980d17e6809fc66ce0f7a0f75a30368b8"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 23
    failing: 0
    pending: 2
    skipped: 17
    failing_names: []
  additions: 14985
  deletions: 2132
  changed_files: 376
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T07:45:42Z"
  updated_at: "2026-12-23T06:30:29Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T06:30:30.488Z"
---

# app-rahmen: Tabs im Hauptbereich (ADR 0049, Tickets 91–100)

`pr-claude-workspace-tabs-c4b6df-cca7f66` · [#277](https://github.com/MichaelKayos/Minimap/pull/277) · Stufe: in-review

## Worum es geht

Über dem Hauptbereich steht eine Leiste mit Tabs: Workspace-Tabs halten eine Anordnung von Feldern, ein loser Tab (kursiv) ersetzt Detailansicht und behaltene Anordnung. Jede Session und Datei hat genau ein Zuhause über alle Tabs, ein Wechsel des Tabs fragt nie, und Minimap merkt sich die Tabs je Ordner, ohne nach dem Neustart etwas zu starten. Plan `.scratch/app-rahmen/specs/tabs.md`, [ADR 0049](docs/adr/0049-tabs-im-hauptbereich.md), Clickdummy `.scratch/app-rahmen/prototype/tabs/`.

## Tickets

- `.scratch/app-rahmen/issues/91-tabs-als-modell-ohne-sichtbare-aenderung.md`: gebaut, Prüfspalte
- `.scratch/app-rahmen/issues/92-tab-leiste-mit-losem-tab.md`: gebaut, Prüfspalte
- `.scratch/app-rahmen/issues/93-workspace-tabs-und-bibliothek.md`: gebaut, Prüfspalte; ein Kriterium offen („+“ mit kleinster freier Zahl → 102)
- `.scratch/app-rahmen/issues/94-ein-zuhause-ueber-alle-tabs.md`: gebaut, Prüfspalte; zwei Kriterien offen (Canvas-Entwurf je Pfad → 103, zwei Fenster nur im Unit-Test → 115)
- `.scratch/app-rahmen/issues/95-tabs-je-ordner-merken.md`: gebaut, Prüfspalte; ein Kriterium offen (gemerkte Seiten ungeprüft → 104)
- `.scratch/app-rahmen/issues/96-zurueck-und-vor-je-tab.md`: gebaut, Prüfspalte
- `.scratch/app-rahmen/issues/97-braucht-dich-am-tab.md`: gebaut, Prüfspalte
- `.scratch/app-rahmen/issues/98-kuerzel-der-tabs.md`: gebaut, Prüfspalte; ein Kriterium offen (Mod+1–8 unter „Gehe zu“ → 105)
- `.scratch/app-rahmen/issues/99-ueberlauf-und-umordnen.md`: gebaut, Prüfspalte
- `.scratch/app-rahmen/issues/100-feld-in-anderen-tab-verschieben.md`: gebaut, Prüfspalte; ein Kriterium offen (Ziehen auf den Tab nicht als Journey → 106)
- `.scratch/app-rahmen/issues/101-alte-tickets-40-bis-90-abgleichen.md`: offen (`needs-triage`), eigene Sitzung, nicht Teil dieses Inkrements
- `.scratch/app-rahmen/issues/102-…` bis `115-…`: Folgetickets aus den offenen Kriterien und Prüfungen, `needs-triage`, nicht Teil dieses Inkrements

## Änderungen

- **Modell und Store:** `frame/tabs.ts` (Tabs, ein Zuhause, `withHomesMovedTo`), `frame/displaced.ts`, `frame/tab-history.ts`, `frame/tab-move.ts`, `frame/tab-order.ts`, `frame/tab-list.ts`, `frame/tab-keys.ts`, `frame/tab-attention.ts`, `stores/view-tabs.ts`, `stores/view-history.ts`; die Detailansicht und `parked` entfallen.
- **Oberfläche:** `components/frame/TabBar.vue`, `TabAllList.vue` (Combobox mit Suche), `TabStatus.vue`, `MoveToTabMenu.vue`; Composables `use-tab-keys`, `use-tab-drag`, `use-tab-row`, `use-tab-names`, `use-tab-attention`, `use-pane-tab-drop`, `use-slot-drag` (auch vom Ribbon genutzt).
- **Gemerkte Tabs:** Vertrag `src/shared/contract/stored-tabs.ts`, `frame/tab-memory.ts`, `layout-memory.ts`; `layouts.json` Eintrag `version: 2`, alte Einträge lesbar.
- **Menü und Kürzel:** Mod+W schließt den Tab (`window-close` statt Rolle `close`, `src/shared/app-menu-commands.ts`), Ctrl+Tab, Mod+1–9, Mod+Shift+PageUp/PageDown.
- **Entscheidungen:** Ein gespeicherter Workspace öffnet wie gespeichert, sein Inhalt zieht aus dem anderen Tab um (Plan, Entscheidung 3, Nutzer am 2026-12-22); Umgezogenes wird nie in den gespeicherten Workspace geschrieben (`Tab.displaced`).
- **Kataloge:** `src/shared/i18n/de` und `en` (Tabs, „Browser-Tabs“ im Studio).
- **Doku:** ADR 0049 (vorher 0040, dann 0046; beide Nummern inzwischen anders vergeben), `docs/architecture.md`, `docs/user-flows.md` §20a, `DESIGN.md` (Ausnahme Tab-Leiste), `GLOSSARY.md` (Tab, Workspace-Tab, loser Tab).
- **E2E:** neue Journeys zum Wechseln, Ordnen und Verschieben; Jobs 02, 08, 14, 16, 17 an die nach dem Neustart wiederhergestellten Tabs angepasst.

## Prüfung

- [x] `npm run check:fast`: nur eingeschränkt (Unit-Tests der berührten Ordner, schmale Typprüfung), der volle Lauf passt nicht in den Speicher dieses Rechners; die volle Typprüfung und alle Unit-Tests kommen aus der CI
- [x] `node tests/e2e/run.mjs --affected`: lokal Jobs 02 (19/19, zweimal), 06, 08, 11; die übrigen betroffenen Specs in der CI
- [x] `npm run quality:change`: Exit 0 auf 4c07fba8b (danach nur ein Testfile geändert), kein neuer Befund (nur geschätzte CRAP-Warnungen)
- [x] `CI grün` auf dem letzten Commit (7ab85ed98, Prüfungen 51264526422); vorher rot in Unit-Tests 2/3 (`setup-dom.leftovers`: der LayoutArea-Test ließ die Tab-Kürzel am Fenster hängen, behoben in 7ab85ed98)
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- Tempo des Tab-Wechsels (gemessen 72,5 ms, Grenze 100 ms) und Zahl der Terminal-Prozesse beim Wechsel.
- Ungespeicherte Markdown- und Canvas-Entwürfe über einen Wechsel.
- Ctrl+Tab auf macOS, Windows und Linux; Mod+W am letzten Tab auf Windows und macOS.
- Ein Feld auf einen Tab ziehen und außerhalb der Leiste loslassen, nachdem der Tab nach vorn kam.
- Screenreader auf der Tab-Leiste; die Leiste gegen den Clickdummy.

## Offen

- Sechs Kriterien von 93, 94, 95, 98 und 100 sind offen und gehen als Folgetickets 102 bis 106 und 115 weiter.
- P2 aus den Prüfungen als Folgetickets 107 bis 114: verborgener Tab mit „braucht dich“ ohne Zeichen, Suche in „Alle Tabs“ nur über Titel, Menü „In Tab verschieben …“ ohne Überschrift und Höhengrenze, Verlauf des Quell-Tabs nach dem Verschieben, Entferntes in verborgenen Tabs erreicht die Bibliothek spät, Angebot der Sicherung blitzt, Mod- und Mittelklick in Listen, Clickdummy über dem Budget (5,5 von 4 MB).
- Verhalten, das sich ändert: Schließen des Fensters oder mehrerer Tabs fragt einmal für alle ungespeicherten Dateien; nach Neustart und Neuladen kommt der Tab von vorher zurück, nicht das Raster.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
