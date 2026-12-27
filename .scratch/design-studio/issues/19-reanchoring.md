---
stage: verify
studio: "studio:assignTarget"
---

# 19: Markierungen nach Änderungen wiederfinden

**What to build:** Elementziele nach Reload und HMR neu bestimmen, mit den Schwellen und Regeln aus Spike 05; Mehrdeutiges und Vorschläge zeigen und Neuzuordnung als neue Revision speichern (S3, S11).

**Type:** task

**Blocked by:** 05, 15

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S3, S11), [Konzept](../specs/design-studio.md) §7, [Spike 05](../research/spikes/05-anker-korpus.md) „Algorithmus“ und „Folgen für Ticket 19“; Korpus `fixtures/design-studio/kundenportal/` mit `expected.json`.

## Abnahmekriterien

- [x] Gewichte wie §7: Projektschlüssel 80, Rolle und Name 25, semantische Vorfahren 20, kurzer Selektor 15, Geometrie 5 (0 bei anderem Viewport oder unsichtbarem Element); Summe 0–100; eindeutiger Schlüssel auf passender Elementart mindestens 95.
- [x] Entscheidung: automatisch bei Punktzahl ≥ 90 und Abstand zum Zweiten ≥ 30; sonst ab 45 „Vorschlag“, oder „mehrdeutig“, wenn auch der Zweite ≥ 45 liegt und der Abstand < 30 ist; darunter „Ziel fehlt“ (S3).
- [ ] Namenswiderspruch: heißt der Schlüsselträger anders (Ähnlichkeit < 0,5) und trägt ein anderer Kandidat Rolle und Namen des Ankers (≥ 0,9), zählt der Schlüssel 40 und der Kandidat wird nie automatisch (S3).
- [x] Schlüsselkonflikt: ein Kandidat mit anderem Schlüssel bekommt −40, solange ≥ 50 % der aufgenommenen Schlüssel der Seite noch vorhanden sind (S3, S11).
- [x] Doppelter Schlüssel und Schlüssel auf artfremdem Element werden nie automatisch; landen zwei automatische Treffer auf demselben Element, werden beide „mehrdeutig“ (S11).
- [x] Ein Anker ohne Projektschlüssel wird nie automatisch zugeordnet, auch nicht auf der unveränderten Seite; er erscheint höchstens als „Vorschlag“, bis der Nutzer bestätigt (S3).
- [x] Abweichende kanonische Route (Hash-Route ohne Query) ergibt „Ziel fehlt“; offene Shadow Roots werden durchsucht, geschlossene Shadow Roots und Canvas ergeben `unsupported`.
- [ ] Korpus aus 05 erfüllt Q-04 als Test gegen die Electron-View (Rolle und Name aus dem AX-Baum) über alle 39 Fassungen und 468 Zellen: 0 falsche automatische Treffer, Q-04-Teilkorpus ≥ 90 % automatisch, Soll „mehrdeutig“ 3 / 3, Soll „fehlt“ 21 / 21, 0 falsche Vorschläge, Sicherheitsrand der automatischen Zuordnung ≥ 10 Punkte.
- [x] Gruppen zeigen den Zustand je Ziel als Wort.
- [x] Neuzuordnung erzeugt eine Revision; ein gesendeter Auftrag behält die alte.
- [ ] Ein vorhandenes, im Viewport unsichtbares Ziel (`display: none`) gilt als gefunden: Zielzeile „verborgen“, kein Marker bis es sichtbar ist (S13, Fassungen 20 und 21 des Korpus).

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Zahlen aus Spike 05 (Empfehlung 90 / 30 / 45, gelaufen in Edge 158, Rolle und Name dort aus DOM-Regeln). Nicht gedeckt vom Korpus: HMR und SPA-Routenwechsel, Iframes, Leistung bei großen Seiten (im Korpus unter 150 Kandidaten je Art). Offen: ob ein vorhandenes, aber unsichtbares Ziel (`display: none`, Fassungen 20 und 21) „Ziel gefunden“ heißen soll; im Spike gilt es als Vorschlag ohne Geometrie.
- 2026-12-12: Entscheidungen S12–S16 des Nutzers eingearbeitet.
- 2026-12-12: gebaut in Welle 6 (Branch feature/design-studio-19, Commits 164ec3948, 3b8467028, d5e893760, d6656fc1d, b63200d3d; Merge 118c30630), Prüfung am Ende. Korpus über Electron-Fakten: 0 falsche Automatik, 0 falsche Vorschläge, Q-04 100 %, mehrdeutig 3/3, fehlt 21/21. Offen: Sicherheitsrand Q-04-Seite nur 8,4 Punkte (Soll ≥ 10; Fassung 21, Zeilen ohne AX-Namen); HMR ohne neues Dokument sucht erst beim Einfrieren oder einer Änderung neu; kein Neu-Markieren für „Ziel fehlt“. Korrektur in 15: Pfad außen→innen. E2E geschrieben, nicht gelaufen.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: Test prüft nur das Flag; Wert 40 und Grenzen 0,5/0,9 ungeprüft; Q-04-Abstand nur 8,4 (Test prüft ≥ 8); E2E über den Korpus nie gelaufen; Fassungen 20/21: Ziel ohne Schlüssel bleibt Vorschlag, Zeile zeigt nicht „verborgen“.
