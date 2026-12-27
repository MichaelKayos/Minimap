---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 74: Sessions-Seite filtert mit

**What to build:** Die Seite Sessions folgt dem Filter der Seitenleiste ganz: Kacheln, die Zeile „n brauchen dich · n frei · n laufen“ und „Beendet (n)“ zählen nur, was passt, darunter steht „Filter aktiv: …“ mit Kreuz. Passt nichts, stehen der passende Satz und „Filter löschen“.

**Type:** task

**Blocked by:** 72

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 10 und 18; README des Clickdummys, „Entscheidungen“ 8 und 11, „Offen“ (Zähler, Gruppieren); Clickdummy `pageSessions` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html). Stand nach 72:

- `components/sessions/SessionOverview.vue`: Kacheln folgen schon `filters.accepts` (`tileHidden`), die Zähler nicht: `statusCounts(store.sessions, rasterShown)` in `sessions/status-filter.ts` zählt alle; „Beendet (n)“ in `RasterTop` ebenso.
- Es gibt einen zweiten Statusfilter: Ein Klick auf einen Zähler filtert das Raster nach diesem Status (`composables/use-status-filter.ts`, `toggledFilter`, `filterAfterCounts`, Escape hebt auf, „Alle zeigen“ setzt den Fokus zurück an den Zähler, F14).
- Unter `RasterTop` steht `SessionFilters.vue` mit „Gruppieren“ (`filters.group`: Standard, Anbieter, Art, Status). Leerer Treffer heute: „Keine Sessions mit diesem Status.“ (`environment.view.sessionsLayout.noMatches`) bei jedem Filter.
- Shells zählen in keinem Status-Zähler (Glossar, **Shell**).

## Was gebaut wird

1. **Zähler:** Die Zeile „n brauchen dich · n frei · n laufen“ und „Beendet (n)“ zählen nur Sessions, die zu Anbieter, Art und Konto passen. Ribbon und Titelzeile zählen weiter alle (69).
2. **Ein Statusfilter:** Ein Klick auf einen Zähler setzt den gemeinsamen Status aus 72 auf genau diesen Status, ein zweiter Klick hebt ihn auf; Seitenleiste und Seite zeigen dasselbe. Escape und „Alle zeigen“ verhalten sich wie heute (F14). So entschieden (Entscheidung 18).
3. **Zeile „Filter aktiv: …“** an der Stelle der Filter in `SessionFilters.vue`: dieselben Werte wie der Chip der Seitenleiste, Kreuz löscht alle Filter. Die Filterfelder von `SessionFilters.vue` fallen auf dieser Seite weg; „Gruppieren“ bleibt (Spec, Offen).
4. **Leerer Treffer:** Passt nichts, steht „Keine Sessions mit diesem Status.“, wenn nur der Status gesetzt ist, sonst „Keine Session passt zu den Filtern.“, je mit „Filter löschen“.

## Abnahmekriterien

- [x] Mit gesetztem Anbieter, Art oder Konto zählen Zeile und „Beendet (n)“ nur passende Sessions; Ribbon und Titelzeile zählen alle (Unit-Test für `statusCounts` mit Filter und für die Seite)
- [x] Klick auf einen Zähler setzt den gemeinsamen Statusfilter; das Häkchen im Menü der Seitenleiste folgt; Escape und „Alle zeigen“ wie vorher, mit Fokus am Zähler (Unit-Test; bestehende Tests zu F14 grün oder angepasst)
- [x] „Filter aktiv: …“ mit Werten und Kreuz steht unter den Zählern, solange ein Filter gesetzt ist; das Kreuz löscht alle (Unit-Test)
- [x] Leerer Treffer mit dem passenden Satz und „Filter löschen“ (Unit-Test)
- [x] „Gruppieren“ wirkt auf der Seite wie vorher (bestehende Tests grün)
- [ ] E2E-Fall: Filter in der Seitenleiste setzen, Seite Sessions zeigt passende Kacheln, Zahlen und die Zeile; Kreuz löscht
- [x] Wörter aus dem Katalog de und en
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 5 auf `feature/app-rahmen-seitenleiste` (36aefbd20, dade1205d), Prüfung am Ende. Selbstaufhebung des Statusfilters entfällt bewusst (der leere Treffer mit „Filter löschen“ übernimmt); E2E 22i nicht lokal gelaufen.
- 2026-12-14, Entscheidung des Nutzers: Die Selbstaufhebung bleibt weg (Entscheidung 29 der Spezifikation).
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege. Offen: Der E2E-Fall 22i prüft nur den Statusfilter; die Testumgebung hat nur Claude-Terminal-Sessions, Anbieter/Art/Konto deckt der Unit-Test `SessionOverview.filters.test.ts` ab.
