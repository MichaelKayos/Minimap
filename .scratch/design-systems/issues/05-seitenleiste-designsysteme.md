---
stage: verify
---

# 05: Abschnitt „Designsysteme“ in der Seitenleiste

**What to build:** Einklappbarer Abschnitt über den Prototypen mit zweizeiligen Einträgen, „Standard“, Session, „n geändert“, Zuständen, „Alle anzeigen (n)“ und „Nicht eingerichtet“ (D13, D14, D31, D36); Entwurf `DesignSystemSection.vue` aus dem Clickdummy.

**Type:** task

**Blocked by:** 03, 04

**Status:** ready-for-agent

Bezug: [Spec](../spec.md), [Clickdummy](../prototype/design-systems/README.md).

## Abnahmekriterien

- [x] Zeilen wie im Clickdummy: Name mit „Standard“, darunter Session mit Statuswort, „n geändert“, „Tokens ungültig“ (Grund im Tooltip), „Im Worktree geändert“, „→ Datei“; Zahl der Prototypen im Tooltip (D36).
  - Beleg: live · `npm run live` mit Beispielprojekt, Ansicht über CDP auf 1280, 1030 und 700 px gestellt, Seitenleiste 252 px, mit dem Clickdummy verglichen · 77f485265
  - Prüfung: standard · Bilder bei 1280 und 700 px · studio
- [x] Einklappen je Ordner gemerkt; ab sieben Einträgen nur Standard, offenes und auffälliges, dazu „Alle anzeigen (n)“; Standard zuerst, dann nach Namen (D31).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · Auswahl der sichtbaren Einträge · manual
- [x] Menü je Eintrag (Öffnen, „Standard für neue Prototypen“, Duplizieren, Löschen; Löschen am Standard gesperrt mit Grund) über ⋯, Rechtsklick und Umschalt+F10 (D14, D15).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · Tastaturweg · studio
- [x] Die Studio-Übersicht (ohne offenen Tab) zeigt denselben Abschnitt, kompakt und immer aufgeklappt (D14, D39).
  - Beleg: test · tests/unit/renderer/src/components/browser/StudioView.overview.test.ts (5 Fälle); live bei 1280 px gesehen · 77f485265
  - Prüfung: test · `StudioView.overview.test.ts` · studio
- [x] Vorhandene `DESIGN.md` erscheinen unter „Nicht eingerichtet“ mit „Einrichten …“ (D13).
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: test · erfüllt wie beschrieben · manual
- [x] Texte aus dem Katalog (de, en); Status immer als Wort.
  - Beleg: test · Unit-, Komponenten- und Routentests des Bereichs (Spezifikationsreview mit Datei:Zeile); npm test 1870 Dateien, 18222 bestanden · 1b68713d6
  - Prüfung: review · erfüllt wie beschrieben · manual
- [x] `npm run check` grün, `npm run quality:change` ohne neuen Befund.
  - Beleg: ci · CI grün auf PR #123, Lauf 50446215072 (Unit-Tests 3/3, ESLint, Coverage und fallow, E2E Linux mit allen Stufen, Windows, macOS) · 47a9600bc
  - Prüfung: standard · beide grün · manual

## Comments
- 2026-12-18: Gebaut in Welle 3 (df9b9f01d, 61273852b, 064365c64, b3254c450), Prüfung am Ende. Ab sieben Einträgen genau nach D31 (Standard, offen, auffällig), ohne Auffüllen wie im Clickdummy. Bilder bei 1280/700 px stehen noch aus.
- 2026-12-18: Ende des Laufs (implement-feature), Stand 1b68713d6. Ergebnisse, je Schritt einzeln, weil `npm run check` als Ganzes auf diesem Rechner (7 GB) am Speicher scheitert: `npm ls` und `format:check` grün; `npm test` 1870 Dateien, 18222 bestanden, 27 übersprungen (mit Lint-Regeln und Abdeckung); Typen (Hauptprozess, Oberfläche, E2E, scripts) grün; oxlint grün; ESLint auf den 161 geänderten Dateien grün (ganzes Repo braucht 6 GB, läuft in der CI); `build` und `budget` grün; `npm run quality` und `quality:change -- --base 2dacd0f12` ohne Befund; E2E fake 178 von 178 bestanden (zweimal, keine Flakes). Darum bleibt das Kriterium „`npm run check` grün“ offen, bis die CI den ganzen Lauf bestätigt. Drei Reviews (Spezifikation, Zusammenspiel, Standards) ohne P0; alle P1 behoben.

- 2026-12-18: Das Bild-Kriterium bleibt offen: In der echten App (`npm run live`, Beispielprojekt) bei etwa 1200 px Fensterbreite gesehen und mit dem Clickdummy verglichen, nicht bei den genannten Breiten. Bitte bei 1280/1030/700 px (Seitenleiste 252 px) von Hand prüfen.
- 2026-12-19: Nacharbeit (alle offenen P2 und Lücken), Stand 77f485265. Neu: D37–D40 in spec.md; Anlegen ganz oder gar nicht, Löschen nur bekannter Dateien ohne Rekursion, Token-Block wartet bei ausstehendem Auftrag, tokens.css auch im Worktree, späte Antworten nach Umgebungswechsel verworfen, Übersichtsabschnitt, Tabtitel, E2E-Journey `17-produkte-im-studio-entwickeln/designsystem-am-prototyp`. Ergebnisse: `npm ls`, `format:check` grün; `npm test` 1872 Dateien, 18251 bestanden, 27 übersprungen; Typen (Hauptprozess, Oberfläche, E2E, scripts), oxlint, ESLint auf 172 geänderten Dateien, `build`, `budget`, `quality`, `quality:change -- --base 2dacd0f12` grün; E2E fake 179 von 179. Offen bleibt nur „`npm run check` grün“ als ein Lauf: braucht die CI (lokal 7 GB zu wenig). Bekannte Grenze: wechselt die Umgebung, bevor der Hauptprozess eine Anfrage annimmt, gilt sie der neuen Umgebung; die Oberfläche verwirft nur das späte Ergebnis.
