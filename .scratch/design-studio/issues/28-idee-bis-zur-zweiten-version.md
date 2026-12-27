---
stage: verify
---

# 28: Erster User Flow im Produktstudio – von der Idee zur zweiten spielbaren Version

**What to build:** Mit einer frei formulierten Feature-Idee einen Clickdummy und auf Wunsch parallel die Feature-Recherche starten. Die Person probiert den Entwurf im Studio aus, gibt Feedback und erlebt die Änderung direkt in einer neuen Version.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eine Idee in eigenen Worten und ein Start genügen. Kein vorbereiteter Actor, kein Board, keine Spezifikation und keine Codeeingabe sind nötig.
- [x] Die Person kann die Feature-Recherche beim Start ein- oder ausschalten. Ihr Stand ist als Wort sichtbar. Eine laufende oder fehlgeschlagene Recherche blockiert weder den ersten Entwurf noch die nächste Runde.
- [x] Das Studio öffnet den zur Idee erzeugten Clickdummy zum Ausprobieren. Die zentrale Handlung hat eine sichtbare Wirkung. Auch eine Idee außerhalb der vorbereiteten Beispiele funktioniert.
- [x] Die Person kann am aktuellen Stand Feedback in eigenen Worten geben. Eine Erkenntnis aus der Recherche kann in die nächste Runde einfließen. Die Ausgangsversion bleibt erhalten.
- [x] Die nächste Version lässt sich direkt ausprobieren. Beim Beispiel „Datei verlassen“ fragt v1 nach. Nach „Bitte ohne Rückfrage wechseln und den Entwurf behalten“ wechselt v2 direkt und zeigt bei Rückkehr den erhaltenen Text.
- [x] Im Verlauf sind Ausgangsversion, Feedback und Ergebnis zusammen auffindbar. Beide Versionen lassen sich wieder öffnen und unabhängig voneinander ausprobieren.
- [x] Bei Abbruch oder Fehler bleibt der letzte spielbare Stand mit dem eingegebenen Feedback verfügbar. Ein erneuter Versuch ist möglich.

## Comments

Am 15.12.2026 als erster umzusetzender User Flow des Produktstudios priorisiert. [Entscheidung P1](../spec.md) · [Zielbild](../../../docs/produktstudio.md) · [Klickweg](../prototype/produktstudio/README.md)

Der Clickdummy simuliert drei Muster. Für die Abnahme zählt die tatsächlich geänderte Interaktion. Im ersten Durchlauf die Zeit bis zur ersten eigenen Handlung und vom Feedback bis zum geänderten Verhalten getrennt erfassen.

### Umsetzung und Prüfung am 15.12.2026

Der Einstieg liegt unter **Studio → Idee ausprobieren**. Die Erzeugung und die optionale KI-Recherche verwenden getrennte Lesesessions. Die Recherche prüft Annahmen mit Bezug zu verfügbaren Projekttexten. Sie erstellt kein vollständiges Discovery-Dossier. [Ablauf und Ablage](../../../docs/produktstudio.md#in-der-app-ausprobieren).

- Der erste Lauf von `npm run check` scheiterte beim Vertragsmanifest. Ausgabe aus `tests/unit/main/ipc/contract-manifest.test.ts` in sieben Fällen: `Manifest für ideation.generate: RegExp flags are not supported by JSON Schema.` Das ASCII-Pfadmuster kommt jetzt ohne Flag aus. Der gezielte Wiederholungslauf bestand alle sieben Fälle.
- `npm run quality:change` gegen das lokale `main` (abb81a62a) meldete `complexity: 332 findings · duplication: 1 clone group · diff risk: 3 findings · 2646 changed files`. Der Stand vor Ticket 28 enthält bereits den identischen Block in GitDiffPane und GitRemoteBranchesPane. Gegen die tatsächliche PR-Basis `origin/main` und gegen den Ticketstart `877197a16` bestanden die Änderungsprüfungen.
- 73 gezielte Tests, Build und Einstiegslimit bestanden. Dev-App bei 1030 und 1280 Pixeln mit eigenem Testordner geprüft. Die lokale Electron-Suite lief in vier Teilen. Drei Zwischenablagefälle schlugen mit parallelen Fenstern fehl. Im erneuten Lauf der Dateien 01, 02, 11 und 71 bestanden alle 19 Fälle. Die sieben WebKit-Fälle der nativen Vorschau bestanden lokal dreimal nach einem Zeitlimit in der CI.
- Fall 71 mit Ersatz-CLI und echter Studio-Ansicht. Erster Lauf bis zur Rückfrage 4.346 ms, erster erfolgreicher Durchlauf des zweiten Schritts bis zur Rückkehr 4.235 ms. Im letzten gemeinsamen Lauf 4.324 ms und 4.362 ms. Die Modellqualität und die Dauer mit einem echten Anbieter sind offen.

### Zweiter Gesamtcheck nach der Korrektur

Bei `fd3c3e36c` bestand der Schemaexport. Der zweite lokale Lauf von `npm run check` kam durch Format, Typprüfung und Lint. Die Teststufe meldete in der Agent Inbox:

```text
tests/unit/main/agent-inbox/claims.test.ts:132:3
TestTimeoutError: Test timed out in 5000ms.
tests/unit/main/agent-inbox/claims.test.ts:145:3
TestTimeoutError: Test timed out in 5000ms.
Tests  2 failed | 13323 passed | 40 skipped (13365)
```

Separat mit einem Worker bestanden alle 14 Tests dieser Datei. In der [Windows-CI](https://github.com/MichaelKayos/Minimap/actions/runs/49440537615/job/152188713572) und der [macOS-CI mit Node 26](https://github.com/MichaelKayos/Minimap/actions/runs/49440537615/job/152188713052) bestanden die ausgeführten Unit-Tests. Die Qualitätsprüfung meldete anschließend:

```text
src/renderer/src/components/git-bar/GitDiffPane.vue:35-39
src/renderer/src/components/git-bar/GitRemoteBranchesPane.vue:36-41
dup:83adb8af
src/renderer/src/components/frame/EnvironmentView.vue:224 <template>
1 Funktionen über einer Schwelle, Deckel 0
```

Die drei Dateien sind gegenüber der PR-Basis unverändert. Wie vereinbart bleibt die Behebung außerhalb von Ticket 28. Ohne grünen Gesamtcheck bleiben die Kriterien offen und das Ticket in der bisherigen Spalte.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Zusätzliche lokale Probe außerhalb des Clickdummys mit der Buch-Idee aus dem IPC-Test und einem Ersatzanbieter. Die generierte HTML-Datei in Chromium geöffnet, Klick auf „Lesen“ ergab „Gelesen“. Kein echter Anbieter, Modellqualität und Laufzeit bleiben manuell zu prüfen.
