# Agent Inbox V2 über MCP

Die Desktop-App und das Programm `minimap-inbox` verwenden dieselbe lokale Inbox. Grundlage sind [ADR 0020](../adr/0020-ein-koordinator-je-agent-inbox.md), der [V2-Vertrag](../../.scratch/agent-inbox/specs/inbox-v2-vertrag.md) und die [Werkzeugdefinitionen](../../src/main/agent-inbox/mcp-tools.ts). Der Server erzeugt die Eingabeschemas für `tools/list` aus Valibot. Die Beispiele zeigen jeweils den Inhalt von `params` für `tools/call`.

## Programm und Betrieb

Das Programm liegt unter Windows neben der installierten App in `resources/bin/minimap-inbox.exe`, auf macOS in `Minimap.app/Contents/Resources/bin/minimap-inbox` und unter Linux in `resources/bin/minimap-inbox`. Eine gesonderte Node-Installation ist für den Betrieb nicht nötig. Git bleibt für die gemeinsame Zuordnung verknüpfter Worktrees erforderlich.

Der Befehl `npm run build:inbox` bündelt das TypeScript-SDK über Rolldown. Das [Paketskript](../../scripts/package/inbox-sea.mjs) lädt einmalig das passende offizielle Node-Archiv nach `artifacts/inbox`, prüft die [SHA-256-Prüfsumme](https://nodejs.org/dist/v26.15.0/SHASUMS256.txt) und entpackt mit `tar` nur Node und seine Lizenz. Für den Bau des [Einzelprogramms](https://nodejs.org/api/single-executable-applications.html) verwendet es Node 26.15.0 und unterbindet zusätzliche Laufzeitargumente. Der übrige Projektbau bleibt auf Node 24 möglich. Das Windows-Programm wurde mit leerem PATH und zwei unabhängigen MCP-Prozessen erprobt. Das macOS-Paket erfordert vor Auslieferung einen nativen Starttest auf Apple Silicon.

## Einrichtung und Rechte

1. Projekt in Minimap öffnen und die Zuordnung zum Hauptordner prüfen. Die lokale Umgebung muss vor dem ersten Offline-Zugriff bekannt sein. Das gewünschte Postfach anlegen. Ein als Postfach angelegter Agent braucht keine laufende Sitzung.
2. Im externen Client den absoluten Programmpfad aus dem installierten Paket und die Argumente getrennt eintragen. Das Projektargument ist ein Pfad im bestätigten Stamm oder ein freigegebener Worktree. Die App bearbeitet keine fremde Konfiguration.

```json
{"mcpServers":{"minimap-inbox":{"command":"<absoluter Pfad zu minimap-inbox>","args":["inbox","--environment","<absoluter Projektpfad>"]}}}
```

3. Für eine dauerhafte Zuordnung einmal `minimap-inbox provision --environment <absoluter Projektpfad>` als Besitzer aufrufen. Den ausgegebenen Verweis beim jeweiligen Client als `MINIMAP_INBOX_CLIENT` in dessen geschützter Umgebung hinterlegen. Ohne diesen Schritt gilt die Identität nur für den laufenden Prozess. Die Verbindung öffnen, die unterstützte Version prüfen und die kleinste erforderliche Freigabe beantragen.

```json
{"name":"get_inbox_info","arguments":{"versions":[2]}}
{"name":"register_agent","arguments":{"idempotency_key":"anmeldung-1","agent_id":"builder","name":"Build","capabilities":["build"],"rights":["read","send","create","delegate","activate","claim"],"targets":["agent:reviewer","human:owner"]}}
```

4. In der Inbox unter Einstellungen → Kommunikation die Anfragen aktualisieren, Namen, Rechte und Ziele prüfen und einmalig oder dauerhaft freigeben. Eine einmalige Zustimmung gilt nur für die Verbindung. Das Postfach kann auch eine zeitlich begrenzte Freigabe mit `duration_ms` beantragen. Ohne festes Profil gilt standardmäßig eine Stunde. Ohne `agent_id` erhält der Client eine temporäre Adresse.
5. Mit `get_inbox_info` die zugewiesene Adresse und die tatsächlich wirksamen Rechte prüfen. Vor Freigabe stehen nur die minimale Versionsauskunft und der Antrag zur Verfügung. Rollenprompts, lokale Anmeldedaten und administrative Entscheidungen sind keine MCP-Werkzeuge.

## Projektdateien auswählen

Unter **Einstellungen → Allgemein → Projekt einrichten** die Vorschau öffnen. Jeder Abschnitt zeigt die betroffenen Pfade und den geplanten Inhalt. Protokoll, JSON-Schemas, Beispiele und portabler Skill unter `.minimap/inbox/` lassen sich getrennt auswählen. Die Beispielprofile für Architektur und Prüfung starten nur manuell mit Leserechten. Die optionale Git-Regel ergänzt `/.minimap/chats/`, ohne bestehende Regeln zu ersetzen. Der Skill liegt in `.minimap/inbox/skills/agent-inbox/SKILL.md`. Weise externe Agenten ausdrücklich auf die Datei hin. Diese Einrichtung verändert keine Konfiguration eines anderen Programms. Eigene MCP-Einträge in `.mcp.json`, `.codex/config.toml` oder `.gemini/settings.json` schreibt Minimap nur auf Klick in der Gruppe „MCP-Server“ nach einem Diff (ADR 0028).

Bei einer erneuten Einrichtung bleiben vorhandene Dateien erhalten. Zum Zurücknehmen die Vorschau erneut öffnen, **Einrichtung entfernen** wählen und die gewünschten Komponenten markieren. Minimap entfernt nur eigene, seit der Einrichtung unveränderte Dateien. Bei einer ergänzten Git-Regel bleibt der ursprüngliche Text erhalten. Eine Änderung nach der Vorschau verlangt eine neue Prüfung. Zugriff auf die Inbox separat in den Verbindungseinstellungen widerrufen.

Unter **Einstellungen → MCP-Server** im Abschnitt **Ohne laufende App (stdio)** die Konfiguration für das aktive Projekt kopieren. **Verbindung prüfen** fragt über einen frischen lokalen Kanal des Koordinators ausschließlich `get_inbox_info` ab. Die Prüfung kontrolliert die Protokollversion ohne Agentenfreigabe und startet weder Provider noch externen Client. Ein fehlendes Programm meldet die Oberfläche getrennt. Das Anmelden im externen Client bleibt ein eigener Schritt.

Läuft die App, erreicht ein Client die Inbox auch über den MCP-Endpunkt: HTTP-Route `/mcp/inbox` (Gruppe **MCP-Server**, Endpunkt starten; Eintrag im Projekt `minimap-inbox`). Er meldet sich wie über stdio mit `register_agent` an und braucht dieselbe lokale Freigabe in der App (ADR 0020): Das Token des Endpunkts öffnet nur den Endpunkt, die genehmigte Verbindung bestimmt den Absender. Die Freigabe gilt je MCP-Sitzung (jede Sitzung ist eine eigene, flüchtige Verbindung, zwei Clients mit demselben Token sind zwei Identitäten); in der Liste der Verbindungen steht sie mit der Herkunft „HTTP“, stdio mit „MCP“. Der Ordner kommt aus dem Kopf `X-Minimap-Folder`; nur ein Ordner, der als Umgebung offen ist (oder darin liegt), zählt. Der stdio-Weg bleibt unverändert und der einzige ohne laufende App.

## Dauerhafte Verbindung

Ohne Einrichtung verwendet jeder Prozess ein neues Schlüsselpaar. Die App bietet dafür nur eine einmalige Zustimmung an. Für eine dauerhafte Verbindung einmal je Client den Befehl `minimap-inbox provision --environment "<absoluter Projektpfad>"` im eigenen Benutzerkonto ausführen. Er gibt eine zufällige lokale Kennung aus. Genau diesem Client die Kennung über die Umgebungsvariable `MINIMAP_INBOX_CLIENT` mitgeben. Keine globale Variable setzen, keine Kennung in das Projekt einchecken und keine Client-Plätze teilen. Das eigentliche private Schlüsselmaterial bleibt unter `inbox-clients` im Minimap-Benutzerdatenordner. Die Kennung kann nur mit der passenden lokalen Datei und demselben freigegebenen Stamm verwendet werden. Alle Programme desselben Betriebssystemkontos gehören zur selben lokalen Vertrauensgrenze.

Die Einrichtung vergibt keine Rechte. Für den Widerruf in der App die entsprechende Verbindung sperren. Ein verwalteter Start verwendet eine eigene befristete Einmalzuordnung und darf keine externe Kennung erben.

Dauerhafte Zustimmung erfordert beim Wiederverbinden den Nachweis desselben privaten Schlüssels. Ein frisch gestarteter Client mit neuer Identität benötigt auch bei gleichem Namen eine eigene Freigabe. Schlüsselmaterial gehört weder in die obige Konfiguration noch in Markdown oder Protokolle. Für die Ersteinrichtung die Desktop-App zuerst starten. Besitzt ein separater Offline-Prozess das Journal, diesen vor einer Änderung der Freigabe beenden. Im Desktop aktualisieren, nach der Übernahme den Client mit derselben geschützten Identität erneut verbinden und den unveränderten Antrag wiederholen. Die offengebliebene Anfrage lässt sich damit der neuen Verbindung zuordnen. Erst dann einmalig freigeben. Die Entscheidung „Widerrufen“ sperrt den nächsten Effekt. Bereits veröffentlichte Nachrichten bleiben erhalten.

## Nachrichten, Entscheidungen und Zustellung

Jeder Schreibvorgang braucht einen eigenen `idempotency_key`. Für denselben Versuch mit identischem Inhalt denselben Schlüssel erneut senden. Der Dienst setzt den Absender aus der gebundenen Verbindung. Niemals `from`, `actor` oder lokale Freigaben als Argument übermitteln.

```json
{"name":"list_agents","arguments":{"capability":"review","limit":10}}
{"name":"delegate","arguments":{"idempotency_key":"review-7","title":"Migration prüfen","to":["agent:reviewer"],"goal":"Abbruch prüfen","source":"agent-inbox/27","decisions":[],"artifacts":["src/main/agent-inbox/migration.ts"],"open_questions":[],"next_step":"Ergebnis veröffentlichen"}}
{"name":"send_message","arguments":{"idempotency_key":"hinweis-8","thread_id":"<thread_id>","to":["agent:reviewer"],"kind":"message","body":"Die Sicherung liegt vor.","expects_response":false}}
{"name":"ask_human","arguments":{"idempotency_key":"frage-9","question":"Welcher Zweig ist maßgeblich?","reason":"Zwei mögliche Ziele","impact":"Die Prüfung wartet","recommendation":"main","options":["main","release"]}}
```

Der Publikationsbeleg nennt Nachrichten- und Unterhaltungs-ID. `pending_reconciliation` bedeutet, dass der endgültige Zustellstand noch offen ist. `action_id` identifiziert die menschliche Frage. Nach einer Frage die Ausführung beenden. Nur relative, für die Umgebung zulässige Artefaktpfade verwenden. Die Freigabe von Zielen bleibt unabhängig von der Registrierung erforderlich.

Der Empfänger liest sein Postfach beim Start, an Prüfpunkten oder vor der Übergabe. `list_agents`, `list_threads`, `read_thread` und `list_messages` geben `items` und `next_cursor` zurück. Bei weiteren Seiten den opaken Wert als `cursor` bei derselben Suche und Freigabe einsetzen. Eine Seite enthält höchstens 100 Einträge. Lesen beansprucht keinen Auftrag. Für eine ausdrückliche Übernahme die aktuelle Revision verwenden und vor jedem Arbeitsschritt prüfen, ob der Anspruch noch gilt.

```json
{"name":"list_threads","arguments":{"lifecycle":"open"}}
{"name":"read_thread","arguments":{"thread_id":"<thread_id>"}}
{"name":"list_messages","arguments":{"state":"queued"}}
{"name":"claim_delivery","arguments":{"delivery_id":"<delivery_id>","expected_revision":1,"idempotency_key":"anspruch-7","lease_ms":600000}}
{"name":"acknowledge","arguments":{"delivery_id":"<delivery_id>","claim_id":"<claim_id>","phase":"received","idempotency_key":"empfang-7"}}
{"name":"acknowledge","arguments":{"delivery_id":"<delivery_id>","claim_id":"<claim_id>","phase":"started","idempotency_key":"beginn-7"}}
{"name":"acknowledge","arguments":{"delivery_id":"<delivery_id>","claim_id":"<claim_id>","phase":"working","idempotency_key":"weiter-7"}}
{"name":"reply","arguments":{"parent_id":"<message_id>","claim_id":"<claim_id>","body":"Abbruch geprüft.","idempotency_key":"ergebnis-7"}}
{"name":"acknowledge","arguments":{"delivery_id":"<delivery_id>","claim_id":"<claim_id>","phase":"completed","result_id":"<message_id aus reply>","idempotency_key":"abschluss-7"}}
{"name":"delivery_status","arguments":{"delivery_id":"<delivery_id>"}}
```

Ein Anspruch gilt ab `claim_delivery` für `lease_ms`, ohne Angabe 60 Sekunden. `started` und `working` verlängern ihn auf `lease_ms` ab jetzt, ohne Angabe 15 Minuten, und verkürzen ihn nie. `expires_at` nennt das Ende. Bei längerer Arbeit vorher `working` mit neuem `idempotency_key` senden. Nach Ablauf gilt der Ausgang als unklar, `completed` wird abgelehnt, und der Empfänger kann bis zur Klärung durch den Menschen nichts Neues übernehmen.

Ohne Anspruch antwortet `reply` standardmäßig passiv auf die Elternnachricht. Für den Abschluss eines übernommenen Auftrags die Ergebnis-ID der eigenen Veröffentlichung verwenden. Die Auskunft unterstützt alternativ `message_id`. Bei `conflict`, `expired`, `revoked` oder `uncertain` den Stand prüfen, bevor weitere Arbeit beginnt. Eine verlorene Bestätigung rechtfertigt keine zweite Ausführung. Zugriff und Abgleich benötigen keine dauernde Abfrageschleife.

## Priorität

`send_message`, `delegate` und `ask_human` nehmen optional `priority`: `urgent`, `normal` oder `low`. Ohne Angabe gilt `normal`. Ein dringender Auftrag startet seinen Empfänger ohne Ruhefenster und steht in „Braucht dich“ vorn. `list_messages` und `read_thread` nennen `priority`, wenn sie gesetzt ist, bei `ask_human` unter `question`.

## Begrenzt auf eine Antwort warten

V2.1 bietet externen Teilnehmern optional `wait_for_reply`. Für `parent_id` die eigene Nachrichten-ID angeben. Ohne Zeitangabe endet der Aufruf spätestens nach fünf Sekunden. Zulässig sind 1 bis 20.000 Millisekunden. Je Verbindung ist ein Warteaufruf gleichzeitig möglich. Weitere Warteaufrufe melden `busy`. Währenddessen bleiben andere Befehle auf derselben Verbindung verfügbar. Das Ergebnis enthält die Nachrichten- und die Unterhaltungs-ID der Antwort. Bei Fristablauf gilt `expired`. Widerruf, Ablauf der Freigabe und Trennung beenden den Vorgang ebenfalls. Es entsteht kein Modellaufruf. Für längere Wartezeiten die Arbeit abgeben und später das Postfach lesen.

~~~json
{"name":"wait_for_reply","arguments":{"parent_id":"<message_id>","timeout_ms":5000}}
~~~

## Parallele Aufträge und Fortsetzung

Bei `delegate` legt `continuation` die Ergebnisbedingung fest. `none` ist die Vorgabe. Für `first` und `all` beantrage die zusätzliche Freigabe `continue`. Mehrere Ziele erfordern `round`. Jeder Empfänger übernimmt separat, veröffentlicht mit seiner eigenen `claim_id` eine passive Antwort und bestätigt diese mit `acknowledge`, Phase `completed` und `result_id`. Eine Eingangsbestätigung, eine Statusmeldung oder eine unbelegte Datei erfüllt die Bedingung nicht.

~~~json
{"name":"delegate","arguments":{"idempotency_key":"vergleich-1","title":"Vergleich","to":["agent:reviewer","agent:tester"],"goal":"Änderung prüfen","source":"Vorlage","decisions":[],"artifacts":[],"open_questions":[],"next_step":"Ergebnis veröffentlichen","continuation":"all"}}
~~~

Der Auslöser in `list_messages` trägt einmalig `continuation_summary` mit `order_id`, `condition` und `result_ids`. Im Auftragsdialog führen die Verweise zu den tatsächlichen Nachrichten. Weitere Ergebnisse bleiben in der Historie. An ein Postfach oder einen Menschen geht die Übersicht ohne neuen Modellaufruf. Ein verwalteter Agent darf nur mit belegter eigener Weitergabe, gültiger Freigabe und passendem Profil einmal weiterarbeiten.
