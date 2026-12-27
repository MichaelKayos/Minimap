# 09: macOS: Inhalt des Pakets, Entwicklung neben der installierten App

**Früher:** `infrastructure/06`, davor `technik/34`, davor `nachlauf/03`

**What to build:** Zwei Fragen aus der Review „Grenze zu macOS“, die nur auf einem Mac zu klären sind.

1. **Was im macOS-Paket liegt.** Ticket `05` hat unter Windows gemessen, dass eine Liste `win.files` die allgemeine ersetzt. Der Code von electron-builder 26.18.0 (`app-builder-lib/out/fileMatcher.js:251-253`) liest sich, als würden die Listen zusammengeführt. Stimmt die Messung, kommt mit `mac.files` (nur ein Ausschluss) das ganze Repository ins Paket. Prüfen mit `npm run install-app` und dem Inhalt von `app.asar`. Falls ja: `mac.files` bekommt die volle Liste wie `win.files` (unter beiden Lesarten harmlos).
2. **`npm run dev` neben der installierten App.** Seit der Sperre gegen eine zweite Instanz (Feinschliff 03) teilen Entwicklung und Paket dasselbe Profil (`Minimap`). Läuft die installierte App, endet `npm run dev` still mit Code 0. Entscheiden: eigenes Profil für `dev` (etwa `Minimap Dev`) oder ein Hinweis.
3. Die Lizenzen (`build/licenses`) kommen nur ins Windows-Paket; die Schrift steckt auch im macOS-Paket.

**Status:** ready-for-human — Luis prüft Punkt 1 auf einem Mac und entscheidet Punkt 2

- [ ] Inhalt des macOS-Pakets unter „Comments“, `mac.files` falls nötig angepasst
- [ ] Entscheidung zu `npm run dev` unter „Comments“, umgesetzt
- [ ] Lizenzen im macOS-Paket

## Comments
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
