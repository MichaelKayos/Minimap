---
stage: verify
---

# 09: „Designsystem geändert“, Übernehmen und Ignorieren

**What to build:** Prototypen zeigen „Designsystem geändert“; „Übernehmen“ und „Auf alle übernehmen“ gehen als Auftrag mit Vorschau an die Sessions, „Ignorieren“ mit Rückgängig, „Wählen …“ wechselt das Designsystem (D11, D12, D17, D18, D27, D28, D30, D33).

**Type:** task

**Blocked by:** 04, 07

**Status:** ready-for-agent

Bezug: [Spec](../spec.md), [Clickdummy](../prototype/design-systems/README.md).

## Abnahmekriterien

- [x] Leiste am Prototyp: Designsystem mit „Wählen …“; bei Abweichung des Hashes „Designsystem geändert“ mit „Ignorieren“ und „Übernehmen“ (D17).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · studio
- [x] Übernehmen über eine Vorschau wie `StudioHandoffPreview`: senden, einreihen, fortsetzen und senden, ohne Session; danach Ergebniszeile; wartende Aufträge mit „Zurückhalten“; nach Neustart nie automatisch gesendet (D27, N5).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: review · Zustellung folgt der Studio-Warteschlange · studio
- [x] Auftragsdateien verknüpfter Prototypen enthalten die Verweiszeile „Designsystem: `<pfad>/DESIGN.md`, verbindlich“ (D12).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · manual
- [x] Ergebnis eines Übernehmen-Auftrags setzt den Hash; Ignorieren setzt ihn mit „Ignoriert · Rückgängig“ bis zum Verlassen des Tabs (D17, D30).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · manual
- [x] Wählen und Wechseln ersetzen den Token-Block, lassen den Prototyp auf „geändert“ (D28); „Designsystem wählen“ zeigt den aktuellen Wert vorgewählt.
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · studio
- [x] Ohne Session bleibt „geändert“ mit „Neue Session …“; „Auf alle übernehmen (n)“ zählt nur Prototypen mit Session (D27); Worktree sperrt nicht (D33).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · manual
- [x] `npm run check` grün, `npm run quality:change` ohne neuen Befund.
  - Beleg: ci · CI grün auf PR #123, Lauf 50446215072 (Unit-Tests 3/3, ESLint, Coverage und fallow, E2E Linux mit allen Stufen, Windows, macOS) · 47a9600bc
  - Prüfung: standard · beide grün · manual

## Comments
- 2026-12-18: Gebaut in Welle 5 (d3c659a28, ea8e4ea6c, 9f0102a15, 623a037b2, f8f3392a8), Prüfung am Ende. Entscheidungen des Schreibers: Ergebnis = Text unter „## Ergebnis“ oder Lauf `done`; Verweiszeile aus einem Worktree als relativer Pfad (S5 verbietet Maschinenpfade); Entfernen der Verknüpfung lässt den Token-Block in der Datei.
- 2026-12-18: Ende des Laufs (implement-feature), Stand 1b68713d6. Ergebnisse, je Schritt einzeln, weil `npm run check` als Ganzes auf diesem Rechner (7 GB) am Speicher scheitert: `npm ls` und `format:check` grün; `npm test` 1870 Dateien, 18222 bestanden, 27 übersprungen (mit Lint-Regeln und Abdeckung); Typen (Hauptprozess, Oberfläche, E2E, scripts) grün; oxlint grün; ESLint auf den 161 geänderten Dateien grün (ganzes Repo braucht 6 GB, läuft in der CI); `build` und `budget` grün; `npm run quality` und `quality:change -- --base 2dacd0f12` ohne Befund; E2E fake 178 von 178 bestanden (zweimal, keine Flakes). Darum bleibt das Kriterium „`npm run check` grün“ offen, bis die CI den ganzen Lauf bestätigt. Drei Reviews (Spezifikation, Zusammenspiel, Standards) ohne P0; alle P1 behoben.

- 2026-12-19: Nacharbeit (alle offenen P2 und Lücken), Stand 77f485265. Neu: D37–D40 in spec.md; Anlegen ganz oder gar nicht, Löschen nur bekannter Dateien ohne Rekursion, Token-Block wartet bei ausstehendem Auftrag, tokens.css auch im Worktree, späte Antworten nach Umgebungswechsel verworfen, Übersichtsabschnitt, Tabtitel, E2E-Journey `17-produkte-im-studio-entwickeln/designsystem-am-prototyp`. Ergebnisse: `npm ls`, `format:check` grün; `npm test` 1872 Dateien, 18251 bestanden, 27 übersprungen; Typen (Hauptprozess, Oberfläche, E2E, scripts), oxlint, ESLint auf 172 geänderten Dateien, `build`, `budget`, `quality`, `quality:change -- --base 2dacd0f12` grün; E2E fake 179 von 179. Offen bleibt nur „`npm run check` grün“ als ein Lauf: braucht die CI (lokal 7 GB zu wenig). Bekannte Grenze: wechselt die Umgebung, bevor der Hauptprozess eine Anfrage annimmt, gilt sie der neuen Umgebung; die Oberfläche verwirft nur das späte Ergebnis.
