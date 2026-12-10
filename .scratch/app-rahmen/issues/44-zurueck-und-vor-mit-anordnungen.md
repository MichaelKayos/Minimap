---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
  - .scratch/app-rahmen/issues/30-zurueck-und-vor-in-der-titelzeile.md
---

# 44: Zurück und Vor mit Anordnungen

**What to build:** Zurück und Vor stellen ganze Anordnungen wieder her. Ein neuer Eintrag entsteht beim Teilen, Schließen, Verschieben und Ersetzen, nicht beim Wechsel des aktiven Feldes, beim Ziehen eines Teilers oder beim Vergrößern.

**Type:** task

**Blocked by:** 40, 42, 43

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitt „Zurück und Vor“. Entscheidung 17 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

Heute hält ein Eintrag „offen“ in `view-history.ts` `primary` und `second` mit aktiver Hälfte, und `viewKey` vergleicht per `JSON.stringify`. Nach 46 hält er den Baum. Wiederhergestellt wird in `use-view-history.ts`, bisher über `split.drop` und `openSessionAtEdge`. Seit PR 20 trägt `via` auch das geöffnete Epic (`epic`, workflow-board/49); das bleibt so.

## Was gebaut wird

1. **Eintrag:**
   - Baum der Anordnung mit Inhalten und aktivem Feld, ohne Anteile der Teiler.
   - Für den Vergleich zählt nur, was den Aufbau ausmacht. Ein Wechsel des aktiven Feldes allein erzeugt keinen neuen Eintrag, sondern aktualisiert den aktuellen.
2. **Neue Einträge** beim Teilen, Schließen, Verschieben und Ersetzen eines Feldes. Keine beim Ziehen eines Teilers, beim Vergrößern (42) und beim Wechsel des aktiven Feldes.
3. **Wiederherstellen:**
   - Zurück und Vor bauen die Anordnung aus dem Eintrag auf. Inhalte, die es nicht mehr gibt, fallen weg wie beim Laden in 43.
   - Hat eine Datei, die dabei ihr Feld verlässt, ungespeicherte Änderungen, kommt die Rückfrage. „Abbrechen“ bricht den Schritt im Verlauf ab.
   - Die wiederhergestellte Anordnung ist danach die aktuelle und wird gemerkt.
   - Die Teiler stehen bei wiederhergestellten Teilungen in der Mitte.
4. **Ticket 30** bekommt unter Comments einen Hinweis: Der Eintrag „offen“ ist jetzt die Anordnung.

## Abnahmekriterien

- [x] Teilen, Schließen, Verschieben und Ersetzen erzeugen je einen Eintrag; Zurück stellt die vorige Anordnung mit ihrem aktiven Feld wieder her (Unit-Test in `view-history`, E2E mit `npm run test:e2e`, drei Schritte)
- [x] Wechsel des aktiven Feldes, Ziehen eines Teilers und Vergrößern erzeugen keinen Eintrag
- [x] Rollt der Hauptbereich, ist das aktive Feld nach dem Wiederherstellen im Bild
- [x] Wiederherstellen mit ungespeicherten Änderungen einer verdrängten Datei fragt nach; „Abbrechen“ lässt Anordnung und Verlauf unverändert
- [x] Inhalte, die es nicht mehr gibt, fallen beim Wiederherstellen weg, ohne Fehler
- [x] Die Grenze von 50 Einträgen und das Zurücksetzen beim Wechsel der Umgebung bleiben
- [x] Hinweis in Ticket 30
- [x] `npm run check` grün

## Comments

### 2026-12-09, Umsetzung (Agent)

**Gebaut:**
- Eintrag (`shell/view-history.ts`): `viewKey` vergleicht weiter mit aktivem Feld; neu `entryKey` (über `structureKey` aus `layout.ts`) ohne aktives Feld. `push` ersetzt bei gleichem Aufbau den aktuellen Eintrag (das „Vor“ bleibt), statt einen neuen anzulegen. Teiler und Vergrößern waren schon nicht im Eintrag.
- Wiederherstellen (`composables/use-view-history.ts`): nicht mehr über `terminals.back()` (das verwarf die gezeigte Anordnung samt Entwürfen ohne Rückfrage). Stattdessen: Inhalte auf den Stand von heute bringen wie beim Laden in 43 (`refresh` mit `resolveWith`; Dateien prüft die neue Anfrage `app.missing-files` im Hauptprozess), dann die Felder bestimmen, deren Inhalt im Eintrag fehlt (`leavingPanes`), und nur für diese fragen (`leaveGuards.confirm(panes)`, ersetzt `confirmAll`). „Abbrechen“ meldet `false`, der Verlauf bleibt.
- `stores/view.ts` `set()`: Die Anordnung aus dem Eintrag übernimmt die IDs der Felder, deren Inhalt schon in der Anordnung des Fensters steht (gezeigt oder behalten, `adoptIds`); alles andere bekommt neue IDs. So bleibt eine Datei, die auch im Eintrag steht, dieselbe Ansicht samt Änderungen, und Vorschau- und Canvas-Slots bleiben. Gleiche Gestalt behält die Anteile, sonst stehen die Teiler in der Mitte. Ein Zähler `restorations` lässt `LayoutArea` das aktive Feld ins Bild rollen, auch wenn es seine ID behält.
- `stores/view-history.ts`: `show` meldet, ob der Wechsel durch ist; danach hält der Eintrag, was wirklich zu sehen ist (`replaceCurrent`), und fällt mit einem gleichen Nachbarn zusammen. Sonst schnitt das alte „endet woanders“ das „Vor“ ab, sobald etwas wegfiel.
- Ersetzt den Minimal-Schutz aus 43 (`dropArrangement`, `dropParked`, `keepShares` entfallen).

**Abweichungen / Entscheidungen:**
- Führt Zurück oder Vor aus einer gezeigten Anordnung zu Raster, Liste oder Board, wird sie behalten wie bei Zurück zum Raster (Q11), ohne Rückfrage. Vorher ging sie dabei verloren.
- Fällt beim Wiederherstellen alles weg (nur möglich, wenn alle Dateien fehlen; Sessions prüft `resolves` vorher), zeigt der Schritt das Board darunter oder das Raster, wie beim Laden in 43 „keine Anordnung“.
- Teiler: Eine Teilung, die dieselbe Gestalt wie die gezeigte hat, behält deren Anteile (wie seit 46 in `set`); nur neu aufgebaute Teilungen stehen in der Mitte. Das E2E prüft die Mitte nach einem Schritt, der die Gestalt ändert.
- E2E nicht mit `npm run test:e2e`, sondern gezielt mit `MINIMAP_E2E_GREP` (nur die Stufe „fake“ zählt).

**Geprüft:**
- Unit: `view-history.test.ts` (Teilen, Schließen, Verschieben, Ersetzen je ein Eintrag; drei Schritte zurück mit aktivem Feld; Aktivieren aktualisiert den Eintrag; Teiler ohne Eintrag; Grenze 50; `replaceCurrent`), `stores/view-history.test.ts` (Abbrechen, weniger gezeigt), `layout.test.ts` (`structureKey`, `adoptIds`, `leavingPanes`), `view.test.ts` (IDs übernehmen, Behalten beim Schritt ins Raster), `layout-store.test.ts` (`missingPaths`). Zurücksetzen beim Wechsel der Umgebung: unverändert (`attach`/Abmelden, bestehender Test).
- E2E „Zurück und Vor mit Anordnungen (app-rahmen/44)“ in `tests/e2e/fake/14-datei-neben-vollbild.e2e.mjs`, 4 Fälle bestanden: drei Schritte zurück und vor mit aktivem Feld (Teilen, Ersetzen, Schließen; Aktivieren, Teiler, Vergrößern ohne Eintrag; Vergrößern endet; Teiler in der Mitte; `layouts.json` nach Zurück), Rückfrage nur für die verdrängte Datei mit „Abbrechen“ und „Verwerfen“, gelöschte Datei fällt weg, aktives Feld nach Zurück und Vor im Bild bei rollendem Hauptbereich. Gegenproben: app-rahmen/38 (4), /40 (7), /41 (10), /43 (5), „Datei bearbeiten“ (9) bestanden; app-rahmen/30 hat keine E2E-Fälle.
- `npm run check` grün, `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, Einstiegsbudget eingehalten.

**Nicht geprüft:**
- Verschieben nur im Unit-Test, nicht im E2E.
- Eine archivierte oder gelöschte Session im Eintrag nur über `resolveWith` (Unit-Tests aus 43) und `resolves`, nicht im E2E. Ebenso eine Canvas mit Ungespeichertem, die verdrängt wird (gleicher Weg über `mayLeave`).
- 2026-12-10: Der E2E-Fall zu Ungespeichertem in `14-datei-neben-vollbild` prüfte „ungespeichert ·“, das unter 390 px Feldbreite gewollt fehlt, und scheiterte darum im CI-Fenster (1024 × 684). Er prüft jetzt das `*` am Namen; Ursache und Prüfung in app-rahmen/43 unter „Comments“.
