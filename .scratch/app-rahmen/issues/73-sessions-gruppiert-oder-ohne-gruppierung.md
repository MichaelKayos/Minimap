---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 73: Sessions: gruppiert oder ohne Gruppierung

**What to build:** Im Filtermenü wählt die Gruppe „Anzeige“ zwischen „Gruppiert“ (Feature › Ticket › Session wie heute) und „Ohne Gruppierung“, einer flachen Liste nach Status und Zeit. Die Wahl bleibt je Ordner gemerkt.

**Type:** task

**Blocked by:** 72

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidung 8; README des Clickdummys, „Entscheidungen“ 6, „Offen“ (252 px); Clickdummy `sessionWhere`, `flatView`, `sessionTree` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html). Stand nach 72:

- Der Baum entsteht in `sessions/session-tree.ts` (`visibleRows`, Knoten `feature`, `ticket`, `session`, `shell`, Gruppe „Terminals“), gezeichnet von `components/sessions/SessionTree.vue` und `SessionTreeRow.vue`; zugeklappte Zeilen gemerkt in `sessionTreeCollapsed` (`stores/session-tree-collapsed.ts`). Je Ebene steht braucht dich vor läuft vor frei; beendete fasst „n beendet“ zusammen. Hinter dem Titel steht leise „· im Feld“ (`in-field-label`).
- `filters.group` in `stores/session-filters.ts` (`default`, `provider`, `kind`, `status`) gruppiert nur Raster und Liste, nicht den Baum, und gilt nur im Fenster. Die Wahl hier ist eine andere: nur der Baum, gemerkt.
- Einstellungen je Ordner: `perFolder(…)` in `src/shared/settings.ts`, Rezept `docs/howto/gespeicherte-einstellung.md`.
- Das Menü aus 72 hat Platz für eine letzte Gruppe.

## Was gebaut wird

1. **Einstellung** je Ordner (etwa `sessionTreeGrouping`: `grouped` oder `flat`, Vorgabe `grouped`).
2. **Menü:** Gruppe „Anzeige“ am Ende mit „Gruppiert“ und „Ohne Gruppierung“ als `menuitemradio`, ohne Zahl; sie steht immer und zählt nicht als Filter (kein Chip, keine Akzentfarbe).
3. **Flache Liste** (reine Funktion neben `session-tree.ts`): alle passenden Sessions ohne Feature- und Ticketzeilen, braucht dich vor läuft vor frei, darin die jüngste Aktivität zuerst; die beendeten als „n beendet“ am Ende, aufklappbar wie heute. Gestartete Sessions stehen flach mit in der Liste. Die Gruppe „Terminals“ bleibt am Ende wie im gruppierten Baum.
4. **Zeile:** auf der Linie bei 16 px ohne leere Pfeilspalte; leise hinter dem Titel „Feature › Ticketnummer“ wie „· im Feld“, nur wenn es ganz in die Zeile passt, sonst entfällt es.
5. Kontextmenü, Ziehen auf Feature- oder Ticketzeilen (gibt es flach nicht), Öffnen, `/` für die Suche und Aufdecken mit Mod+Shift+A funktionieren in beiden Anzeigen.

## Abnahmekriterien

- [x] Die Wahl ist je Ordner gemerkt, auch über einen Neustart; ein fremder Wert fällt auf „Gruppiert“ (Unit-Test Einstellung und Store)
- [x] Die flache Ordnung ist eine reine Funktion mit Unit-Tests: Statusfolge, jüngste zuerst, beendete am Ende, Terminals danach, Filter aus 72 wirken
- [x] „Anzeige“ steht im Menü immer, als `menuitemradio`, ohne Zahl, und setzt keinen Filter (Unit-Test)
- [x] Ohne Gruppierung: keine leere Pfeilspalte, „Feature › Ticketnummer“ nur, wenn es ganz passt (Unit-Test über das Messen oder eine Klasse; E2E-Fall bei 252 px Breite)
- [x] Mod+Shift+A deckt die Session in beiden Anzeigen auf; Tastatur im Baum wie vorher (Unit-Test)
- [x] „Anzeige“, „Gruppiert“, „Ohne Gruppierung“ im Katalog de und en
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 5 auf `feature/app-rahmen-seitenleiste` (aace73245, b315d868c, 4fff0dab8, c218d43fb), Prüfung am Ende. Flache Liste ordnet braucht dich, läuft, frei (Entscheidung 8); der gruppierte Baum ordnet weiter braucht dich, frei, läuft. E2E 22h nicht lokal gelaufen.
- 2026-12-14, Entscheidung des Nutzers: Beide Reihenfolgen bleiben. Ohne Gruppierung ordnet nach Entscheidung 8 (braucht dich, läuft, frei); der gruppierte Baum und die Rasterkacheln behalten `sessionRank` (braucht dich, frei, läuft).
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
