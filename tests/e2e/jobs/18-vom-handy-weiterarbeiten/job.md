# Job 18: Vom Handy aus weiterarbeiten

> Wenn ich nicht am Rechner sitze, will ich meine Sessions vom Handy aus lesen und neue beginnen, damit die Arbeit weitergeht, ohne dass ich die Hoheit über den Rechner abgebe.

`describe` je Use Case: `Vom Handy aus weiterarbeiten › <Use Case>`. Anleitung der Funktion: [Remote Control](../../../../docs/remote-control.md), Entscheidung: [ADR 0053](../../../../docs/adr/0053-fernzugriff-vom-handy-im-lokalen-netz.md).

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit der wartenden Session „Navigation abstimmen“. Das Beispielprojekt hat kein Git, darum steht auf dem Handy nur der Hauptordner zur Wahl.

`ausgangslage.mjs` bedient das Bedienfeld „Remote Control“ am Rechner und koppelt das Handy. `afterEach` startet die App neu (damit endet die Freigabe) und löscht die neuen Chats im Testprofil und `remote-control/` mit Zertifikat und Kopplungen.

Das Handy ist ein zweiter Electron-Prozess mit eigenem Profil, 390 × 844 (`tests/e2e/support/phone.mjs`, `tests/e2e/fixtures/phone.cjs`), denn die Suite kommt ohne Browser von Playwright aus. Er lässt das selbstsignierte Zertifikat genau dieses Rechners zu.

Ersatzteile: Chats beantwortet ein Ersatz (`MINIMAP_E2E_KONTEN=1`, `tests/e2e/build/account-chat.ts`). Echt sind HTTPS-Server, Zertifikat, Inhaltsrichtlinie, Kopplung, Rechte und die gebaute Handyseite.

Getrennt vom Rechner des Entwicklers: Die Testbuilds legen Kopplungen in das Testprofil statt nach `~/.minimap-remote` und lauschen auf `127.0.0.1` mit freiem Port statt auf der Netzadresse mit Port 47831 (`tests/e2e/build/remote-host.ts`). So läuft der Fall auch ohne privates Netz und neben einer laufenden Freigabe. Nicht geprüft sind darum die Wahl der Netzadresse, der feste Port, die Firewall und die Erreichbarkeit von einem anderen Gerät; dafür gibt es den Verbindungstest (`--test-remote-control`).

## 1. Eine Session vom Handy starten

Datei: `session-vom-handy-starten.e2e.mjs`

- **Auslöser:** „Remote Control aktivieren“ in der Titelleiste, dann Adresse und Zugangscode auf dem Handy.
- **Ergebnis:** Eine Session, die auf dem Handy beginnt, antwortet dort und steht am Rechner. Rechte und Entzug wirken auf dem Handy ohne Neuladen.
- **Grenzen:** HTTPS mit Inhaltsrichtlinie zwischen zwei Prozessen, Ereignisstrom, IPC, Kopplung auf der Platte.

Was darunter liegt: jede Ablehnung des Servers (`tests/unit/main/adapters/remote-control/`), die Prüfungen vor dem Start (`tests/unit/main/remote-control/`), die Ansichten der Handyseite (`tests/unit/renderer/src/phone/`).

### Journey: Die Session vom Handy antwortet dort und steht am Rechner; ohne Kopplung zeigt das Handy nichts mehr

1. Umgebung Nordlicht öffnen, „Remote Control aktivieren“ → Adresse und Zugangscode.
2. Adresse auf dem Handy öffnen, Code eingeben → die laufenden Sessions; am Rechner „Gekoppelte Geräte“.
3. „Neue Session“ auf dem Handy → „Gerät nicht freigeschaltet“, kein „Senden“.
4. „Sessions starten erlauben“ am Rechner → das Eingabefeld auf dem Handy, ohne Neuladen.
5. Auftrag, „Senden“ → die Antwort auf dem Handy.
6. Dieselbe Session am Rechner öffnen → Auftrag und Antwort; auf der Konsole der Handyseite steht kein Fehler, auch keine Verletzung der Inhaltsrichtlinie.
7. „Entfernen“ am Rechner → das Handy fragt nach dem Code, die Antwort ist fort, keine Kopplung liegt mehr auf der Platte.

## 2. Eine fremde Session fortsetzen

Datei: `fremde-session-fortsetzen.e2e.mjs`

- **Auslöser:** „In neuem Chat fortsetzen“ neben „Nur lesen“ auf dem Handy.
- **Ergebnis:** Ein neuer Chat mit Auftrag und Zitat der Vorlage; an die Vorlage geht nichts.
- **Grenzen:** wie oben, dazu das Transkript der Vorlage auf der Platte, das nur der Rechner liest.

### Journey: Der neue Chat bekommt am Rechner Auftrag und Zitat, die Vorlage bleibt unberührt

1. Umgebung Nordlicht öffnen, freigeben, Handy koppeln, „Sessions starten erlauben“ → die laufenden Sessions auf dem Handy.
2. Wartende Session auf dem Handy öffnen → ihr Verlauf, „Nur lesen“ und „In neuem Chat fortsetzen“.
3. „In neuem Chat fortsetzen“, Auftrag, „Senden“ → die Antwort im neuen Chat auf dem Handy.
4. Den Chat am Rechner öffnen → Auftrag mit dem Zitat der Vorlage; `agents.json` ist unverändert.
