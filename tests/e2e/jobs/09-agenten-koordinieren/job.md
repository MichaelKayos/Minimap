# Job 09: Agenten koordinieren

> Wenn Agenten aufeinander warten, will ich ihre Nachrichten sehen und beantworten.

`describe` je Use Case: `Agenten koordinieren › <Use Case>`. Bestand und Herkunft der Fälle: testing/50, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht ohne `.minimap/chats/`, `.minimap/agents/` und `.gitignore`.

`ausgangslage.mjs` legt vor jeder Journey `.minimap/chats/` und `.minimap/agents/` an und merkt sich, was darin liegt. `afterEach` löscht, was die Journey dort angelegt hat (von außen oder über die Inbox), dazu vorgemerkte Pfade außerhalb von Nordlicht (`extra`), und stellt `agents.json` und `.gitignore` wieder her. Chats, Nachrichten und Profile schreibt die Journey wie ein Agent von außen (`tests/e2e/support/inbox-fixture.mjs`). Use Case 2 und 6 tragen `/.minimap/chats/` in `.gitignore` ein, damit nach dem ersten Chat keine Frage dazu kommt.

Was im Profil der App bleibt: Freigaben von Rollen und das Journal der Zustellungen. Darum hat jede Journey, die eine Rolle freigibt, ihren eigenen Agenten. Reiter, Filter, Suche und die einspaltige Ansicht der Inbox überstehen das Neuladen; `openInbox()` stellt „Nachrichten“, „Alle“, keine Suche und die Liste her. `openInbox()` geht über „Gehe zu → Inbox“, denn ein Klick auf den schon gewählten Bereich im Ribbon klappte die Seitenleiste ein; `afterEach` wählt danach wieder Dateien im Ribbon.

## 1. Nachrichten der Agenten lesen

Datei: `nachrichten-lesen.e2e.mjs`

- **Auslöser:** Ein Agent legt einen Chat in `.minimap/chats/` an; der Nutzer öffnet die Inbox und den Chat.
- **Ergebnis:** Der Chat steht ohne Neuladen in der Liste und öffnet sich mit seinen Details.
- **Grenzen:** Dateisystem und Dateiwächter, IPC, Fenster.

### Journey: Ein Chat von außen steht ohne Neuladen in der Inbox und öffnet sich mit Details

1. Umgebung Nordlicht öffnen, Inbox → kein Chat „Projektübergabe“.
2. Ein Agent legt den Chat „Projektübergabe“ an (`fixtures/agent-inbox/`) → Zeile „Projektübergabe“.
3. Chat öffnen → Überschrift „Projektübergabe“.
4. „Details“ → Bereich „Details“.
5. „Details schließen“ → der Bereich ist weg.

### Abzweig: Aus der Seitenleiste steht die Frage unter „Braucht dich“ und öffnet sich, der offene Chat ist markiert

Andere Grenze: die Liste der Seitenleiste unter dem Bereich Inbox des Ribbons (app-rahmen/71), nicht die Seite Inbox. Übernommen aus `22e-seitenleiste-inbox`.

1. Ein Agent fragt im Chat „Seitenleiste fragt“, einer schreibt nur zur Info in „Seitenleiste plaudert“, Umgebung Nordlicht öffnen → Seitenleiste.
2. Inbox im Ribbon → „Seitenleiste fragt“ unter „Braucht dich“, „Seitenleiste plaudert“ unter „Weitere Unterhaltungen“, keiner markiert.
3. „Seitenleiste fragt“ → die Frage auf der Seite Inbox, der Eintrag ist markiert (`aria-current`).
4. „Seitenleiste plaudert“ → er ist markiert, „Seitenleiste fragt“ nicht mehr.

## 2. Einen Chat beginnen

Datei: `chat-beginnen.e2e.mjs`

- **Auslöser:** „Neue Unterhaltung“ in der Inbox, Text, Teilnehmer, „Senden“; danach Strg+Enter im Feld „Nachricht“.
- **Ergebnis:** Ein neuer Chat-Ordner mit beiden Nachrichten von `human:owner`.
- **Grenzen:** Dialog im Fenster, IPC, Dateisystem.

### Journey: Frage und Nachfrage liegen als Nachrichten im neuen Chat-Ordner

1. Agent „Prüfer“ (manuell), Umgebung Nordlicht öffnen, Inbox → „Neue Unterhaltung“.
2. „Neue Unterhaltung“ → Dialog, die Tastatur ist im Textfeld.
3. „Erste Frage“, Teilnehmer „Prüfer“ → angehakt.
4. „Senden“ → Chat „Erste Frage“ offen.
5. „Zweite Frage“ ins Feld „Nachricht“, Priorität „Dringend“, Strg+Enter → steht im Chat mit „Dringend“, die Auswahl wieder auf „Normal“.
6. Neuer Chat-Ordner → beide Nachrichten, von `human:owner`, nur die zweite mit `priority: urgent`.

## 3. Einen Chat abschließen

Datei: `chat-abschliessen.e2e.mjs`

- **Auslöser:** „Archivieren …“ im Menü „Weitere Aktionen“ eines Chats; im Archiv „Löschen …“.
- **Ergebnis:** `thread.md` ist archiviert; nach dem Löschen ist der Chat-Ordner weg.
- **Grenzen:** Dialoge im Fenster, IPC, Dateisystem.

### Journey: Der archivierte Chat steht im Archiv und ist nach dem Löschen auch auf der Platte weg

1. Chat „Alte Frage“ von außen (nur ein Status, keine Zustellung), Umgebung Nordlicht öffnen, Inbox → Zeile „Alte Frage“.
2. Chat öffnen, „Weitere Aktionen“, „Archivieren …“ → Frage „Unterhaltung archivieren?“.
3. „Archivieren“ → `thread.md` mit `lifecycle: archived`.
4. „Ansicht und Filter“, „Archiv“ → Zeile „Alte Frage“.
5. Chat öffnen, „Löschen …“ → Frage „Unterhaltung löschen?“.
6. „Endgültig löschen“ → die Zeile ist weg.
7. Chat-Ordner → gelöscht.

## 4. Fragen der Agenten beantworten

Datei: `fragen-beantworten.e2e.mjs`

- **Auslöser:** Eintrag unter „Was dich braucht“ über dem Raster (Seite Sessions); Entscheiden, Weitergeben oder Erledigen an der Frage.
- **Ergebnis:** Jede Antwort liegt als neue Nachricht von `human:owner` im Chat; die Frage ist zu.
- **Grenzen:** Fenster (Raster und Inbox), Dialoge, IPC, Dateisystem.

### Journey: Entscheidung, Weitergabe und Erledigung liegen als Nachrichten im Chat

1. Chat „Offene Inbox-Probe“ mit drei Entscheidungsfragen von außen, Umgebung Nordlicht öffnen, Sessions („Zurück zu den Sessions“) → Eintrag unter „Was dich braucht“.
2. Eintrag wählen → Frage 1, „Entscheiden“ gesperrt.
3. Frage 1: „Zustimmen“, „Entscheiden“ → die Frage ist zu.
4. Frage 2: „Weitere Optionen zur Antwort“, „Weitergeben …“ → Dialog „Frage weitergeben“.
5. „Weitergeben“ → die Frage ist zu.
6. Frage 3: „Erledigen …“ → Dialog „Erledigen ohne Antwort“, „Erledigen“ gesperrt.
7. Grund „Separat geklärt“, „Erledigen“ → die Frage ist zu.
8. Chat-Ordner → drei Nachrichten von `human:owner`, mit „Zustimmen“ und „Separat geklärt“.

### Abzweig: Frage, Dialog und Entwurf sind ohne Maus erreichbar, und der Fokus kehrt zurück

Andere Grenze: Fokus im Fenster (Tastatur), schmales Fenster mit einer Spalte.

1. Chat „Tastaturprobe Inbox“ mit einer Entscheidungsfrage, Umgebung Nordlicht öffnen, Sessions, 700 × 760 → Eintrag unter „Was dich braucht“.
2. Enter auf den Eintrag → die Frage hat den Fokus.
3. Leertaste auf „Aktuell“ → „Entscheiden“ bedienbar.
4. Enter auf „Weitere Optionen zur Antwort“ → „Erledigen …“.
5. Enter auf „Erledigen …“ → die Tastatur ist im Feld des Dialogs.
6. Esc → der Fokus ist zurück auf „Weitere Optionen zur Antwort“.
7. „Tastaturentwurf“ ins Feld „Nachricht“ → die Tastatur ist dort.
8. Enter auf „Zurück zur Liste“ → der Chat in der Liste hat den Fokus.
9. Enter auf den Chat → der Entwurf ist noch da.
10. Taste 2 auf der Frage → „Später“ ist gewählt.
11. Enter auf der Frage → die Frage ist zu.

## 5. Eine Frage vertagen

Datei: `frage-vertagen.e2e.mjs`

- **Auslöser:** „Vertagen …“ an einer Frage, eine Frist wählen.
- **Ergebnis:** Die Frage steht unter „Vertagt“; ist die Frist um, braucht sie den Nutzer wieder.
- **Grenzen:** IPC, Frist im Hauptprozess, Meldung der Fälligkeit ans Fenster. Die zweite Frist verkürzt die Journey über `inbox.defer`, statt 30 Minuten zu warten.

### Journey: Die vertagte Frage wartet unter „Vertagt“ und braucht mich wieder, sobald sie fällig ist

1. Chat „Wiedervorlage“ mit einer Frage von außen, Umgebung Nordlicht öffnen, Inbox → Zeile „Wiedervorlage“.
2. Suche „type:question Wiederanlauf“, Chat öffnen → „Vertagen …“ an der Frage.
3. „Vertagen …“ → Dialog „Vertagen bis“.
4. Erste Frist wählen → „Zurückholen“ an der Frage.
5. „Ansicht und Filter“, „Vertagt“ → Zeile „Wiedervorlage“.
6. Frist läuft ab, Filter „Braucht dich“ → Zeile „Wiedervorlage“.
7. Chat öffnen → die Frage ist wieder offen („Vertagen …“).

## 6. Einen Agenten antworten lassen

Datei: `agent-antwortet.e2e.mjs`

- **Auslöser:** Nachricht an einen Agenten mit `activation: addressed`, nach „Rollen prüfen“.
- **Ergebnis:** Die Zustellung ist erledigt, die Antwort des Agenten steht im Chat und als Nachricht im Chat-Ordner.
- **Grenzen:** IPC, Zusteller im Hauptprozess, Prozess des Agenten (Ersatz-CLI, `printInboxTurn` in `tests/fakes/platform.ts`), Dateisystem.

### Journey: Die Antwort des Agenten steht im Chat und als Nachricht im Chat-Ordner

1. Agent „E2E Zusteller“, Umgebung Nordlicht öffnen, Inbox → „Rollen prüfen“.
2. Rolle prüfen und freigeben → kein „Rollen prüfen“ mehr.
3. „Neue Unterhaltung“ an „E2E Zusteller“, „INBOX_REPLY“, „Senden“ → Chat offen.
4. → Zustellung „erledigt“.
5. → „Antwort der Ersatz-CLI“ im Chat.
6. Chat-Ordner → die Antwort, von `agent:e2e-zusteller`.

### Abzweig: Der mitgelieferte Agent „Minimap“ antwortet mit angemeldetem Claude und den Werkzeugen der App

Andere Grenze: der Gedanke des mitgelieferten Agenten (kein Profil im Projekt, keine Zustellung) mit dem Server `minimap` der App in `--mcp-config`.

1. Umgebung Nordlicht öffnen, Inbox → „Neue Unterhaltung“, `mcpServerMinimap` ist an.
2. „INBOX_MCP“ an „Minimap“ → Chat offen.
3. → „Antwort der Ersatz-CLI mit MCP: minimap“ im Chat.
4. Chat-Ordner → die Antwort, von `agent:assistant`.

### Abzweig: Eine laufende Zustellung lässt sich stoppen, und es kommt keine Antwort

Andere Grenze: Abbruch des laufenden Prozesses.

1. Agent „E2E Stopper“ freigeben → „Neue Unterhaltung“.
2. „INBOX_WAIT“ an „E2E Stopper“ → Zustellung „in Arbeit“.
3. Zustellung öffnen → „Stoppen“.
4. „Stoppen“ → „abgebrochen“.
5. Chat-Ordner → nur die eigene Nachricht.

### Abzweig: Ein gescheiterter Auftrag geht noch einmal an denselben Agenten, und er antwortet

Andere Grenze: gemeinsames Journal der Aufträge, zweiter Auftrag im Chat-Ordner.

1. Agent „E2E Wiederholer“ freigeben → „Neue Unterhaltung“.
2. „INBOX_FAIL“ an „E2E Wiederholer“ → Zustellung „gescheitert“.
3. Zurück zur Liste, Filter „Braucht dich“ → Zeile „INBOX_FAIL“.
4. Unterhaltung und Zustellung öffnen, „Klären“ → „Erneut beauftragen“ ist gewählt.
5. Grund „INBOX_REPLY“, „Übernehmen“ → „Antwort der Ersatz-CLI“ im Chat.
6. Zurück zur Liste, Filter „Braucht dich“ → keine Zeile „INBOX_FAIL“ mehr.
7. Chat-Ordner → die Frage, genau ein neuer Auftrag und eine Antwort.

### Abzweig: Der Verlauf des Agenten steht nur lesend in der Zustellung, nicht unter den Sessions

Andere Grenze: Transkript und `agents.json` von Claude Code auf der Platte.

1. Agent „E2E Verlauf“ freigeben → „Neue Unterhaltung“.
2. „INBOX_REPLY“ an „E2E Verlauf“ → „erledigt“.
3. Claude Code führt die Session mit Transkript und Titel „Privater Inbox-Turn“ im Hintergrund, daneben eine gewöhnliche, Bereich Sessions → die gewöhnliche steht da, keine Zeile „Privater Inbox-Turn“.
4. Inbox, Chat und Zustellung öffnen → „Verlauf ansehen“.
5. „Verlauf ansehen“ → der Text aus dem Transkript.
6. → „nur lesen“.
7. „Zurück“ → wieder „Zustellung“.

## 7. Agenten geben Arbeit weiter

Datei: `arbeit-weitergeben.e2e.mjs`

- **Auslöser:** Ein Agent übergibt von außen an einen anderen (`kind: handoff`), oder ein Auftrag lässt ihn weitergeben (Entscheidung `delegate` der Ersatz-CLI).
- **Ergebnis:** Der Zielagent antwortet auf die Übergabe, in der Kette des ursprünglichen Auftrags; genau eine Übergabe je Weitergabe.
- **Grenzen:** Dateiwächter, Zusteller, Prozess der Agenten (Ersatz-CLI), Dateisystem.

### Journey: Die Übergabe erreicht den Zielagenten, und seine Antwort hängt an der Kette des Auftrags

1. Agenten „E2E Übergabe“ und „E2E Prüfung“, Umgebung Nordlicht öffnen, Inbox → Seite „Inbox“.
2. Auftrag an „E2E Übergabe“ von außen, Chat öffnen → Zustellung „erledigt“.
3. „E2E Übergabe“ übergibt von außen an „E2E Prüfung“ → Zeile „Übergabe aus einem Agenten-Chat“.
4. Übergabe öffnen → „Antwort der Ersatz-CLI“.
5. Auftrag „INBOX_DELEGATE“ an „E2E Übergabe“, Chat öffnen → „Antwort der Ersatz-CLI“.
6. Chat der Übergabe → Antwort von „E2E Prüfung“ mit `reply_to` der Übergabe und `correlation_id` des Auftrags.
7. Weitergegebener Chat → genau eine Übergabe und eine Antwort.

## 8. Dem Autopilot antworten

Datei: `autopilot-fortsetzen.e2e.mjs`

- **Auslöser:** Der Orchestrator eines Autopilot-Laufs schreibt `**Frage:**` ins Ticket; der Nutzer antwortet in der Inbox.
- **Ergebnis:** Der angehaltene Lauf geht weiter: `claude --bg --resume <Session> -- <Antwort>`, die Session arbeitet.
- **Grenzen:** Dateisystem (Verlauf des Autopiloten, Ticket, Archiv, Transkript, `agents.json`), Start von `claude --bg` (Ersatz-CLI schreibt den Aufruf mit), Fenster.

### Journey: Die Antwort aus der Inbox setzt den angehaltenen Autopilot-Lauf mit genau diesem Text fort

1. Lauf im Verlauf des Autopiloten, sein Orchestrator arbeitet im Hintergrund; Minimap neu starten, Nordlicht öffnen.
2. „Autopilot aus“ → das Ticket unter „In Arbeit“, *läuft*.
3. `**Frage:**` im Ticket, Zug beendet → *wartet auf Entscheidung*, die Session ist angehalten.
4. „Schließen“ → die Frage unter „Was dich braucht“.
5. „Autopilot aus“, „Zur Frage“ → die Inbox zeigt sie.
6. Antwort schreiben → steht im Feld.
7. „Antworten“ → Mitschrift `--bg --resume <Session> -- <Antwort>`.
8. `agents.json` → die Session ist `busy`.

### Journey: Zeigt das Raster den Autopilot-Lauf, trennt erst die Antwort sein Terminal und setzt ihn fort

Dieselben Schritte ohne Archiveintrag: Das Raster zeigt die Session, `claude attach` läuft. Nach Schritt 3 und bis zur
Antwort bleibt sie angehängt und unberührt (`active` im Speicher der Rückfragen). Nach Schritt 8 hängt das Raster das
Terminal wieder an: ein zweiter Start von `claude attach`.

## 9. Agenten einrichten

Datei: `agenten-anlegen.e2e.mjs`

- **Auslöser:** Reiter „Agenten“, „Profile verwalten“, „Agent anlegen“ und „Bearbeiten“.
- **Ergebnis:** Je Agent ein Profil in `.minimap/agents/`; eine Umbenennung behält die ID; ein ungültiges Profil von außen steht mit Grund in der Liste.
- **Grenzen:** Dialog im Fenster, IPC, Dateisystem und Dateiwächter.

### Journey: Die neuen Agenten liegen als Profile in .minimap/agents, und die Umbenennung behält die ID

1. Umgebung Nordlicht öffnen, Inbox, Reiter „Agenten“ → gewählt.
2. „Profile verwalten“ → Dialog „Agenten“.
3. „Agent anlegen“, „E2E Prüfer“, bei Adressierung, „Profil bearbeiten“ → ID `e2e-pruefer`.
4. „Speichern“ → Zeile „E2E Prüfer“, bei Adressierung.
5. „E2E Autor“ ebenso → Zeile „E2E Autor“.
6. Profil der Version 99 von außen → Zeile mit „Unbekannte Profilversion“.
7. „E2E Prüfer“ bearbeiten → ID `e2e-pruefer`.
8. „E2E Redaktion“, manuell, schreibt an „E2E Autor“, „Speichern“, „Freigeben und speichern“ → Zeile „E2E Redaktion“, manuell.
9. `e2e-pruefer.md` → `id: e2e-pruefer`, `name: E2E Redaktion`, `activation: manual`, `agent:e2e-autor`.

## 10. Sessions aus dem Composer befragen

Datei: `sessionen-befragen.e2e.mjs`

In einer eigenen App-Instanz mit Ersatzanbieter und getrennten Verlaufs- und Layoutdateien öffnet der Nutzer den Chief of Staff. Die Migration läuft mit eigenem Entwurf. Die Schritte prüfen Dialoge, IPC, Zustellung, Werkzeugaufrufe und das lokale Journal.

### Journey: Das Council aus laufender Migration und neuer QA liefert zwei Stimmen im Ausgangschat

1. Im Ausgangschat Migration und eine neue QA für dieselbe Frage auswählen.
2. Die erste Stimme als Zwischenstand sichern und QA direkt anschreiben.
3. Die verspätete Antwort einbeziehen und beide Auswertungen im Journal prüfen.

### Journey: Der Widerruf nach dem Limit lässt die laufende Migration und beide Entwürfe unangetastet

1. Nur die Migration freigeben und mit fünf offenen Rückfragen das Budget ausschöpfen.
2. Den abgelehnten sechsten Werkzeugaufruf im Chat prüfen.
3. Freigabe widerrufen und die wartenden Zustellungen, die laufende Arbeit und beide Entwürfe prüfen.
