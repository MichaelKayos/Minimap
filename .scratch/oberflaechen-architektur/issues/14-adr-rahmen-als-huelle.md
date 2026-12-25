---
stage: verify
---

# 14: ADR „Rahmen als Hülle“ und Zielarchitektur

**What to build:** Ein ADR hält die Entscheidungen fest, die Schicht, Vertrag und Regeln ändern, und `docs/architecture.md` („Zielarchitektur“) beschreibt Regionen, Ansichtsregister und die Grenze des Rahmens.

**Type:** task

**Blocked by:** 13

**Status:** ready-for-human

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Vorarbeit · Entscheidungen 1, 2, 17, 18, 19, 26, 36, 40, 58, 66, 83, 88

**Anforderungen:** A2

Skill: `target-architecture`. Die nächste freie ADR-Nummer gilt beim Schreiben (ein Lint-Test prüft sie).

## Abnahmekriterien

- [x] Ein ADR unter `docs/adr/` nennt die Entscheidungen 1, 2, 17 bis 19, 26, 36, 40, 58, 66, 83 und 88 mit Folgen, und sagt ausdrücklich, dass der Behälter der Titelzeile Punkt 5 der Entscheidung vom 18.12.2026 (`.scratch/erweiterungen/spec.md`) für Kern-Erweiterungen und den heutigen Bestand zurücknimmt.
  - Prüfung: review · ADR gegen die Entscheidungen des Plans abgeglichen · manual
  - Beleg: manuell · `docs/adr/0060-app-rahmen-als-reine-huelle.md`, Abschnitte „Entscheidung“ und „Rücknahme“ · 15fe0e909
- [x] Das ADR nennt sein Verhältnis zu ADR 0021 (dieselbe API) und ADR 0049 (Tabs, ein Zuhause je Inhalt), ohne ihnen zu widersprechen.
  - Prüfung: review · Beide ADR im Text verwiesen · manual
  - Beleg: manuell · ADR 0060, „Verhältnis zu ADR 0021“ mit vier benannten Ausnahmen und „Verhältnis zu ADR 0049“; Nachtrag in ADR 0021 · 15fe0e909
- [x] `docs/architecture.md`, Abschnitt „Zielarchitektur“, beschreibt die Regionen als geschlossene Menge, was je Region beigetragen werden darf, das Ansichtsregister und die drei Klassen Rahmen, gemeinsam, Bereich; `GLOSSARY.md` („Region“, „Ansicht (Oberfläche)“) stimmt damit überein.
  - Prüfung: standard · Text gegen A2, A3 und A13 abgeglichen · manual
  - Beleg: manuell · `docs/architecture.md`, „App-Rahmen und Ansichten“ mit Tabelle je Region; `GLOSSARY.md` „Region“, „Ansicht (Oberfläche)“, „Kern-Erweiterung“ · 15fe0e909
- [x] Die Lint-Tests der Dokumente und der ADR-Nummern sind grün.
  - Prüfung: standard · `npm run check:push` · test
  - Beleg: befehl · `npm run check:push` Exit 0, 157 Tests; `npm run check:fast -- fork/pr-357/entwurf-g5` Exit 0, 474 Tests, 2 übersprungen · 15fe0e909

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-24, Person: Der ADR entsteht mit `target-architecture` in einer Sitzung mit dem Nutzer, im Anschluss an Ticket 13.
- 2026-12-25, aus Ticket 13: 66, 83 und 88 ergänzt, weil auch sie die Host-API ändern.
- 2026-12-25, geschrieben mit `target-architecture`, Umfang vorher von Luis bestätigt („ja“). Das ADR ist „vorgeschlagen“, bis G5 ein Urteil hat (Ticket 15).
  - Nicht gemacht: Der übrige Abschnitt „Zielarchitektur“ ist nicht aufgefrischt (seit `3777d5512` kamen etwa Konten, Whiteboards und Diagramme dazu), darum bleibt sein geprüfter Stand. Eine eigene Zeichnung außerhalb des Dokuments gibt es nicht, nur das Mermaid-Bild im Abschnitt.
  - Die vier Ausnahmen nur für Kern-Erweiterungen prüft noch kein Werkzeug; die Tests dafür stehen in den Tickets 41, 62 und 72.
- 2026-12-25, Person: ADR, Zielarchitektur und Glossar angenommen („ja“); das Urteil zu G5 folgt mit Ticket 15.
