---
stage: verify
---

# 11: Ideation mit Designsystem

**What to build:** Der Ideenschritt bekommt die Auswahl „Designsystem“ (Standard vorbelegt, „Keins“); das gewählte geht gedeckelt in den Prompt, die Fassung ist verknüpft und trägt den Token-Block (D12, D19).

**Type:** task

**Blocked by:** 04, 08

**Status:** ready-for-agent

Bezug: [Spec](../spec.md), [Clickdummy](../prototype/design-systems/README.md).

## Abnahmekriterien

- [x] Auswahl mit Standard vorbelegt, Standard zuerst, dann nach Namen, „Keins“ am Ende (D19).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · studio
- [x] `DESIGN.md` bis 24 KB geht in den Prompt; darüber „Designsystem zu groß (n / 24 KB)“ und kein Erzeugen (D12).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · Grenze 24 KB · manual
- [x] Die Ausgabeprüfung lässt genau einen `<style data-design-system>`-Block zu; die Fassung ist mit dem Designsystem verknüpft (D19).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · zwei Blöcke werden abgewiesen · manual
- [x] `npm run check` grün, `npm run quality:change` ohne neuen Befund.
  - Beleg: ci · CI grün auf PR #123, Lauf 50446215072 (Unit-Tests 3/3, ESLint, Coverage und fallow, E2E Linux mit allen Stufen, Windows, macOS) · 47a9600bc
  - Prüfung: standard · beide grün · manual

## Comments
- 2026-12-18: Gebaut in Welle 4 (f35a7afe3, b5c4653bc, f32493748), Prüfung am Ende. Designsysteme mit ungültigen Tokens stehen in der Auswahl, sind aber gesperrt (D20).
- 2026-12-18: Ende des Laufs (implement-feature), Stand 1b68713d6. Ergebnisse, je Schritt einzeln, weil `npm run check` als Ganzes auf diesem Rechner (7 GB) am Speicher scheitert: `npm ls` und `format:check` grün; `npm test` 1870 Dateien, 18222 bestanden, 27 übersprungen (mit Lint-Regeln und Abdeckung); Typen (Hauptprozess, Oberfläche, E2E, scripts) grün; oxlint grün; ESLint auf den 161 geänderten Dateien grün (ganzes Repo braucht 6 GB, läuft in der CI); `build` und `budget` grün; `npm run quality` und `quality:change -- --base 2dacd0f12` ohne Befund; E2E fake 178 von 178 bestanden (zweimal, keine Flakes). Darum bleibt das Kriterium „`npm run check` grün“ offen, bis die CI den ganzen Lauf bestätigt. Drei Reviews (Spezifikation, Zusammenspiel, Standards) ohne P0; alle P1 behoben.

- 2026-12-19: Nacharbeit (alle offenen P2 und Lücken), Stand 77f485265. Neu: D37–D40 in spec.md; Anlegen ganz oder gar nicht, Löschen nur bekannter Dateien ohne Rekursion, Token-Block wartet bei ausstehendem Auftrag, tokens.css auch im Worktree, späte Antworten nach Umgebungswechsel verworfen, Übersichtsabschnitt, Tabtitel, E2E-Journey `17-produkte-im-studio-entwickeln/designsystem-am-prototyp`. Ergebnisse: `npm ls`, `format:check` grün; `npm test` 1872 Dateien, 18251 bestanden, 27 übersprungen; Typen (Hauptprozess, Oberfläche, E2E, scripts), oxlint, ESLint auf 172 geänderten Dateien, `build`, `budget`, `quality`, `quality:change -- --base 2dacd0f12` grün; E2E fake 179 von 179. Offen bleibt nur „`npm run check` grün“ als ein Lauf: braucht die CI (lokal 7 GB zu wenig). Bekannte Grenze: wechselt die Umgebung, bevor der Hauptprozess eine Anfrage annimmt, gilt sie der neuen Umgebung; die Oberfläche verwirft nur das späte Ergebnis.
