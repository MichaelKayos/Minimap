---
stage: verify
---

# 14: Projektkarte mit Studio verbinden

**What to build:** Karte und Liste öffnen das Produktverhalten eines Features oder Tickets. Der Rückweg stellt Herkunft, Auswahl, Zoom, Scrollposition und Tastaturfokus wieder her.

**Type:** task

**Plan:** [Entscheidungen D1, D7, D14](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 09, 13, projektkarte/04, projektkarte/05

**Status:** ready-for-agent

## Umsetzungsschnitt

An Details und Listenansicht aus projektkarte/04 und /05 anschließen. Keine zweite Karte bauen. Die Navigation merkt Auswahl, Ansicht, Zoom und Scrollposition pro Fenster. Ohne Bezug kein automatisch erzeugter Entwurf. Bei 700 Pixeln dürfen Übersicht und Detailansicht die Auswahl nicht überdecken.

## Abnahmekriterien

- [x] Aus Design-Studio und Ticket 19 ist dieselbe Funktion erreichbar. Ein Objekt mit zwei Platzierungen zählt nur einmal.
  - Prüfung: standard · Zurück stellt das vor dem Öffnen gewählte Element wieder her · studio
  - Beleg: test · projektkarte.e2e.mjs öffnet über das Feature und das Ticket dieselbe Regel. ProjectMapPage.test.ts beobachtet nur einen Lesebefehl. · e7740eee5
- [x] Bei fehlendem Bezug gibt es eine benannte Lücke. Die Navigation schreibt weder Ticket noch Systemmodell.
  - Prüfung: standard · Ein leerer Bezug löst keinen Schreibaufruf aus · studio
  - Beleg: test · Ein fehlender Bezug erscheint als Lücke. Unbekannte Kennungen fallen nicht auf die Standardregel zurück. Die Electron-Journey vergleicht beide Dateien bytegenau. · e7740eee5
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Rundgang in Weit, Nah und Liste bei 1280, 1030 und 700 Pixeln · studio
  - Beleg: manuell · In Weit, Nah und Liste über die Funktion ins Studio und zurück gewechselt. Bei 700, 1030 und 1280 Pixeln blieb die Auswahl sichtbar. Nach Enter kehrte der Fokus zu „Im Studio öffnen“ zurück. · e7740eee5
  - Beleg: screenshot · ![Weit bei 1030 Pixeln](assets/14-projektkarte-1.png) · 97657302c
  - Beleg: screenshot · ![Nah bei 700 Pixeln](assets/14-projektkarte-2.png) · 092956702
  - Beleg: screenshot · ![Liste bei 1280 Pixeln](assets/14-projektkarte-3.png) · 97657302c

## Comments

21.12.2026 · [CI für e7740eee5 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50875348521) einschließlich Unit-Tests, Linux-E2E, Coverage und fallow. [Prüfprotokoll](../../studio-ecs/research/blocker-292.md). Im lokalen Gesamtcheck bestanden 23.600 Tests, der Lint-Schritt auf dem Vorabstand meldete „components/no-switch“ und „e2e/named-selectors“. Beide Stellen sind korrigiert, der vollständige Lint-Nachlauf, Build, Budget und das Änderungs-Audit bestanden. Keine persönliche Abnahme vorweggenommen.

21.12.2026 · 97657302c verbindet die Karte über das optionale Frontmatter-Feld `studio` mit der Bibliothek. Der Wert `studio:assignTarget` steht am Feature Design Studio und an Ticket 19. Beide Wege, die benannte Lücke, Rückkehr und unveränderte Dateien sind in der Electron-Journey projektkarte.e2e.mjs geprüft.

21.12.2026 · Übergabe an den Autopilot. Wartet auf beide produktiven Ansichten aus #268.
