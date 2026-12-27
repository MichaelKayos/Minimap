---
stage: verify
---

# 31: M8–M10 · Anbieter und Design Studio gemeinsam prüfen

**What to build:** Die Abläufe mit dem aktuellen Stand der Anbieterregistrierung und den Design-Studio-Schnittstellen abgleichen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Überschneidungen mit PR 41 und Design Studio prüfen und die Übergabepunkte dokumentieren.
- [x] Mit lokalen Testdaten für beide Anbieter die entscheidenden Abläufe einschließlich Abbruch, Wiederöffnung und abgelehntem Zugriff prüfen.
- [x] Browser-, Terminal- und Teamaktionen in breiten und schmalen Arbeitsbereichen prüfen. Nicht verifizierte Anbieterfunktionen kenntlich machen.

## Comments

[Integrationshinweise](../specs/studio-integration.md) mit Abgleich von #41 und [Rückmeldung an #36](https://github.com/MichaelKayos/Minimap/pull/36#issuecomment-7669466302). 86 Browserprüfungen in Chromium und WebKit, darunter Vorschau, Aufträge und Gegenprüfung. Terminalübergabe zusätzlich bei 380 px geprüft. Beim späteren Zusammenführen mit Studio sind Konflikte in den gemeinsam hinzugefügten Dateien aufzulösen. Kein Merge durchgeführt. Keine Live-Modellaufrufe und keine Paketprüfung.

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
