# 16: Erste und leere Zustände, lesbare Fehler

**Früher:** `feinschliff/11`

**What to build:** Wer Minimap zum ersten Mal öffnet, versteht in zwei Sätzen, was es tut, jeder leere Zustand sagt den nächsten Schritt, und kein Fehler zeigt Technik-Text. Befunde L7, L8, U3, U4, U18, U19.

1. **Startseite** (L8, U4): Logo, zwei Sätze („Minimap zeigt alle Sessions von Claude Code in einem Ordner. Öffne einen Ordner, um zu beginnen.“), dann der Knopf. „Umgebung“ einmal erklären oder im sichtbaren Text durch „Ordner“ ersetzen. Eine Wahl, überall gleich, im Glossar vermerkt.
2. **Leeres Raster** (L7, U4): „Noch keine Session in diesem Ordner. Starte hier eine, oder schicke eine laufende mit `/bg` in den Hintergrund.“
3. **Leerer Ordner** im Explorer: „Ordner ist leer“.
4. **Fehlertext** (U3): Eine Funktion in der Oberfläche macht aus einem abgelehnten IPC-Aufruf einen Satz: Vorsatz „Error invoking remote method '…': Error:“ weg, Fehler mit Art über den Katalog. Der lange Text liegt hinter „Details“. An allen Stellen mit `String(error)`: `TerminalPane.vue:294`, `stores/sessions.ts:51`, `StartPage.vue:64, 77`, `NewSessionDialog.vue:80, 84`, `ReadingView.vue:134`.
5. **„claude fehlt“** (U18): Befehl mit Knopf „Kopieren“. Unter Windows „in PowerShell“ statt „im Terminal“. Link zur Installations-Hilfe. `fix` bekommt eine Art (`install` oder `update`) statt des Vergleichs mit dem Wort „Installieren“ (A8).
6. **Fehlender Ordner** (U19): Karte auf der Startseite zeigt „Ordner nicht gefunden“ und „Aus der Liste entfernen“, statt beim Klick eine rohe Meldung zu öffnen. Entfernen einer Karte lässt sich kurz rückgängig machen.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] E2E: frisches Profil zeigt die Startseite mit Logo und Erklärung
- [x] E2E: leere Umgebung zeigt den Text, leerer Ordner im Explorer auch
- [x] Unit-Tests für die Fehler-Funktion: Vorsatz, Fehler mit Art, unbekannter Fehler
- [x] Suche im Quelltext der Oberfläche: kein `String(error)` und kein `error.message` mehr direkt in einem sichtbaren Text
- [x] E2E: Umgebung mit gelöschtem Ordner zeigt die Karte mit Hinweis, kein System-Dialog
- [x] Seite „claude fehlt“: Kopieren wirkt, Text nennt PowerShell unter Windows. Kein Vergleich mit einem Anzeigetext mehr im Code
- [x] Alle neuen Texte deutsch und englisch, Screenshots der vier Zustände unter `../technik/assets/feinschliff/`

## Comments

- **Wahl Ordner/Umgebung:** Im sichtbaren Text heißt es überall „Ordner“ (englisch „folder“), im Glossar vermerkt. „Umgebung“ bleibt für Code und Doku. Die Überschrift „Startseite“ bleibt; darunter Logo und die zwei Sätze.
- **Fehlertext:** `readableError` (`src/renderer/src/readable-error.ts`) nimmt den Vorsatz von Electron weg. Ein `Failed` aus dem Hauptprozess reist jetzt über den Router als markierte Meldung und kommt mit Art und Katalogtext an (`ipcError`/`readFailure` in `shared/failure.ts`). Ein langer oder mehrzeiliger Text zeigt die erste Zeile, der Rest steht unter „Details“ (`ErrorDetails.vue`). Ersetzt an allen genannten Stellen und zusätzlich in `RenameDialog.vue` und `stores/terminals.ts` (`unexpected(String(error))`).
- Suche: `preview/diagram.ts` gibt die Meldung des Diagramm-Parsers weiter (`error.message`). Das ist die Syntax-Meldung zum Diagramm des Nutzers, kein IPC-Fehler; bleibt so.
- **claude fehlt:** `fix` hat jetzt `kind: 'install' | 'update'` (A8). Der Text kommt aus einer Tabelle je Plattform („im Terminal“ / „in PowerShell“), kein Zweig und keine Datei unter `adapters/platform/` geändert; macOS nicht geprüft. Der Link „Hilfe zur Installation“ zeigt auf https://code.claude.com/docs/en/setup; im E2E nur das Ziel geprüft, nicht geöffnet. Weil eine gelungene Prüfung bis zum Ende der App gilt, ist der E2E-Fall der erste des Laufs: Das Testprofil beginnt ohne `claude` (Datei `claude-fehlt`).
- **Fehlender Ordner:** Die Liste markiert Einträge ohne Ordner (`missing`). Klickt man eine Karte, deren Ordner inzwischen fehlt, wird sie zur Hinweiskarte, ohne System-Dialog. Wählt man einen fehlenden Ordner im Datei-Dialog, kommt weiter die Meldung (E2E „lässt die Startseite bei Abbruch und Fehler offen“). „Rückgängig“ steht 8 Sekunden nach jedem Entfernen und stellt den Eintrag mit seiner alten Zeit wieder her.
- Nebenbei: Die Karte ohne Übersicht zeigte „– Sessions“; jetzt nur die Zeit.
- Screenshots: `../technik/assets/feinschliff/11-zustaende/` (Startseite, claude fehlt, Ordner fehlt, leerer Ordner). Nur mit dem nachgebauten `claude` geprüft.

