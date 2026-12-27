---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 67: Geschlossener Rahmen unter der Titelzeile

**What to build:** Unter der Titelzeile läuft eine Linie über die ganze Fensterbreite, und die senkrechten Linien rechts von Ribbon und Seitenleiste beginnen an ihr, in jedem Zustand.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidung 11; README des Clickdummys, „Entscheidungen“ 12. Stand nach 65:

- Die Titelzeile (`components/frame/TitleBar.vue`) hat keine eigene Linie; sie hat die Farbe der Seitenleiste (`background: var(--sidebar)`), die Seitenleiste geht nahtlos in sie über.
- Die waagerechte Linie zieht nur der Arbeitsbereich: `.workspace { border-top: 1px solid var(--line) }` in `components/frame/EnvironmentView.vue`. Die rechte Linie der Seitenleiste (`.explorer { border-right }`) stößt von unten auf sie; die rechte Seitenleiste hat `border-left`.
- Ohne Seitenleiste zieht `.app-view.lined` in `styles/layout.css` die Linie über die ganze Breite.
- Mit dem Ribbon aus 65 kommt eine zweite senkrechte Linie dazu, die oben ins Leere liefe.

## Was gebaut wird

- Eine Linie unter der Titelzeile über die ganze Breite des Umgebungsfensters, an einer Stelle gezogen. Die Linie über dem Arbeitsbereich entfällt, sie wäre doppelt.
- Die senkrechten Linien von Ribbon (eingeklappt und ausgeklappt), Seitenleiste und rechter Seitenleiste beginnen an dieser Linie: mit offener und eingeklappter Seitenleiste, im Studio unter 1440 px, mit offener Schublade unter 760 px (die Schublade selbst kommt mit 68, die Linie gilt auch dort).
- Startseite und Fenster ohne Umgebung bleiben wie heute.

## Abnahmekriterien

- [x] Die Linie unter der Titelzeile reicht über die ganze Breite; über dem Arbeitsbereich steht keine zweite (Unit-Test der Klassen oder E2E-Test über die berechneten Ränder)
- [x] Ribbon eingeklappt und ausgeklappt, Seitenleiste offen und eingeklappt, rechte Seitenleiste offen: Jede senkrechte Linie beginnt an der Linie unter der Titelzeile, ohne Lücke und ohne Überstand (E2E-Fall mit Bildschirmfoto oder Messung der Rahmen)
- [x] Im hohen Kontrast (`forced-colors: active`) bleibt die Linie sichtbar
- [x] Startseite unverändert (bestehende Tests grün)
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 3 auf `feature/app-rahmen-seitenleiste` (0ddfccd47, 5068a768a), Prüfung am Ende. Die Messung der Linien steht im E2E-Fall „Rahmen“ in `22-session-baum`.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
