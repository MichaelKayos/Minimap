---
stage: verify
---

# 02: Ordner mit einem Azure-DevOps-Projekt verbinden

**What to build:** Die abschaltbare Kern-Erweiterung verbindet einen Ordner mit einem Projekt, prüft den Zugang über az und trennt ihn wieder.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 4, 8, 9, 12, 16, 18

**Anforderungen:** A1, A2, A3, A7, A9, A11

## Abnahmekriterien

- [x] Die Erweiterung „Azure DevOps“ lässt sich ohne Neustart ab- und einschalten, und die Probe „Entfernen“ besteht.
  - Prüfung: standard · `npm run probe:remove -- azure-devops` ist grün · manual
  - Beleg: befehl · `npm run probe:remove -- azure-devops` grün auf `77dd01e5e`; ipc/plugins/azure-devops.test.ts schaltet ohne Neustart ab und ein · 77dd01e5e
- [x] Verbinden prüft das Projekt und schreibt erst dann `connection.json` mit Organisationsname und Projekt; Trennen löscht diese Datei und die Bestätigung auf diesem Rechner.
  - Prüfung: standard · Nach fehlgeschlagener Probe gibt es keine Datei · manual
  - Beleg: test · service.test.ts: Datei und Bestätigung erst nach der Prüfung, Trennen löscht beide · 0539658d2
- [x] Eine Adresse, ein fremder Host oder ein ungültiger Name als Organisation wird abgewiesen, auch aus Datei oder `origin`; az bekommt nur `https://dev.azure.com/<name>`.
  - Prüfung: critical · Kein az-Aufruf bei ungültigem Wert · manual
  - Beleg: test · azure-cli.test.ts: kein Aufruf mit Adresse oder ungültigem Namen; connection.test.ts und origin.test.ts bauen die Adresse nur aus dem Namen · 0539658d2
- [x] Eine aus dem Repository gekommene oder geänderte Verbindung löst ohne Bestätigung auf diesem Rechner keinen Aufruf aus.
  - Prüfung: critical · Kein az-Aufruf vor der Bestätigung · manual
  - Beleg: test · service.test.ts: aus dem Repository oder durch einen Pull geändert startet nichts ohne Bestätigung · 0539658d2
- [x] Der Port bietet nur die benannten lesenden Vorgänge; ein Test prüft die genauen Argumente jedes Aufrufs.
  - Prüfung: review · Kein schreibender Befehl und kein freier Aufruf · manual
  - Beleg: test · azure-cli.test.ts prüft die Vorgänge des Ports und ihre genauen Argumente; tests/lint/azure-client.test.ts hält az im Adapter · 0539658d2
- [x] Fehlendes az, fehlende Erweiterung, fehlende oder abgelaufene Anmeldung (401) und „nicht gefunden oder kein Recht“ stehen je als eigenes Wort da; Minimap installiert und meldet nichts an.
  - Prüfung: standard · Selbstinstallation ist im Prozess abgeschaltet · manual
  - Beleg: test · azure-cli.test.ts und refusal.test.ts: je Ursache ein Grund, Selbstinstallation aus · 0539658d2
- [x] az startet unter Windows, macOS und Linux ohne Shell, Umlaute bleiben erhalten, und Abbrechen oder Zeitgrenze beenden auch Kindprozesse.
  - Prüfung: review · Test mit einem az-Ersatz; unter Windows und macOS in der Plattform-Suite, `tests/unit/main/adapters/azure-cli/process.platform.test.ts`, mit dem Label `alle-systeme` · manual
- [x] Protokolle und Fehlertexte enthalten weder Token noch Umgebungsvariablen.
  - Prüfung: critical · Test mit gesetztem Beispielwert findet ihn nirgends · manual
  - Beleg: test · azure-cli.test.ts: weder Token noch Umgebung in Ergebnis oder Protokoll · 0539658d2
- [x] Ein Projektname, der mit `@` beginnt oder das Schema verletzt, wird abgewiesen, auch aus Datei oder `origin`; der Adapter lässt keinen Wert von außen durch, der mit `@` beginnt.
  - Prüfung: critical · Test mit `@pfad` auf eine vorhandene Datei: kein az-Aufruf · manual
  - Beleg: test · azure-cli.test.ts: kein Aufruf mit `@pfad` auf eine vorhandene Datei; connection.test.ts prüft das Schema · 0539658d2
- [x] Während der Prüfung steht „Verbindung wird geprüft“ mit „Abbrechen“ da; nach Abbruch oder Fehler gibt es weder Datei noch Bestätigung.
  - Prüfung: standard · Test mit verzögertem az-Ersatz · manual
  - Beleg: test · service.test.ts und AzureDevOpsPage.test.ts: Abbruch oder Fehler lässt weder Datei noch Bestätigung · 0539658d2
- [x] Die Seite „Azure DevOps“ steht im Ribbon und entspricht beim Verbinden und Trennen dem Clickdummy, per Tastatur bedienbar, auf Deutsch und Englisch.
  - Prüfung: review · Abgleich je Zustand · manual
  - Beleg: manuell · In der Dev-App unter Windows mit echtem az: Verbinden mit Rückfrage, Prüfung und Abbruch auf Englisch, Trennen auf Deutsch, Verbinden und Trennen per Tastatur
- [x] Eine unbestätigte Verbindung aus dem Repository lässt sich mit „Trennen“ verwerfen, ohne Aufruf an den Dienst (Entscheidung 25).
  - Prüfung: standard · Datei weg, kein az-Aufruf · manual
  - Beleg: test · service.test.ts und AzureDevOpsPage.laden.test.ts: „Trennen“ verwirft sie ohne Aufruf · 0539658d2

## Comments

2026-12-23 · Gebaut in `0f80643e0` bis `b74948dca`, Prüfung am Ende des Laufs. Lokal: Typen und `quality:change` grün, Probe „Entfernen“ grün. Der einzige volle `check:fast` war rot (69 Tests, Rechner unter Volllast); Ursachen behoben oder einzeln nachgeprüft, `plugin-area.test.ts` scheitert lokal an der Hook-Grenze von 10 s. Offen: Lauf auf macOS und Linux, Fehlertexte von az am echten Dienst.

2026-12-24 · Bleibt in dieser Spalte: Zwei Kriterien sind offen. Der Start von az auf macOS und Windows braucht einen CI-Lauf mit dem Label `alle-systeme`; die englische Seite beim Verbinden hat noch niemand in der echten App angesehen. Übriges belegt, `CI grün` auf `0539658d2`. Offen außerhalb dieser Änderung: `win32-command.ts` hat noch ein eigenes `killTree` mit `taskkill` über den PATH.

2026-12-25 · Seite in der Dev-App angesehen (`c92a2e390`). Offen bleibt der Start von az auf macOS und Windows in der CI mit dem Label `alle-systeme`; das läuft erst, wenn der PR kein Entwurf mehr ist.

2026-12-25 · Erster Lauf auf allen Systemen, [51804306099](https://github.com/MichaelKayos/Minimap/actions/runs/51804306099) auf `a60a712ec`: Die Journey „Backlog aus Azure DevOps abrufen“ ist unter macOS und Windows grün, der Start von az ist damit belegt. Umlaute, Abbruch und Zeitgrenze liefen dort noch nicht mit; diese Tests stehen jetzt in der Plattform-Suite, der nächste Lauf ist der Beleg. Rot war unter macOS nur `erweiterungen-vertrauen.e2e.mjs`, bekannt aus dem Nachtlauf auf `main` (Issue 366).

2026-12-25 · Letztes Kriterium belegt, `27075a6f9`: `process.platform.test.ts` (Umlaute und Sonderzeichen, Abbruch, Zeitgrenze samt Kindprozess) ist unter macOS und Windows grün ([Lauf 51808791843](https://github.com/MichaelKayos/Minimap/actions/runs/51808791843)), unter Linux mit `CI grün` ([Lauf 51808791829](https://github.com/MichaelKayos/Minimap/actions/runs/51808791829)). `quality:change` ohne neuen Befund. Rot blieben im Lauf auf allen Systemen `erweiterungen-vertrauen.e2e.mjs` unter Windows (Issue 366) und 32 Rauchtests im Browser unter macOS; dieselben 32 sind im Nachtlauf 51693211050 auf `main` rot. Zwei der drei E2E-Teile unter Windows brachen danach ab, im Lauf 51804306099 waren sie grün. Nicht geprüft ist das echte az auf macOS (Ticket 16).
