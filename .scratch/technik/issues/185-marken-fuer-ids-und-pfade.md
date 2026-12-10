# 185: Marken für IDs und Pfade

**What to build:** Marken für IDs und Pfade.

**Type:** task

**Blocked by:** alle übrigen Pakete der Welle 5: [technik/181](181-app-schema-statt-file.md), [technik/182](182-schutz-an-einer-stelle.md), [technik/183](183-absturzberichte-lokal.md), [technik/184](184-electron-upgrades-und-fuses-macos.md), [terminal/51](../../terminal/issues/51-dauerlast-messen.md), [terminal/52](../../terminal/issues/52-exec-und-prozessbaum.md), [sessions/51](../../sessions/issues/51-status-aus-dem-datenstrom.md), [sessions/52](../../sessions/issues/52-abweichungen-sichtbar.md), [sessions/53](../../sessions/issues/53-rangfolge-der-status.md), [terminal/53](../../terminal/issues/53-leistungsvertrag-ausgabe.md), [terminal/32](../../terminal/issues/32-zwei-attach-wenn-neue-id-schon-offen.md), [codebase-quality/87](../../codebase-quality/issues/87-feste-inline-stile.md), [codebase-quality/88](../../codebase-quality/issues/88-v-html-pruefen.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.11, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: früher 2.11 (verschoben am 9. Dezember 2026); Review 7; Smell aus dem Standards-Review nach Welle 2 (`attachId` als `string` in `session-access.ts`, zwei Casts in `terminals.ts`). **Was:** `SessionId`, `AttachId`, `EntryPath` (relativ zur Umgebung) und `AbsolutePath` als Marken, erzeugt in den Schemas des Vertrags (`v.brand`) und an den Rändern der Ports. `AttachId` gibt es schon (`src/shared/claude/claude-cli.ts`, mit `attachIdFrom`); `session-access.ts` und die Terminals nutzen sie. Umstellung je Bereich, ein Commit je Bereich: Dateien, Sessions, Terminal, Board.

## Abnahmekriterien

- [ ] Der Datei-Port nimmt nur `EntryPath`; ein absoluter Pfad dort ist ein Fehler des Übersetzers (Probe).
- [ ] `sessionId: string` kommt in `src` nicht mehr vor (heute 232 Stellen in 57 Dateien), außer an den Stellen, die eine Marke erzeugen.
- [ ] Kein neues `as` für Marken außerhalb der erzeugenden Funktionen; die zwei Casts für `attachId` in den Terminals sind weg.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
