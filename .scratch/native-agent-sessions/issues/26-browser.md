---
stage: verify
---

# 26: M8 · Lokale Anwendung aus dem Chat öffnen und prüfen

**What to build:** Den laufenden Entwurf am selben Projekt in einer isolierten Browseransicht prüfen und Rückmeldungen an den Entwurf geben.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Lokalen Entwicklungsserver gezielt starten, Ausgabe und Adresse prüfen und nur selbst gestartete Prozesse beenden.
- [x] Lokale Vorschau navigieren, neu laden und in unterschiedlichen Fensterbreiten mit echten Eingaben prüfen. Konsole und Fehler sind zugänglich.
- [x] Element, Bildschirmaufnahme und ausgewählte Befunde bewusst an den richtigen Chat übergeben. Erneute Prüfung nach Änderungen ermöglichen und die Grenzen von Design Studio beachten.

## Comments

Der Chat öffnet den temporären Prüftab aus Studio über eine explizite lokale Freigabe. Die IPC-Prüfung mit Claude-Testkonto belegt die Fensterbindung und die einmalige Bildübernahme. Den echten Electron-Host mit einer lokalen Seite bei 375 × 600, Elementauswahl, Klick, Konsolenausgabe und PNG geprüft. Skriptstarts und Abbruch mit Test-PTY geprüft. Nur npm-Skripte der unterstützten Namen werden angeboten. Die Webseite ist isoliert, das bestätigte Skript läuft mit Benutzerrechten. Keine Live-Modellaufrufe und keine Paketprüfung.

Erster Lauf von `npm run check` im Schritt `npm test` mit vier fehlgeschlagenen Regeltests. Nach der Korrektur bestanden alle 28 gezielt erneut ausgeführten Tests.

```text
FAIL tests/lint/feste-texte.test.ts > kommt nur aus dem Katalog
NativePreview.vue:262: placeholder="http://localhost:3000"
NativePreviewServer.vue:30: npm run
FAIL tests/lint/gestaltung.test.ts > keine feste Farbe und keine feste Schrift außerhalb von styles/tokens.css
native-preview.css:77: font-family: monospace;
FAIL tests/lint/reichweite-der-shells.test.ts > nur die benannten Ansichten und Aktionen für Shells lesen ihren Store
+ "stores/native-handoff.ts"
FAIL tests/lint/ergebnisformen.test.ts > nennt die Abweichler vom Muster, die Liste schrumpft nur
+ "AutomationResult"
Tests  4 failed | 10552 passed | 40 skipped (10596)
```

Zweiter Lauf von `npm run check` mit 10 556 bestandenen und 40 übersprungenen Tests. Nach dem Build hielt `npm run quality` bei der Schichtgrenze des neu hinzugefügten IPC-Tests an.

```text
Boundary violations (3)
tests/unit/main/browser/chat-preview.test.ts:3 → src/main/ipc/routes/native.ts (test-main → ipc)
tests/unit/main/browser/chat-preview.test.ts:4 → src/main/ipc/routes/browser.ts (test-main → ipc)
tests/unit/main/browser/chat-preview.test.ts:5 → tests/unit/main/ipc/routes/native-harness.ts (test-main → test-ipc)
```

Der Vertragstest liegt nun unter `tests/unit/main/ipc/routes/`. Den Start und die Bildausgabe im Webtest getrennt. Die erneute Qualitätsprüfung ergab keine Befunde.

Dritter Lauf von `npm run check` mit bestandenen Tests und Build. Der Browserfall für eine abgewiesene Adresse zählte bei der Abdeckung der Unit-Tests nicht mit.

```text
> fallow health
src/renderer/src/components/sessions/NativePreview.vue:50 rejectedAddress
1 Funktionen über einer Schwelle, Deckel 0
```

Die Prüfung der gesperrten Adresse und der deaktivierten Aufnahme ist zusätzlich als DOM-Test abgesichert.

Abschließend bestanden `npm run check` (10 558 Tests bestanden, 40 übersprungen) und `npm run quality:change -- --base ebb7f5191`. Der Änderungsbericht enthält unverbindliche CSS-Hinweise. Keine blockierenden Befunde.
