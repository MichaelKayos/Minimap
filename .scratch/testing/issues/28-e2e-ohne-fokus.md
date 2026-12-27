---
stage: verify
---

# 28: E2E nimmt dem Entwickler nicht den Fokus

**Früher:** `technik/162`

**What to build:** Die Fenster der E2E-Läufe erscheinen nicht auf dem Bildschirm des Entwicklers und nehmen ihm nicht den Fokus; unter Linux läuft `npm run test:e2e` ohne sichtbares Fenster.

**Type:** task

**Blocked by:** quality/32

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 0.8. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 8.3. **Was:** Prüfen, ob die Fenster der E2E-Läufe auf dem Bildschirm des Entwicklers erscheinen und den Fokus nehmen; wenn ja, unter Linux über `xvfb` (der Läufer kann es schon) und sonst ohne Aktivieren starten, soweit die Fälle das zulassen.

## Abnahmekriterien

- [x] Im Ticket steht je System, was heute geschieht; unter Linux läuft `npm run test:e2e` ohne sichtbares Fenster.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
- 2026-12-09, umgesetzt (Kriterium nicht abgehakt, Status unverändert).

  **Befund je System**
  - Linux (selbst geprüft, Rechner mit Desktop, `DISPLAY=:0`, kein Wayland): Der Läufer `tests/e2e/run.mjs` startete jede Stufe schon unter `xvfb-run -a` (`20`), wenn es im `PATH` liegt; dann erscheint kein Fenster und der Fokus bleibt unberührt. Fehlte `xvfb-run`, lief er aber still auf dem echten Bildschirm (nur eine Zeile im Protokoll), mit sichtbaren Fenstern, die dem Entwickler den Fokus nehmen.
  - macOS und Windows (aus Code und CI abgeleitet, nicht gemessen): Der Hauptprozess zeigt jedes Fenster mit Vorgabewerten von Electron (`new BrowserWindow` ohne `show: false`, `src/main/windows/windows.ts`, `createWindow`); das Gerüst ruft zudem `bringToFront()` (`tests/e2e/support/harness.mjs`, `launch` und `switchTo`). Fenster erscheinen also sichtbar und werden aktiv. Auf den Runnern von GitHub (`electron-e2e.yml`: `macos-15`, `windows-2025`) stört das niemanden; auf dem Rechner eines Entwicklers unter macOS oder Windows nimmt der Lauf den Fokus.

  **Änderung**
  - `tests/e2e/run.mjs`: Unter Linux ohne `xvfb-run` bricht der Lauf mit Exit 1 und Anleitung ab (`sudo apt install xvfb`, Fedora-Paket, und der Ausweg `MINIMAP_E2E_DISPLAY=host`). `MINIMAP_E2E_DISPLAY=host` läuft bewusst sichtbar, etwa zum Zusehen oder Debuggen.
  - `docs/electron-testing.md`: Verhalten und Umgebungsvariable beschrieben.
  - Nicht geändert (macOS/Windows): Kein `showInactive` o. Ä. Begründung: Viele Fälle brauchen echten Fensterfokus (Tastatur, `focusedPage` für die Zwischenablage, `switchTo` mit `bringToFront`, Fokus-Rückgabe nach Esc); ein inaktives Fenster würde sie kippen, und das lässt sich unter Linux nicht prüfen (nur CI als Beleg). Ein Eingriff am Produktcode im E2E-Modus wäre ohne Messung auf einem Mac oder Windows-Rechner ein Risiko. Offen: Wer unter macOS/Windows entwickelt, müsste den Lauf in eine eigene Sitzung (zweiter Benutzer, virtueller Desktop) legen.

  **E2E-Lauf** (Linux, unter `xvfb-run`, je allein): Stufe fake 102 grün, 1 rot (`05-raster-und-terminal:424`, „weniger Bewegung“: „Überblenden .host“), 6 übersprungen, 5 min 16 s. Die rote Probe scheitert reproduzierbar auch mit `MINIMAP_E2E_DISPLAY=host` auf diesem Rechner; sie hat also nichts mit xvfb oder dieser Änderung zu tun (nicht weiter verfolgt). Danach einzeln: real 3 grün (1 übersprungen), sprache 1 grün, englisch 1 grün. Der Lauf in einem Zug brach nach der Stufe fake ab, weil sie rot war.
- 2026-12-09, Koordinator: Der rote Fall `05-raster-und-terminal:424` kam aus quality/33 (globale Regel mit `0.01ms` statt `0s`), behoben in 2da0da89; einzeln wieder grün. Mit der Änderung an `run.mjs` hat er nichts zu tun.
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
