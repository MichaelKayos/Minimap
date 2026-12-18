# Messbasis vor dem Anbieterumbau

Stand 12. Dezember 2026 für [Agent Providers 01](../../issues/01-basis.md). **Die erste Übersicht über 10.000 gespeicherte native Sessions braucht im Median 821 ms.** Im gleichen Prozess mit geladenem Register genügen 12 ms. Der größte gemessene Aufwand fällt vor dem ersten Anzeigen der Daten an. Eine neue Speicherlösung sollte zuerst die Übersicht laden und den Gesprächsverlauf erst beim Öffnen beziehen.

## Integrationsstand

Nachprüfung vor der Umsetzung am 12. Dezember 2026. Gegenüber dem geprüften Stand 92ec2dfb enthält `feature/native-agent-sessions` bei `d5b9d7dd` fünf weitere Commits. Die Änderungen betreffen die Benennung der nativen Schemas für Session, Anfrage und Nachricht, deren Verwendung im Vertrag, bei den Freigaben und im Session-Dienst sowie ergänzende Tests. Die unten aufgeführten Einstiegspunkte, Ports und das Format der gespeicherten Daten bleiben verwendbar. Die Tickets 03–12 stehen zu diesem Zeitpunkt weiterhin in der Bauspalte, 13–16 in der Triage.

`git rev-parse HEAD feature/native-agent-sessions` ergab für beide Referenzen `92ec2dfbcf8fafa5c5f0c74c59d01ad5dae2b12b`. `git diff --stat 92ec2dfb..feature/native-agent-sessions` war leer. Das ist ein Abgleich der Commits, keine Aussage über ungesicherte Arbeit anderer Arbeitskopien. Vor dem Zusammenführen erneut prüfen.

Die [nativen Tickets](../../../native-agent-sessions/issues/) 03–12 standen in der Umsetzung, 13–16 in der Triage. Die vorhandenen Wege bleiben während der Einführung lauffähig.

| Native Zuständigkeit | Vorhandener Weg und Anschluss für Agent Providers |
| --- | --- |
| 03 Vertrag und Zustand | `src/shared/contract/native.ts`, `src/main/ports/native-agent-provider.ts` und `src/main/ipc/routes/native.ts` erhalten. Derzeit vergleicht die Route beim Öffnen die Anbieter-ID mit genau einer Instanz. Im Register die berechtigte Instanz auflösen. |
| 04 Codex und Anmeldung | `src/main/app/host-parts.ts` baut den nativen Codex-Adapter neben dem Claude-Adapter. In `compose.ts` beide nach Fähigkeiten registrieren. Die App-Server-Verbindung bleibt im Adapter. |
| 05 Lokale Speicherung und Laufbesitz | `src/main/sessions/native-sessions.ts` bindet Ordner, prüft Verbindung, erzeugt UUID, öffnet beim Anbieter und prüft Konto, Session und Anbieter. Beim Zielmodell gemeinsame Reservierung vor dem ersten Warten, bestehende Bindungsprüfungen erhalten. |
| 06 Chat | `NativeChat.vue` und `NativeTranscript.vue` im Session-Feld weiterverwenden. |
| 07 Dialog und Workspace | `NewSessionDialog.vue` unterscheidet heute die Art und zeigt `NewAgentOptions`. Hier Anbieter pro Instanz wählen. `src/renderer/src/stores/sessions.ts` kombiniert Listen und wartet beim ersten Zusammenführen auf native Zeilen. Teilstände unabhängig liefern. |
| 08 Konfiguration | `NativeOptions.vue`, `NativeContext.vue`, `NativeDecision.vue` behalten ihren laufenden Auftrag. Neue Vorgaben nur auf künftige Aufträge anwenden. |
| 09 Ordner und Rechte | `nativeFoldersFor` in `src/main/app/native-lifecycle.ts` und Freigaben in `src/main/adapters/codex/approvals.ts` weiter prüfen. Umgebungsvorgaben können weiter einschränken. |
| 10 Review | `native-review.ts` und `NativeReview.vue` verwenden Belege aus Ereignissen. Beim Nachladen diese Zuordnung erhalten. |
| 11 Kontext | `src/main/sessions/native-context.ts` prüft Bezüge. Keine automatische Kontextübernahme bei Anbieterwechsel. |
| 12 Wiederherstellung | `native-recovery.ts` und `native-sessions.ts` trennen Nachweis einer laufenden Verbindung und Verbindungsverlust. Kein Start aus einem gespeicherten Zustand. |
| 13 Paketabnahme | Gesonderte Paketprüfung je Plattform. Diese Messung prüft keine Anmeldung oder echte Ausführung. |
| 14 ACP und 15 Claude nativ | Die jeweilige Qualifikation bleibt beim nativen Bereich. Hier erst nach positivem Nachweis als Fähigkeit anbieten. |
| 16 Übergabe | Bestehende Ordner- und Kontextübergabe nutzen. Ein bestätigter Wechsel des Schreibers und eine neue verknüpfte Session bleiben eigene Vorgänge. |

## Messaufbau

Aus dem Projektstamm mit Node 24 und den Projektabhängigkeiten ausführen.

```sh
node --max-old-space-size=1200 --expose-gc .scratch/agent-providers/research/basis/messung.mjs
```

Optional als letztes Argument einen anderen Checkout mit installierten Abhängigkeiten übergeben. Hier kam Valibot 1.6.0 aus einem bereits eingerichteten Checkout. Die TypeScript-Quellen stammen immer aus dem gemessenen Arbeitsbaum. Node löst die endungslosen Importe auf, die hier unbenutzten Vite-Pfade für CLI-Worker sind Platzhalter. Keine CLI, kein Netzwerk, keine fremden Sessions. Ein eigener temporärer Ordner enthält nur die erzeugte Datei und wird am Ende entfernt.

Referenzgerät Intel Core Ultra 9 185H, Windows x64 10.0.26300, Node 24.20.0. Die Messung lief parallel zu weiterer Entwicklungsarbeit. Jeder Lauf erzeugt ein neues Register. Eine gemeinsame synthetische Testdatei mit 18.770.782 Bytes enthält eine Umgebung und 10.000 gültige UUIDs, je einen kurzen Turn mit drei Ereignissen und 2.500 beendete Sessions. Der echte App-Datenadapter schreibt sie vor Beginn der Messung als `native-sessions.json` mit Version 1 und Format 1. Kein echter Projektordner wird geöffnet. Das Skript prüft Zeilenzahlen und Treffer.

## Messwerte

Wiederholung auf dem Entwurfszweig `caa59cda` mit denselben 10.000 Einträgen und sieben Wiederholungen nach dem ersten Durchgang. Mediane in Millisekunden für Erzeugen 0,09, erste Liste 823,00, weitere Liste 22,58, Titelfilter 5,67 und Rasterdaten 16,78. Die erste Liste blieb mit 724,53 bis 940,21 ms in allen sieben Durchgängen über dem Zielwert. Der Messaufbau bleibt eine Referenz für den Datenzugriff ohne IPC und Anzeige.

Je Phase Millisekunden. Erster Durchgang separat, danach sieben Wiederholungen im selben Node-Prozess. Vor jedem Durchgang explizite Speicherbereinigung. Die Datei ist frisch geschrieben, ein kalter Dateisystemcache ist damit **nicht** nachgewiesen.

| Phase | Erster Durchgang | Median der sieben | Langsamster der sieben |
| --- | ---: | ---: | ---: |
| `createNativeSessions` ohne ersten Zugriff | 0,26 | 0,09 | 13,38 |
| Erste `overview.list` pro Register | 1.247,32 | 820,70 | 1.351,00 |
| Weitere `overview.list` mit geladenem Register | 19,23 | 12,26 | 36,44 |
| Titelfilter mit `matches`, 2.000 Treffer | 4,93 | 6,59 | 10,69 |
| Aktive Einträge auswählen und `rasterTiles`, 7.500 Kacheldaten | 31,65 | 18,83 | 52,89 |

Das erste Lesen über `nativeStore` prüft synchron die vollständige JSON-Datei inklusive aller Verläufe. `registry()` baut für jeden Eintrag ein Gespräch auf. Erst danach filtert und sortiert `nativeOverview` die Zeilen der Umgebung. Änderungen schreibt `saveNative` als vollständigen Bestand, manche Aufrufe werden 250 ms gebündelt. Die Tabelle misst den Leseweg, keine laufenden Schreibkosten.

## Folgerung für Q100

Der erste Datenabruf überschreitet bereits allein das Ziel von 250 ms für die lokal gespeicherte Übersicht. Der zweite Abruf und der reine Titelfilter liegen unter ihren jeweiligen Budgets. Der Filter ist eine lineare Suche im Arbeitsspeicher. Eine indizierte Suche, IPC, Vue, tatsächlicher Bildaufbau, lange Historien und Claude-Erkennung sind hier nicht gemessen.

Für den Vorher-Nachher-Vergleich dieselben Testdaten und Messgrenzen beibehalten, den neuen Port über eine eigene Messvariante aufrufen und Zählwerte für gelesene Historien, Seiten und gleichzeitige Leser mitführen. Im Paket zusätzlich mit getrennten Testprofilen die Schritte `ready`, `window`, `first-paint` und `usable` aus `src/main/diagnostics/start-report.ts` je siebenmal mit frischem Prozess sowie bei warmem System messen. Bis dahin bleibt der geforderte Startzeitunterschied unter 100 ms offen. Das Erzeugen des Registers allein ist kein Maß für den Anwendungsstart.
