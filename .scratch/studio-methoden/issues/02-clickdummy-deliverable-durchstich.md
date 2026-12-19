# 02: Clickdummy Deliverable-Durchstich mit einer Architekturmethode

**What to build:** Einen Clickdummy aus den echten Komponenten der App, der ein Deliverable „Sequenz zu einem Flow“ von der Methodenauswahl bis „Grundlage geändert“ durchspielbar macht (M16); er beantwortet, ob Deliverable, Methode und Artefakt im Studio zusammen verständlich sind.

**Type:** prototype

**Blocked by:** 01

**Status:** needs-triage

Bezug: [Spec](../spec.md) (M1–M23), [Clickdummy Designsysteme](../../design-systems/prototype/design-systems/README.md), [Studio-Clickdummy](../../design-studio/prototype/design-studio/README.md), `docs/howto/clickdummy.md`. Start: `npm run clickdummy -- studio-methoden/deliverables`.

## Abnahmekriterien

- [ ] Die Studio-Seitenleiste zeigt den Abschnitt „Deliverables“ über „Designsysteme“ und „Prototypen“; „Alle anzeigen (n)“ öffnet das Backlog als Liste nach Zustand und umschaltbar als Board (M23).
  - Prüfung: standard · Zustände als Wort, zur Prüfung und in Arbeit zuerst · studio
- [ ] „Neues Deliverable …“ öffnet die Methodenauswahl nach Phasen mit Filter Disziplin; „Sequenz zu einem Flow“ legt ein Deliverable mit Zweck, Art, Methode, vorgeschlagenen Kriterien und Schritten an (M6, M10, M11, M20).
  - Prüfung: standard · Kriterien und Schritte sind vor dem Anlegen bearbeitbar · studio
- [ ] „Arbeit starten“ zeigt den Dialog „Neue Session“ mit dem Startauftrag der Methode; „Zuweisen an …“ zeigt die Agenten, die die Methode anbieten, zuerst (M9, M19).
  - Prüfung: standard · Kein Auftrag ohne Bestätigung · studio
- [ ] Die Schritte zeigen den aktuellen Schritt; ein Halt wartet, bis „Weiter“ den nächsten Schritt zustellt (M6a).
  - Prüfung: standard · Halt als Wort, „Weiter“ nur beim Halt · studio
- [ ] Die Sequenz öffnet als gerenderte Mermaid-Ansicht; eine Rückmeldung an einem Knoten nennt dessen ID; „Quelle ungültig“ behält die letzte gute Ansicht (M3, M4).
  - Prüfung: review · Marker sitzt nach erneutem Rendern am selben Knoten · studio
- [ ] Prüfspalte und Abnahme: Das Deliverable steht auf „zur Prüfung“, die Abnahme durch den Nutzer zeigt „abgenommen“ und die abgenommene Fassung als schreibgeschützten Tab (M14, M20, M21).
  - Prüfung: review · Abnahme nur durch eine Handlung des Nutzers · studio
- [ ] „Umsetzung ableiten …“ zeigt den Startauftrag; die simulierten Umsetzungstickets tragen „Grundlage“ und öffnen die abgenommene Fassung (M22).
  - Prüfung: standard · Rückweg vom Ticket zum Deliverable · studio
- [ ] Eine Änderung am User Flow lässt die Sequenz „Grundlage geändert“ mit „Übernehmen“ und „Ignorieren · Rückgängig“ zeigen; das Deliverable zeigt „Neuere Fassung“ erst nach einer Änderung der Sequenz selbst (M15, M21).
  - Prüfung: review · Keine Kette über mehrere Stufen · studio
- [ ] Ein Szenario-Menü springt in jeden Zustand; Daten aus dem Repo-Rahmen und dem fiktiven Kundenportal, keine erfundenen Nutzer oder Messwerte.
  - Prüfung: standard · Jeder Zustand ohne Vorarbeit erreichbar · manual

## Comments

- Runde 1 gebaut: [README](../prototype/deliverables/README.md) mit Links in jeden Zustand. Typprüfung (`vue-tsc -p tsconfig.web.json`) und `npm run clickdummy:build` ohne Fehler; alle 16 Zustände und 4 Randfälle bei 1280 px mit Playwright aufgenommen, keine Konsolenfehler; „Weiter“ am Halt per Klick geprüft. Kriterien bleiben offen, bis die Durchsicht durch den Nutzer stattgefunden hat.
