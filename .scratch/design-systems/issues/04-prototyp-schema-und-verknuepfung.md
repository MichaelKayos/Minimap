---
stage: verify
---

# 04: Prototyp-Schema 2 und Verknüpfung

**What to build:** `pr-<id>.json` in Schema-Fassung 2 mit `kind` und `design_system: { id, guidance_hash }`; neue Prototypen bekommen den Standard, bestehende zeigen „Kein Designsystem“ (D9, D11, D17, D28).

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Bezug: [Spec](../spec.md), [Clickdummy](../prototype/design-systems/README.md).

## Abnahmekriterien

- [x] Schema 2 mit `kind` (`prototype` oder `design-system`) und `design_system`; Fassung 1 liest sich weiter, eine ältere App liest Fassung 2 nur (S7).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · Fixtures beider Fassungen, ältere App lehnt Schreiben ab · manual
- [x] Neue Prototypen (ohne Quelle angelegt, aus der Ideation mit vorbelegter Wahl) bekommen den Standard; bestehende, als Prototyp geöffnete Dateien (Explorer, Clickdummy-Erkennung) und Dev-URLs bleiben ohne Verknüpfung, nie still der Standard (D11, D37).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · manual
- [x] Ein Designsystem ist ein Prototyp der Art `design-system` mit `preview.html` als Quelle und genau einer lokal zugeordneten Session (D9, N14).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · manual
- [x] `guidance_hash` deckt nur Leitlinien und Komponenten ab; Verknüpfen oder Wechseln setzt ihn nicht, nur Übernehmen mit Ergebnis und Ignorieren (D17, D28); eine Fassung der Ideation trägt den Hash der Leitlinien, nach denen sie entstand (D38).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · Verknüpfen ergibt „geändert“ · manual
- [x] `npm run check` grün, `npm run quality:change` ohne neuen Befund.
  - Beleg: ci · CI grün auf PR #123, Lauf 50446215072 (Unit-Tests 3/3, ESLint, Coverage und fallow, E2E Linux mit allen Stufen, Windows, macOS) · 47a9600bc
  - Prüfung: standard · beide grün · manual

## Comments
- 2026-12-18: Gebaut in Welle 2 (85bf05d95, 9a0092f12, e58bb7640), Prüfung am Ende. Offen für 05: Ribbon-Zähler (`use-ribbon-counts.ts`) zählt Designsystem-Dateien noch als Prototypen.
- 2026-12-18: Ende des Laufs (implement-feature), Stand 1b68713d6. Ergebnisse, je Schritt einzeln, weil `npm run check` als Ganzes auf diesem Rechner (7 GB) am Speicher scheitert: `npm ls` und `format:check` grün; `npm test` 1870 Dateien, 18222 bestanden, 27 übersprungen (mit Lint-Regeln und Abdeckung); Typen (Hauptprozess, Oberfläche, E2E, scripts) grün; oxlint grün; ESLint auf den 161 geänderten Dateien grün (ganzes Repo braucht 6 GB, läuft in der CI); `build` und `budget` grün; `npm run quality` und `quality:change -- --base 2dacd0f12` ohne Befund; E2E fake 178 von 178 bestanden (zweimal, keine Flakes). Darum bleibt das Kriterium „`npm run check` grün“ offen, bis die CI den ganzen Lauf bestätigt. Drei Reviews (Spezifikation, Zusammenspiel, Standards) ohne P0; alle P1 behoben.

- 2026-12-19: Nacharbeit (alle offenen P2 und Lücken), Stand 77f485265. Neu: D37–D40 in spec.md; Anlegen ganz oder gar nicht, Löschen nur bekannter Dateien ohne Rekursion, Token-Block wartet bei ausstehendem Auftrag, tokens.css auch im Worktree, späte Antworten nach Umgebungswechsel verworfen, Übersichtsabschnitt, Tabtitel, E2E-Journey `17-produkte-im-studio-entwickeln/designsystem-am-prototyp`. Ergebnisse: `npm ls`, `format:check` grün; `npm test` 1872 Dateien, 18251 bestanden, 27 übersprungen; Typen (Hauptprozess, Oberfläche, E2E, scripts), oxlint, ESLint auf 172 geänderten Dateien, `build`, `budget`, `quality`, `quality:change -- --base 2dacd0f12` grün; E2E fake 179 von 179. Offen bleibt nur „`npm run check` grün“ als ein Lauf: braucht die CI (lokal 7 GB zu wenig). Bekannte Grenze: wechselt die Umgebung, bevor der Hauptprozess eine Anfrage annimmt, gilt sie der neuen Umgebung; die Oberfläche verwirft nur das späte Ergebnis.
