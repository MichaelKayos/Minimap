---
stage: verify
---

# 27: M9 · Angefangene Arbeit zwischen Sessions fortsetzen

**What to build:** Aus eigenen und unterstützten vorhandenen Sessions gezielt weiterarbeiten, ohne zweimal in denselben Thread zu schreiben.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Im Chat vorhandene Verläufe wiederfinden, bei unterstützter Identität sicher fortsetzen und bei unklarer Bindung eine getrennte Übergabe anbieten.
- [x] Übergabe zwischen Chat und Terminal sowie zu einem anderen Anbieter mit sichtbarer Auswahl von Text, Dateien und Arbeitsordner. Rechte und Kontozugang bleiben getrennt.
- [x] Entwurf und Verknüpfung über Neustart, Verbindungsfehler und Kontowechsel erhalten. Für einen Zweig eine getrennte Arbeitskopie wählen können.

## Comments

Verlauf, Entwurf, Verknüpfungen, Kontowechsel, nicht eindeutige Starts und Arbeitsordner mit lokalen Daten geprüft. Native Ziele erhalten einen Entwurf. Die CLI startet erst nach Bestätigung mit ihrem eigenen Konto. Der Rückweg gilt für verknüpfte Terminals. Fremde Threads ohne sichere Zuordnung werden nicht automatisch übernommen. Keine Live-Modellaufrufe und keine Paketprüfung.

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
