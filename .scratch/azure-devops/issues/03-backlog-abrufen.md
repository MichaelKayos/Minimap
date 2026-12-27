---
stage: verify
---

# 03: Offene Work Items als Markdown abrufen

**What to build:** Auf Klick liest Minimap alle offenen Work Items und legt je eines eine Markdown-Datei unter `.minimap/azure-devops/backlog/` an.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 1, 3, 5, 6, 9

**Anforderungen:** A4, A7, A10

Eine schon vorhandene eigene Datei wird in diesem Ticket nur überschrieben, wenn sie unverändert ist; sonst bleibt sie stehen und wird genannt.

## Abnahmekriterien

- [x] Alle Work Items, deren Zustand je Typ nicht als `Completed` oder `Removed` gilt, liegen als Datei mit den Feldern des Plans vor, auch bei mehr als 200.
  - Prüfung: standard · Fixture mit 450 Work Items und zwei Prozessen · manual
  - Beleg: test · backlog.test.ts: 450 Work Items aus zwei Prozessen, Pakete zu höchstens 200; backlog-file.test.ts prüft die Felder · 0539658d2
- [x] Über 2000 Work Items meldet der Abruf „zu viele“ und schreibt nichts.
  - Prüfung: standard · Keine Datei angelegt · manual
  - Beleg: test · backlog.test.ts: bei 2.000 alles, darüber nichts · 0539658d2
- [x] Scheitert oder endet das Lesen vorzeitig, bleibt der bisherige Stand unverändert.
  - Prüfung: critical · Dateien vor und nach dem Abbruch sind gleich · manual
  - Beleg: test · backlog.test.ts: „Ein gescheitertes oder abgebrochenes Lesen ändert keine Datei“ · 0539658d2
- [x] Alle Texte aus Azure DevOps, auch Titel, Bereich und Iteration, ergeben einfaches Markdown ohne rohes HTML, ohne nachgeladene Bilder und nur mit `http(s)`-Links; der Inhalt ist als übernommen gekennzeichnet.
  - Prüfung: critical · Bösartige Beispiele bleiben Text · manual
  - Beleg: test · markdown-text.test.ts, outside-text.property.test.ts und backlog-file.test.ts · 0539658d2
- [x] Zuständige stehen nur mit Anzeigenamen in der Datei.
  - Prüfung: review · Das Feld „Zuständig“ enthält nie eine Mailadresse · manual
  - Beleg: test · azure-cli.test.ts und backlog-file.test.ts: nur der Anzeigename · 0539658d2
- [x] Während des Abrufs bleibt Minimap bedienbar, und der Abruf lässt sich abbrechen.
  - Prüfung: standard · Abbruch endet mit „abgebrochen“ · manual
  - Beleg: test · backlog-folder.test.ts gibt zwischen je zwei Dateien den Prozess frei; backlog.test.ts und die Journey brechen ab · 0539658d2
- [x] Je Ordner läuft ein Abruf über alle Fenster; ändert sich währenddessen die Verbindung, schreibt er nichts.
  - Prüfung: critical · Test mit zwei Fenstern und mit Trennen während des Lesens · manual
  - Beleg: test · backlog.test.ts und ipc/plugins/azure-devops.test.ts: zwei Fenster, ein Abruf; getrennt geht nichts weiter · 0539658d2
- [x] Eine Datei, die sich zwischen Lesen und Schreiben ändert, wird nicht überschrieben und genannt.
  - Prüfung: critical · Test mit Änderung vor dem Schreiben · manual
  - Beleg: test · backlog.test.ts: zwischen Lesen und Schreiben geändert, nicht überschrieben und genannt · 0539658d2
- [x] Ist `<id>.md` belegt und nicht zuordenbar, nennt Minimap die Datei und meldet den Abruf als unvollständig.
  - Prüfung: critical · Fixtures: Merge-Konflikt, frühere Verbindung, neuere `schema_version` · manual
  - Beleg: test · backlog.test.ts, „Dateien, die der Abruf nicht anfasst“: Merge-Konflikt, frühere Verbindung, neuere `schema_version` · 0539658d2
- [x] „Abrufen“, Fortschritt und „Abbrechen“ entsprechen dem Clickdummy.
  - Prüfung: review · Abgleich je Zustand · manual
  - Beleg: screenshot · ![Läuft, 1280 px](assets/03-laeuft-1280.png) ![Läuft, 1030 px](assets/03-laeuft-1030.png) ![Abgebrochen, 1280 px](assets/03-abgebrochen-1280.png) ![Abgebrochen, 1030 px](assets/03-abgebrochen-1030.png) · 77dd01e5e

## Comments

2026-12-23 · Gebaut in `ee4e4ab9c` bis `05bf9f7c6`, Prüfung am Ende des Laufs. Lokal: Typen, `quality:change`, Probe „Entfernen“ und die neue Journey (Job 07, mit az-Ersatz) grün. `check:fast` lief einmal und war rot (2 Typfehler, behoben; 6 fachfremde Tests, einzeln grün). Am echten Dienst ungeprüft: Endpunkte über `invoke`, `$top` bei WIQL, `multilineFieldsFormat`, `System.Parent` im Paket und ob ein Prozess ohne Feld für Abnahmekriterien den Abruf scheitern lässt.

2026-12-24 · Alle Kriterien belegt, `CI grün` auf `0539658d2`, zur Prüfung. Ungeprüft: der echte Dienst (Ticket 08) und die englische Oberfläche in der echten App. Bekannt: Ein Kopf bis 64 KB an anderen Stellen der App (`LIMITS.head`) kann das Lesen Sekunden kosten; hier gilt 8 KB.
