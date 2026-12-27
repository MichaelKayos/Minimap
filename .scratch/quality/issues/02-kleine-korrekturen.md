# 02: Kleine Korrekturen, unabhängig vom Rest (Arbeitspaket 0.6)

**Früher:** `technik/11`, davor `architektur/07`

**What to build:** Vier Korrekturen, die an keinem Umbau hängen. Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.6, und die Befunde D3, D7, D8 und F im [Review](../../../docs/review/review.md).

- Menü ohne `role: 'appMenu'` unter Windows und einheitlich deutsch (D3).
- Eine unbekannte Plattform endet mit klarer Meldung, statt still die macOS-Variante zu bekommen (D7).
- `webPreferences` nennt `sandbox`, `contextIsolation` und `nodeIntegration` ausdrücklich. Alle Rechte-Anfragen der Oberfläche werden abgelehnt (F).
- Der Kopf des Glossars sagt nicht mehr „macOS now, Windows later“ (D8).

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Menü: unter Windows ohne `appMenu`, alle Einträge deutsch; dazu ein Test oder eine Zeile in der Windows-Checkliste (6.1)
- [x] Unbekannte Plattform endet mit klarer Meldung; dazu ein Test oder eine Zeile in der Windows-Checkliste
- [x] `webPreferences` ausdrücklich gesetzt und alle Rechte-Anfragen abgelehnt; dazu ein Test oder eine Zeile in der Windows-Checkliste
- [x] Kopf von `GLOSSARY.md` nennt macOS und Windows

## Comments

- Die Windows-Checkliste (6.1) gibt es noch nicht als Datei. Wer hier eine Zeile braucht, legt die Datei an.
- **Umgesetzt (3. Dezember 2026).** Alle vier Punkte haben Tests, eine Checkliste war nicht nötig.
- **Menü:** neu `menu-template.ts`, rein und getestet (`menu-template.test.ts`). Oben „Datei, Bearbeiten, Darstellung, Diagnose, Fenster“, unter macOS davor das App-Menü „Minimap“. Unter Windows steht „Beenden“ im Menü „Datei“. Die Standard-Einträge kommen weiter über ihre `role` (Kurzbefehle und Verhalten von Electron), nur mit deutschem Namen. Dafür bekam `Platform` ein Feld `id`, damit kein neues `process.platform` außerhalb von `app/` entsteht. Zwei E2E-Hilfen suchten das Menü „File“ und suchen jetzt „Datei“.
- **Plattform:** `platformFor(id)` wirft für alles außer `win32` und `darwin`: „Minimap läuft nur unter macOS und Windows, nicht unter „linux“.“ Beim Start zeigt Electron das als Fehlerdialog und `main.log` hält es fest.
- **Rechte:** `webPreferences` nennt `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false` (die Standardwerte, jetzt ausdrücklich). Ein Handler lehnt jede Rechte-Anfrage ab.
- **Abweichung, geprüft:** Eine Ausnahme ist nötig: `clipboard-sanitized-write`. Die Knöpfe „Kopieren“ (`TakeOverHint.vue`, `NewSessionView.vue`) nutzen `navigator.clipboard.writeText`; mit wirklich allen Anfragen abgelehnt meldete der E2E-Test nach einem echten Klick „Write permission denied“. Lesen der Zwischenablage (`clipboard-read`) bleibt verboten.
- **Geprüft:** Unit-Tests für Menü (7), Plattform (3), Rechte (1). Neuer E2E-Fall „hat ein deutsches Menü, feste Rechte und lässt nur das Kopieren zu“: Menünamen, `getLastWebPreferences()`, `Notification.requestPermission()` ergibt `denied`, Kopieren nach Klick kommt in der Zwischenablage an. `npm run typecheck`, `npm run lint` grün; `npm test` 431 bestanden, 11 übersprungen, `file-list.test.ts` wie zuvor `EPERM: symlink`; `npm run test:e2e` 50 bestanden, 1 rot („speichert eine Diagnoseaufzeichnung …“, wie vor diesem Branch). Unter macOS nicht geprüft.
