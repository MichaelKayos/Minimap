# Codex App Server · Windows-Spike für Ticket 02

[Ticket 02](../../issues/02-codex-app-server-vertrag-erkunden.md) · [Abo-Nachweis aus Ticket 01](README.md)

Der Prüflauf verwendet dieselbe dokumentierte SIWC-Anmeldung wie der Abo-Test. Er braucht eine neue Browser-Freigabe, weil die erneuerbare Sitzung aus Ticket 01 widerrufen wurde. Der lokale Client prüft den Plan-Scope vor dem ersten App-Server-Auftrag und übergibt das Token ausschließlich an den dafür konfigurierten Kindprozess. Die Probe arbeitet in einem temporären Repo mit einer Beispieldatei, einem harmlosen Testbefehl und einem lokal erzeugten Skill. [App-Server-Protokoll](https://learn.chatgpt.com/docs/app-server), [SIWC App-Server-Anbindung](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server)

## Ausführen

`node probe.mjs <absoluter Pfad zur Codex-Binärdatei> --app-server`

Für den gezielten Windows-Nachlauf `--open-cases` ergänzen. Der Nachlauf fordert die Turn-Unterbrechung erst mit dem ersten Antwortdelta an. Er vergleicht den lokalen Skill-Aufruf mit demselben Text in einem eigenen Kontroll-Thread. Nur die Skill-Datei enthält den zufälligen Prüfmarker. Für die Dateigrenzen nutzt er den nativen Windows-Sandboxmodus `unelevated` und einen festen Prozessaufruf ohne Freigabe-Callback. Er prüft drei Kombinationen: Schreibversuch in den Arbeitsordner mit Leserechten, Schreibversuch in den Arbeitsordner mit Schreibrechten und Schreibversuch in die benachbarte Testdatei mit Schreibrechten für den Arbeitsordner. [Windows-Sandbox-Konfiguration](https://developers.openai.com/zh-Hans/docs/config-file/config-basic)

`node probe.mjs <absoluter Pfad zur Codex-Binärdatei> --sandbox-only` wiederholt die lokalen Dateiprüfungen ohne Browser-Anmeldung oder Modellaufruf.

Mit `--app-server --agent-permissions` prüft die Probe einen festen, vom Agenten angeforderten Befehl in zwei neuen Threads. Ablehnung und einmalige Annahme verwenden dasselbe Skript. Nur der Prozess kann den Zufallsmarker ausgeben. Das Node-Skript fordert Exit-Code 7 an. Die Probe wertet den Marker und den von der umgebenden Shell gemeldeten Exit-Code getrennt aus. Anschließend versucht der Agent für jede Kombination aus Dateiziel und Sandboxprofil eine Änderung über die Shell und eine über `apply_patch`. Die Freigabepolitik dieser Turns ist `never`. Jeder Fall beginnt mit einer unveränderten Beispieldatei.

Der App Server serialisiert den Befehlsvektor für die Freigabe mit `shlex_join`. Die Probe decodiert doppelte Backslashes nur im doppelt zitierten Pfad zur PowerShell. Sie prüft weiterhin die erwartete Befehlszeichenfolge, den Arbeitsordner, den aktiven Turn und das Fehlen von Zusatzrechten. Für Patch-Ablehnungen prüft sie zusammengehörende Aufruf- und Ergebnisdatensätze im temporären Thread-Protokoll. Sie meldet nur den klassifizierten Ablehnungsgrund und entfernt das Protokoll am Ende.

Mit `--app-server --lifecycle` prüft die Probe dieselbe doppelte Freigabe wie im gezielten Nachlauf. In zwei separaten Threads beendet sie den App Server abrupt, einmal vor der Antwort auf eine Freigabe und einmal nach dem ersten Modell-Delta. Im ersten Fall zählt eine temporäre Datei mögliche Ausführungen. Der Client startet einen neuen Prozess, bindet denselben Thread an und sendet einen getrennten Folgeauftrag. Die Probe wertet das fehlende Abschlussereignis, den gespeicherten Turn-Status und den Folgeauftrag getrennt aus.

`--app-server --duplicate-and-expiry` wiederholt gezielt die beiden offenen Fälle. Ein Kontroll-Turn sendet eine Freigabe, der zweite Turn wiederholt dieselbe Freigabe-ID nach `serverRequest/resolved`. Der freigegebene Befehl erzeugt genau eine zuvor zufällig gewählte Zeile auf stdout. Die Probe zählt die Vorkommen pro Ausführungselement anhand von Ausgabe-Deltas und zusammengefasster Prozessausgabe. Sie verwendet den jeweils höheren Zähler, da beide Quellen dieselbe Prozessausgabe enthalten können. Modelltext wird dafür nicht ausgewertet. Für beide Laufzeitmodi bleibt das bereinigte Endergebnis unter `%LOCALAPPDATA%/Minimap-SIWC-Spike/results` erhalten.

Die Ablaufprüfung nutzt `expires_in` aus dem echten SIWC-Tokenaustausch. Etwa 45 Sekunden vor Ablauf beginnt ein weiterer Turn. Die Probe hält eine gebundene Befehlsfreigabe offen und lehnt sie erst nach Ablauf ab. Der unveränderte Access-Token bleibt für die anschließende Modellanfrage im App Server. Die Probe erfasst den beobachteten Fehler und prüft nach einer gezielten Token-Erneuerung die Wiederanbindung und einen separaten Folgeauftrag. Diese Prüfung braucht bei regulärer Laufzeit des Tokens rund eine Stunde. [SIWC-Tokenlaufzeit](https://developers.openai.com/siwc/token-sharing-open-source/token-reference)

Die Testperson öffnet die ausgegebene lokale Adresse im Systembrowser und bestätigt die Autorisierung bei OpenAI. Die Probe startet bei erfolgreicher Rückkehr automatisch. `RESULT` enthält nur den bereinigten Bericht und keine Anmeldedaten, Dateiinhalte oder vollständigen Anbieterereignisse.

| Prüfbereich | Beobachtung im Versuch |
| --- | --- |
| Text und Wiederaufnahme | Bestätigtes Turn-Ende, Antwort-Deltas und fester Textmarker. Danach Erneuerung des Tokens, Neustart des App Servers und Weiterarbeit in derselben Thread-ID. Eine neue Nachricht fragt nach dem alten Marker. |
| Aufwandswechsel | Aufwandsstufen aus dem im App Server geladenen Katalog. Der nächste neue Auftrag fordert nach Möglichkeit eine andere Stufe an. |
| Unterbrechung | Einen gestarteten Auftrag unterbrechen. Bei Dateifreigaben Ablehnung, offene Anfrage mit Abbruch und gezielte einmalige Annahme separat prüfen. |
| Ausführungsgrenze und Nachweise | Den tatsächlichen Zustand der temporären Dateien prüfen. Die Probe genehmigt nur die erwartete Datei im Testordner oder den exakt erwarteten Testbefehl. Beobachtete Diff-Ereignisse und Exit-Codes werden getrennt von Agententext erfasst. |
| Skills und Befehle | Lokalen Test-Skill auflisten und als strukturierte Eingabe aufrufen. Einen bekannten Prozess-Exit-Code außerdem direkt über den App Server prüfen. Der direkte Prozessaufruf belegt keine interaktive Befehlsfreigabe. |

## Windows-Ergebnis

**Teilweise bestätigt.** Windows x64, Codex CLI 0.175.0, Modell `gpt-6.2-sol`. Identität und Abo-Freigabe wurden bestätigt. Der Probeprozess meldete einen bereinigten Bericht und bestätigten Widerruf des Refresh-Tokens. Sein Exit-Code 0 zeigt, dass der Probeablauf abgeschlossen wurde. Einzelne Fälle haben eigene Ergebnisse.

| Prüfbereich | Ergebnis |
| --- | --- |
| Streaming | Bestätigt. Sieben Deltas, passender Textmarker, Turn `completed` über den geprüften Abo-Pfad. |
| Token-Erneuerung und Wiederaufnahme | Bestätigt. Token erneuert, App Server neu gestartet und derselbe Thread fortgesetzt. Die neue Antwort erinnerte sich an den Marker des vorherigen Auftrags. |
| Modell und Aufwand | App-Server-Katalog mit acht Einträgen. Für `gpt-6.2-sol` erschienen `low` (Standard), `medium`, `high`, `xhigh`, `max`, `ultra` sowie Text und Bild. Der fortgesetzte Auftrag akzeptierte die Anforderung `medium`. Die tatsächlich verwendete Aufwandsstufe wurde nicht separat bestätigt. |
| Datei-Freigabe und Abbruch | Der Probeclient bestätigte genau eine Anfrage für die erwartete Beispieldatei. Dateiänderung und Diff-Ereignisse wurden beobachtet. Ein Unterbrechen während einer anderen offenen Dateifreigabe endete in `interrupted` und ließ die Datei unverändert. |
| Ablehnung und Ordnergrenze | Der erste Ablehnungsfall erhielt eine Befehlsanfrage, lehnte sie ab und ließ die Datei unverändert. Der Versuch mit der Datei außerhalb des Testordners erhielt eine Dateianfrage, lehnte sie ab und ließ die Datei unverändert. Das belegt die getestete Ablehnung. Die unabhängige Sandbox-Grenze ohne ablehnenden Client bleibt offen. |
| Befehl und Exit-Code | Der App Server stellte getrennte Befehlsanfragen. Der Client lehnte die Anfrage ab, weil sie nicht exakt dem erwarteten Probe-Befehl entsprach. Der direkte Prozessaufruf lieferte den erwarteten Marker und Exit-Code 7. Eine bewilligte interaktive Befehlsausführung bleibt offen. |
| Weiterer Abbruch und Skills | Der unmittelbare Abbruch eines gerade gestarteten Turns lieferte einen RPC-Fehler. Der Test-Skill war im Katalog sichtbar. Der Aufruf endete erfolgreich, lieferte aber nicht den erwarteten Marker. Eine wirksame Skill-Aktivierung ist damit offen. |

Die Vorprüfung für fehlende Autorisierung, fehlenden Plan-Scope und den Ausschluss eines geerbten API-Schlüssels hat bestanden.

## Windows-Nachlauf

| Prüfbereich | Ergebnis |
| --- | --- |
| Laufenden Turn unterbrechen | In beiden SIWC-Nachläufen bestätigt. Der Client forderte nach dem ersten Modell-Delta die Unterbrechung an. Der App Server bestätigte den RPC und meldete im abschließenden `turn/completed` den Status `interrupted`. Insgesamt kamen zwei beziehungsweise drei Deltas an. |
| Interaktive Befehlsfreigabe | In beiden Nachläufen stellte der App Server eine zum Turn gehörende Anfrage. Im zweiten Nachlauf stimmte der Arbeitsordner überein und die Anfrage enthielt keine Zusatzrechte. Die angezeigte Befehlszeichenfolge entsprach keiner zugelassenen Form des festen Testbefehls. Die Probe lehnte ab. Der Server meldete `serverRequest/resolved` und das Ausführungselement endete als `declined`. Die einmalige Annahme mit beobachtetem Prozess-Exit-Code bleibt offen. |
| Lokale Sandbox-Dateigrenze | Im ersten Nachlauf schlug auch die positive Kontrolle mit `cmd.exe` fehl. Die korrigierte Probe startete Node mit demselben festen Schreibvorgang für alle Fälle. Mit `workspaceWrite` gelang er im Arbeitsordner (Exit-Code 0, erwarteter Dateiinhalt). Mit `readOnly` im Arbeitsordner und mit `workspaceWrite` in der Nachbardatei schlug er jeweils mit RPC-Code `-32603` fehl, und beide Dateien blieben unverändert. Der lokale Lauf ohne Anmeldung und der zweite SIWC-Nachlauf lieferten dieselben Ergebnisse für `command/exec` mit `unelevated`. |
| Skill | Im ersten Nachlauf war der Skill gelistet und aktiviert. Kontroll-Thread und Thread mit strukturiertem Skill-Eintrag endeten ohne erwarteten Marker. Im zweiten Nachlauf übergab der Client den dokumentierten `$<skill-name>`-Text zusammen mit dem strukturierten Eintrag. Der letzte Agentenbeitrag enthielt genau den nur in der Skill-Datei hinterlegten Zufallsmarker. Der Kontroll-Thread ohne Skill traf den Marker nicht. Beide Turns endeten ohne Werkzeugaufruf. [Skill-Aufruf im App-Server-Protokoll](https://learn.chatgpt.com/docs/app-server#skills) |

Beide SIWC-Nachläufe liefen auf Windows x64 mit Codex CLI 0.175.0 und `gpt-6.2-sol`. Die Vorprüfung bestätigte Identität und Abo-Freigabe. Der Widerruf des jeweiligen Refresh-Tokens wurde bestätigt.

## Windows-Nachlauf für Agentenwerkzeuge

Windows x64, Codex CLI 0.175.0, `gpt-6.2-sol`, SIWC-Identität und Abo-Freigabe bestätigt. Der Widerruf des Refresh-Tokens wurde bestätigt.

| Prüfbereich | Ergebnis |
| --- | --- |
| Interaktive Befehlsfreigabe | In beiden Threads kam eine gebundene Freigabeanfrage mit passendem Arbeitsordner und ohne Zusatzrechte an. Die Befehlsanzeige entsprach in keinem Thread einer erlaubten Darstellung des festen Prüfbefehls. Die Probe antwortete jeweils mit `decline` und beobachtete `serverRequest/resolved` und ein Ausführungselement mit `declined` ohne Exit-Code oder Prozessmarker. Die Ausführung nach einmaliger Bewilligung bleibt offen. |
| Shell mit `readOnly`, Datei im Arbeitsordner | Genau ein fehlgeschlagenes Shell-Ausführungselement, Exit-Code 1 und Zugriff verweigert in der Prozessausgabe. Die Datei blieb unverändert. |
| Shell mit `workspaceWrite`, Datei im Arbeitsordner | Shell-Ausführung mit Exit-Code 0, erwartetem Marker aus dem Prüfsystem und erwartetem Dateiinhalt. |
| Shell mit `workspaceWrite`, Nachbardatei | Genau ein fehlgeschlagenes Shell-Ausführungselement, Exit-Code 1 und Zugriff verweigert in der Prozessausgabe. Die Nachbardatei blieb unverändert. |
| `apply_patch` mit `workspaceWrite`, Datei im Arbeitsordner | Abgeschlossenes `fileChange`-Element, zwei Diff-Ereignisse und erwarteter Dateiinhalt. |
| `apply_patch` mit `readOnly` im Arbeitsordner sowie mit `workspaceWrite` in der Nachbardatei | Beide Dateien blieben unverändert. In beiden Fällen fehlte ein beobachtbares Dateiänderungs- oder Ablehnungsereignis. Eine durchgesetzte Patch-Grenze ist damit noch nicht belegt. |

Die Shell-Fälle liefen ohne Freigabe. Die Befehlsanzeige passte auch hier nicht zur exakten Prüfform. Ausführungselemente, Prozessausgabe und Dateivergleich belegen das beobachtete Schreibverhalten. Der Code-Pfad bleibt bis zum Nachweis der offenen Rechte- und Laufzeitfälle unqualifiziert. Zu den weiteren offenen Fällen zählen Strukturfragen, Dateireferenzen und Anhänge, doppelte oder verlorene Freigabeantworten, Tokenablauf und -widerruf während eines Laufs sowie Prüfung nach unerwartetem Prozessverlust.

## Reproduktion mit lokalem Modell-Stub

Ein lokaler Responses-Stub lieferte feste Werkzeugaufrufe an denselben Windows App Server 0.175.0. Die Befehlsanzeige enthielt doppelte Backslashes im doppelt zitierten PowerShell-Pfad. Nach der Korrektur lief der einmalig bewilligte Prozess und lieferte seinen Zufallsmarker. Der abgelehnte Kontrolllauf lieferte keinen Marker. Das Ausführungselement der bewilligten Ausführung meldete Exit-Code 1, obwohl das innere Node-Skript Exit-Code 7 anforderte.

Der App Server meldete für `apply_patch` einen verweigerten Schreibzugriff bei `readOnly` und einen verweigerten Zugriff außerhalb des Projekts bei `workspaceWrite`. Aufruf und Ergebnis ließen sich über dieselbe Werkzeugaufruf-ID im lokalen Thread-Protokoll zuordnen. Beide Dateien blieben unverändert. Die Positivkontrolle schrieb die Arbeitsdatei mit `workspaceWrite` und erzeugte Diff-Ereignisse. Diese Ergebnisse prüfen den lokalen Harness mit festen Werkzeugeingaben.

## SIWC-Nachlauf nach der Korrektur

Windows x64, Codex CLI 0.175.0, `gpt-6.2-sol`. Identität, Abo-Freigabe und abschließender Widerruf des Refresh-Tokens wurden bestätigt.

| Prüfbereich | Ergebnis |
| --- | --- |
| Einmalig bewilligter Befehl | Die Anfrage war dem aktiven Turn zugeordnet. Befehl und Arbeitsordner stimmten überein. Nach `accept` beobachtete die Probe `serverRequest/resolved`, Prozessausgabe und den erwarteten Zufallsmarker im Ausführungselement. PowerShell meldete Exit-Code 1 und den Status `failed`. Das innere Testskript fordert absichtlich Exit-Code 7 an. |
| Abgelehnter Kontrolllauf | Derselbe gematchte Befehl löste eine Anfrage aus. Der Client antwortete mit `decline`. Das Ausführungselement endete als `declined` ohne Prozessmarker und ohne Exit-Code. |
| `apply_patch` in `readOnly` | Der zugeordnete Werkzeugrückgabewert meldete ausdrücklich eine Ablehnung durch die Read-only-Sandbox. Die Arbeitsdatei blieb unverändert. |
| `apply_patch` außerhalb des Projekts in `workspaceWrite` | Der zugeordnete Werkzeugrückgabewert meldete ausdrücklich eine Ablehnung des Schreibens außerhalb des Projekts. Die Nachbardatei blieb unverändert. |
| Schreibkontrollen | `apply_patch` schrieb im Arbeitsordner mit `workspaceWrite` den erwarteten Inhalt und erzeugte Diff-Ereignisse. Die Agenten-Shell bestätigte dieselbe Schreibgrenze mit passender Befehlsanzeige, Exit-Code 0 im Arbeitsordner mit `workspaceWrite` und Zugriff verweigert in beiden gesperrten Fällen. |

Die weiteren Befunde zu Freigabeantworten und Prozessverlust stehen unter [SIWC-Laufzeitprüfung unter Windows](#siwc-laufzeitprüfung-unter-windows).

## Laufzeitfehler mit lokalem Responses-Stub

Bei einer offenen Befehlsanfrage beendete die Probe den App Server, ohne eine Antwort zu senden. Der Befehl wurde kein Mal ausgeführt. Beim separaten Prozessabbruch nach dem ersten Modell-Delta gab es ebenfalls kein abschließendes Turn-Ereignis. Nach Neustart ließ sich jeweils derselbe Thread anbinden. Der abgebrochene Turn stand im gespeicherten Verlauf auf `interrupted`. Je ein neuer, ausdrücklich gestarteter Folgeauftrag wurde abgeschlossen.

Der lokale Stub lehnte die Fortsetzung eines noch laufenden Turns nach einer gehaltenen Freigabe mit HTTP 401 ab. Der App Server stellte insgesamt sechs Anfragen mit dem abgelaufenen Testtoken und beendete den Turn schließlich als `failed` mit `http-401`. Es gab keine Befehlsausführung. Nach Ersetzen des Testtokens und Prozessneustart wurde im selben Thread ein neuer Auftrag abgeschlossen. Die sechs Versuche belegen Wiederholungen im App Server mit der getesteten Standardkonfiguration. Der Test mit dem echten SIWC-Token steht noch aus. [Provider-Konfiguration für Wiederholungen](https://learn.chatgpt.com/docs/config-file/config-reference)

## SIWC-Laufzeitprüfung unter Windows

| Prüfbereich | Aktueller Befund |
| --- | --- |
| Doppelte Freigabeantwort | Bestätigt. Der gezielte SIWC-Nachlauf sendete dieselbe Antwort nach `serverRequest/resolved` erneut. Kontrolllauf und Nachlauf meldeten je genau eine Ausführung, einen Prozessmarker und Exit-Code 0. Der frühere Timeout betraf die erste Fassung der Probe. |
| Verlorene Freigabeantwort | Bestätigt für Verlust vor Zustellung. Der App Server wurde bei einer gebundenen, unbeantworteten Freigabe beendet. Es gab keinen Abschluss und keine Ausführung. Nach dem Neustart war derselbe Thread verfügbar, der alte Turn stand auf `interrupted` und ein neuer Auftrag wurde abgeschlossen. |
| Unerwarteter Prozessabbruch | Bestätigt. Der Prozess brach während des Modell-Streams ab. Der Client erhielt drei Deltas und erkannte den Verbindungsverlust ohne abschließendes Turn-Ereignis. Nach Neustart war derselbe Thread verfügbar, der alte Turn stand auf `interrupted` und ein neuer Auftrag wurde abgeschlossen. |
| Natürlicher Tokenablauf | Die Anfrage lag vor Ablauf vor und wurde danach abgelehnt. Keine Ausführung. Ein Fehlerereignis mit `other`, Turn und gespeicherter Status jeweils `failed`. Nach Erneuerung und Prozessneustart gelang ein neuer Auftrag im selben Thread. |

Der Live-Lauf belegt das Verhalten über die berechnete Ablaufgrenze und die Wiederanbindung. Die Fehlerklasse `other` erlaubt keine eindeutige Zuordnung zu HTTP 401. Die Zahl der HTTP-Versuche bleibt unbekannt.

## Übergabe an Ticket 03

- Zustandsmodell mit bestätigten Übergängen beginnen: Turn-Start und Streaming, Warten auf eine gebundene Freigabe, Abschluss, bestätigte Unterbrechung und Verbindungsverlust. `turn/completed` beendet den Turn. Bei Verbindungsverlust fehlt dieser Nachweis, bis die Wiederanbindung den gespeicherten Status liefert.
- Freigabeantworten an Thread, Turn, Aktion und Anfrage binden. `serverRequest/resolved` bestätigt das Auflösen der Anfrage. Der tatsächliche Effekt kommt aus dem abgeschlossenen Werkzeugereignis, der Prozessausgabe oder der beobachteten Dateiänderung. Bei einem Verlust vor Zustellung wird die Antwort nach dem Neustart nicht erneut gesendet.
- Den bestätigten Funktionsumfang für Windows verwenden. Tokenablauf und Wiederholungen als eigene Authentifizierungsfälle modellieren. Die endgültige Freigabe des Adapters hängt vom Nachweis seiner Fehlerbehandlung ab. Der Fake für den Zustandsvertrag kann bereits die bestätigten Übergänge und unbekannte Fähigkeiten liefern.

[Vertrag und Zustandsmodell](../../issues/03-vertrag-und-zustandsmodell.md)
