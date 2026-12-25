# 30: Ersetzen je Ansichtstyp: `replaces`

**What to build:** Eine Erweiterung ersetzt eine Ansicht, indem sie deren Typ-ID in `replaces` nennt, wenn die Ansicht sich ersetzbar erklärt; fällt der Ersatz aus, gilt die eingebaute Ansicht.

**Type:** task

**Blocked by:** 21, 24, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 2 · Entscheidungen 2, 13, 33, 51, 54, 108

**Anforderungen:** A5, A18, A20, A21

Wahl und Tausch zwischen mehreren Anbietern gehören in den Plan der Nutzer-Erweiterungen (Entscheidung 33).

## Abnahmekriterien

- [ ] Eine Ansicht erklärt sich in ihren Daten ersetzbar; die Vorgabe ist „nicht ersetzbar“. `replaces` auf eine nicht ersetzbare Ansicht lässt den Start der ersetzenden Erweiterung scheitern, mit Grund.
  - Prüfung: standard · Unit-Test je Fall · test
- [ ] Je Typ gilt genau eine Ansicht; nennen zwei Erweiterungen denselben Typ, entscheidet die Reihenfolge der Liste. Der Ersetzer nimmt das Schema der Angaben der ersetzten Ansicht.
  - Prüfung: standard · Unit-Test mit zwei Ersetzern · test
- [ ] Fällt der Ersatz aus einem der Gründe aus A18 aus, zeigt die Region ohne Neustart die eingebaute Ansicht.
  - Prüfung: standard · Komponententest je Grund · test
- [ ] Ein Test im Bereich Sessions und einer im Bereich Terminal scheitern, wenn sich deren Ansichten ersetzbar erklären; der Rahmen führt dafür keine Liste.
  - Prüfung: standard · Zwei Unit-Tests in den Bereichen · test
- [ ] Ein Manifest-Beispiel mit `replaces` übersetzt `manifestToPlugin` in dieselben Daten; ein echtes Manifest mit `replaces` lehnt `readManifest` ab (Entscheidung 108).
  - Prüfung: standard · Unit-Test je Fall · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
