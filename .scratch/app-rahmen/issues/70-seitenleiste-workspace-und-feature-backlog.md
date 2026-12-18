---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 70: Seitenleiste für Workspace und Feature Backlog

**What to build:** Im Bereich Workspace zeigt die Seitenleiste die Felder der Anordnung, im Bereich Feature Backlog die Features; ein Klick öffnet den Eintrag im Hauptbereich.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidung 3 (Zählregel); Clickdummy D: `workspaceList`, `backlogList`, `backlogSideMeta`, `placeListRow` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html). Stand nach 65 und 66:

- Workspace und Feature Backlog zeigen seit 65 nur Kopfzeile und eine leere Seitenleiste; ihre Seiten öffnen über `composables/use-sidebar-actions.ts` (`workspace`, `features`).
- Die Felder der offenen Anordnung liefert `stores/view.ts` (`arrangementPanes`, je Feld `content` Session oder Datei); den Status einer Session `stores/sessions.ts`. Ein Feld aktiv setzen und zeigen kann der View-Store schon (Felder, app-rahmen/38 bis 44).
- Die Features liefert `stores/workflow-state.ts` (`features`), gefiltert mit `visibleFeatures` (`workflow/feature-list.ts`) und `showSunset` aus `stores/workflow-navigation.ts`; ein Board öffnet `showBoard(id)`. Laufende Sessions je Feature kennt `stores/workflow-sessions.ts`.
- Zeilen der Seitenleiste haben ein Muster: `side-items`, `side-section` und rovender Tabindex in `WorktreeList.vue` und `StudioPanel.vue`.

## Was gebaut wird

1. **Workspace:** je Feld der Anordnung eine Zeile: Symbol (Terminal oder Datei), Titel der Session oder Name der Datei, bei Sessions das Statuswort in seiner Farbe (beendet ohne Farbe). Klick oder Enter macht das Feld aktiv und zeigt die Anordnung. Ohne Anordnung ein leerer Zustand ohne Hinweissatz, wie die übrigen leeren Listen der Seitenleiste.
2. **Feature Backlog:** je sichtbarem Feature eine Zeile mit Titel und rechts „n läuft“ in Blau, wenn eine Session darin läuft, sonst die Zahl der Tickets; kein Amber (Zählregel). Klick oder Enter öffnet das Board des Features; das offene Feature ist markiert (`aria-current="true"`).
3. **Beide:** eine Liste mit einem Tabstopp, Pfeil hoch und runter, Pos1 und Ende, Enter öffnet; bündig auf der Linie bei 16 px; als eigene Komponenten (etwa `SidebarWorkspaceList.vue`, `SidebarFeatureList.vue`).

## Abnahmekriterien

- [x] Workspace listet die Felder der Anordnung mit Titel und Statuswort; ein Klick macht das Feld aktiv und zeigt die Anordnung (Unit-Test)
- [x] Feature Backlog listet die sichtbaren Features mit „n läuft“ oder Ticketzahl, ohne Amber; ein Klick öffnet das Board, das offene Feature trägt `aria-current` (Unit-Test)
- [x] Tastatur in beiden Listen: ein Tabstopp, Pfeile, Pos1, Ende, Enter; Vorleser hören Titel und Statuswort (Unit-Test)
- [x] Leere Zustände ohne Hinweissatz; Wörter aus dem Katalog de und en
- [x] E2E-Fall: Feature Backlog im Ribbon wählen, Feature in der Seitenleiste öffnen
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 4 auf `feature/app-rahmen-seitenleiste` (3184d237c, ae8f7afb1, f02052119), Prüfung am Ende. E2E 22d lokal grün; Felder ohne aria-current wie im Clickdummy.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
