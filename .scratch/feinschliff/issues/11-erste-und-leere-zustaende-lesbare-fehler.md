# 11: Erste und leere Zustände, lesbare Fehler

**What to build:** Wer Minimap zum ersten Mal öffnet, versteht in zwei Sätzen, was es tut, jeder leere Zustand sagt den nächsten Schritt, und kein Fehler zeigt Technik-Text. Befunde L7, L8, U3, U4, U18, U19.

1. **Startseite** (L8, U4): Logo, zwei Sätze („Minimap zeigt alle Sessions von Claude Code in einem Ordner. Öffne einen Ordner, um zu beginnen.“), dann der Knopf. „Umgebung“ einmal erklären oder im sichtbaren Text durch „Ordner“ ersetzen. Eine Wahl, überall gleich, im Glossar vermerkt.
2. **Leeres Raster** (L7, U4): „Noch keine Session in diesem Ordner. Starte hier eine, oder schicke eine laufende mit `/bg` in den Hintergrund.“
3. **Leerer Ordner** im Explorer: „Ordner ist leer“.
4. **Fehlertext** (U3): Eine Funktion in der Oberfläche macht aus einem abgelehnten IPC-Aufruf einen Satz: Vorsatz „Error invoking remote method '…': Error:“ weg, Fehler mit Art über den Katalog. Der lange Text liegt hinter „Details“. An allen Stellen mit `String(error)`: `TerminalPane.vue:294`, `stores/sessions.ts:51`, `StartPage.vue:64, 77`, `NewSessionDialog.vue:80, 84`, `ReadingView.vue:134`.
5. **„claude fehlt“** (U18): Befehl mit Knopf „Kopieren“. Unter Windows „in PowerShell“ statt „im Terminal“. Link zur Installations-Hilfe. `fix` bekommt eine Art (`install` oder `update`) statt des Vergleichs mit dem Wort „Installieren“ (A8).
6. **Fehlender Ordner** (U19): Karte auf der Startseite zeigt „Ordner nicht gefunden“ und „Aus der Liste entfernen“, statt beim Klick eine rohe Meldung zu öffnen. Entfernen einer Karte lässt sich kurz rückgängig machen.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] E2E: frisches Profil zeigt die Startseite mit Logo und Erklärung
- [ ] E2E: leere Umgebung zeigt den Text, leerer Ordner im Explorer auch
- [ ] Unit-Tests für die Fehler-Funktion: Vorsatz, Fehler mit Art, unbekannter Fehler
- [ ] Suche im Quelltext der Oberfläche: kein `String(error)` und kein `error.message` mehr direkt in einem sichtbaren Text
- [ ] E2E: Umgebung mit gelöschtem Ordner zeigt die Karte mit Hinweis, kein System-Dialog
- [ ] Seite „claude fehlt“: Kopieren wirkt, Text nennt PowerShell unter Windows. Kein Vergleich mit einem Anzeigetext mehr im Code
- [ ] Alle neuen Texte deutsch und englisch, Screenshots der vier Zustände unter `assets/`

## Comments

