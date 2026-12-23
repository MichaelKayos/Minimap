# App, Kern und Plugins gemeinsam integrieren

Architekturreview vom 21. Dezember 2026 · [Schnittstellen und Abnahme](schnittstellen.md) · [Vertragsproben](pruefen.cjs) · [Merge-Probe](integration.cjs)

[Implementierungsplan mit 19 Tickets](../../specs/plugin-app-core.md) · Die Wiederholungsprüfung auf #288 bei 11c648cd7 bestätigt die unten dokumentierten zehn Abweichungen. Die folgenden Zahlen und Zeilenverweise beziehen sich auf den ursprünglichen Reviewstand.

**Empfehlung.** Zuerst die Regeln für Zuständigkeit, Start und Ausfall gemeinsam festlegen. Danach die Änderungen aus #288 und #289 entlang dieser Regeln zusammenführen. Noch keine neuen Schreib- oder Eingriffsrechte für Studio-Erweiterungen freischalten. Die Proben zeigen, dass der betroffene Ordner, die Reihenfolge und die erforderlichen Prüfungen in mehreren Übergängen verloren gehen können.

| Prüfstand | Was er beiträgt | Was für die Integration zählt |
| --- | --- | --- |
| [main · 1d784d2ec](https://github.com/MichaelKayos/Minimap/blob/1d784d2ecd18f7654c0748d70cfdf367f115c303/docs/architecture.md) | App verdrahtet Adapter und Ports. Vier Kern-Plugins haben gemeinsame Definitionen, eigene Bereiche und eine geprüfte Startreihenfolge. | Diese Garantien erhalten. Den Umfang der tatsächlich übergebenen Abhängigkeiten prüfen. |
| [#288](https://github.com/MichaelKayos/Minimap/pull/288) · edf0eb492 | Plugins deklarieren Ereignisse. Workflows erhalten Auslöser, Wartepunkte und Eingriffe. Git wird ein festes Kern-Plugin. | Zuständigkeit auch beim Nachlesen, während eines Neustarts und beim Wechsel der Umgebung prüfen. |
| [#289](https://github.com/MichaelKayos/Minimap/pull/289) · c7474ec88 | Gemeinsamer Beschreiber, Start bei Bedarf, Fähigkeiten und Anbieter über den Host. | Die Registrierung einer Fähigkeit von der Verfügbarkeit einer konkreten Instanz trennen. |

Die Git-Stände sind festgehalten. Ein PR kann sich danach ändern. Es gab keinen produktiven Start einer Erweiterung, keine echte Agentensession und keinen Merge in einen Arbeitsbranch.

Der [Nachtrag zum gemeinsamen Stand](ausgangsstand.md) dokumentiert die Wiederholung auf abe4cc3e0. Bei einem gemeinsamen Kandidaten vergleicht das Skript die Auslieferung beim Nachlesen nur einmal. Damit ergeben sich zwölf statt dreizehn Vergleiche.

## Integrationsprobe

| Vergleich | Konfliktdateien | davon `src/` | davon `tests/` |
| --- | ---: | ---: | ---: |
| main mit #288 | 0 | 0 | 0 |
| main mit #289 | 23 | 9 | 8 |
| Virtueller Stand main mit #288, darauf #289 | 68 | 38 | 21 |

86 Pfade ändern sich in beiden PRs gegenüber ihrem jeweiligen gemeinsamen Vorfahren mit main. Davon sind 48 Quelldateien. Die 68 Konflikte sind Git-Dateikonflikte, keine Fehlerzahl. Besonders betroffen sind `src/main/app/compose.ts`, `src/main/ipc/plugins/define.ts`, `src/shared/plugins/define.ts`, `src/extension-host/run.ts`, die öffentliche Schnittstelle und die generierten Typen. Die Reihenfolge der Tabellenzeilen ist ein Integrationsvorschlag, keine Aussage über einen bereits getesteten gemeinsamen Build.

## Was main bereits gut löst

- [Namenskollisionen](https://github.com/MichaelKayos/Minimap/blob/1d784d2ecd18f7654c0748d70cfdf367f115c303/src/shared/plugins/registry.ts#L111) werden beim Zusammenbau erkannt. Die Kernliste und die Haupt- und Renderer-Teile prüfen ihre Vollständigkeit typseitig. #289 verbessert diese Kopplung über [ID statt Listenposition](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/src/main/ipc/plugins/index.ts#L14).
- [Ein eigener Scope pro Plugin](https://github.com/MichaelKayos/Minimap/blob/1d784d2ecd18f7654c0748d70cfdf367f115c303/src/main/ipc/plugins/define.ts#L186) räumt Ressourcen bei einem Startfehler auf. Der Kontrollfall M1 hat genau eine Freigabe und einen fehlgeschlagenen Start beobachtet.
- Die [Importprüfung](importe.cjs) fand an allen drei Ständen keine direkten gegenseitigen Importe zwischen verschiedenen Plugin-Ordnern. Sie prüft relative Pfade und `@src/` in TypeScript, JavaScript und Vue-Skripten. Zusammengesetzte Pfade, andere Aliase und Objektzugriffe werden nicht erfasst. Von 3.688 Dateien auf main und 3.075 auf #289 wurde keine beanstandet. In 3.732 Dateien auf #288 gab es die vier unter M3 erläuterten Treffer.

## Standards

Zwei getrennte Reviews betrachteten Architekturregeln und Spezifikationen. Die folgenden Resultate stammen zusätzlich aus kleinen Proben mit echten Modulen und Testadaptern. Die Zuordnung zum gewünschten Verhalten steht jeweils unmittelbar beim Befund.

| ID | Befund | Korrektur und Gegenprobe |
| --- | --- | --- |
| A3 · P1 | Beim Abbruch setzt [lost](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/ipc/plugins/extension-host.ts#L198) den laufenden Host zurück. [interceptors](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/ipc/plugins/extension-host.ts#L266) liefert bis zum Wiederaufbau keine Einträge. [beforeRun](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/workflows/intercept/gate.ts#L109) sieht deshalb keinen Grund zu warten. Gemessen wurden 1 → 0 → 1 Einträge und kein Halt. | Die verpflichtende Registrierung unabhängig vom Prozess führen. Fehlende Verbindung bedeutet ausgefallene Prüfung. Vor Start und Aufgabe bei Ausfall anhalten, wie in [ADR 0033](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md#L38) festgelegt. Eine bewusst deaktivierte Erweiterung ist ein eigener Fall. |
| B1/B2 · P1 | [gatedEvents](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/src/extension-host/activation.ts#L37) hält die beim Start registrierten Handler fest. [flush](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/src/extension-host/activation.ts#L57) liefert je Handler statt je Ereignis. Aus 1, 2, 3 wird 1, 3, 2. Der bereits abgemeldete erste Handler erhält noch 1 und 3. | Eine Warteschlange in Eingangsfolge führen. Vor Auslieferung die Registrierung prüfen. Bei Abmeldung, Fehlschlag und Abschluss die zugehörigen Referenzen lösen. Getrennt testen, dass zwei absichtlich gleiche Anmeldungen erlaubt bleiben. |
| A1 · P1 | In [live](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/extension-host/events.ts#L57) wird die ID bereits vor dem Puffern als verarbeitet markiert. [catchUp](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/extension-host/events.ts#L87) schickt dasselbe Ereignis erneut durch diese Prüfung. Ein einzelnes neues Ereignis während eines leeren Nachlesens kommt nullmal an. Auf main und #289 kommt es einmal an. | Empfang und erfolgreiche Auslieferung getrennt führen. Erst nach Abgleich mit dem Journal einmal je ID ausliefern. Mit einem und mehreren Einträgen sowie überlappenden Filtern prüfen. |
| A2 · P2 | [Der Host](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/extension-host/events.ts#L64) merkt sich das angeforderte Abo zusätzlich zum [Abonnementvertrag](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/shared/contract/events/subscribe.ts#L165). Nur letzterer entfernt es beim Transportfehler. Zwei Anmeldungen bewirken im Versuch nur eine Anfrage. | Die Entscheidung über Neuversuche im Vertrag bündeln. Nach einem Transportfehler muss die nächste Anmeldung erneut anfragen. Die lokale Verteilung darf dabei keine Doppelzustellung erzeugen. |

### Kapselung und Wartbarkeit

**M2 · Architekturentscheidung.** [routeAll](https://github.com/MichaelKayos/Minimap/blob/1d784d2ecd18f7654c0748d70cfdf367f115c303/src/main/ipc/routes/all.ts#L269) reicht mit `...parts` sämtliche Routenabhängigkeiten an den Starter. [run](https://github.com/MichaelKayos/Minimap/blob/1d784d2ecd18f7654c0748d70cfdf367f115c303/src/main/ipc/plugins/define.ts#L172) gibt das gesamte Objekt weiter. #289 führt zwar den Kontext ein, reicht in [core: parts](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/src/main/ipc/plugins/define.ts#L248) aber nach wie vor dasselbe Objekt durch. Im Kontrollversuch sieht ein internes Test-Plugin beide Testschlüssel. Die Typprüfung und `tests/lint/core-glieder.test.ts` aus #289 helfen gegen unbeabsichtigte Verwendung. Sie reduzieren den tatsächlichen Objektumfang nicht. Dieser Befund betrifft vertrauenswürdige Kern-Plugins und belegt keinen Zugriff eines Nutzer-Plugins auf das App-Objekt.

**M3 · Sonderweg Git.** Die [Architekturregel](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/docs/architecture.md) nennt die jeweilige Liste als Eingang in das Plugin. #288 enthält zusätzlich vier relative Importe aus App und Router in Git-Interna, darunter zwei Typimporte. Betroffen sind `app/app-parts.ts:37`, `app/compose.ts:18`, `app/inbox-stdio.ts:21` und `ipc/routes/all.ts:48` unter `src/main/`. [createGit](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/ipc/plugins/git/service.ts#L157) gibt neben dem Port auch `internals` zurück. Die feste Rolle von Git ist entschieden. Entweder kapselt ein einzelner Verdrahtungspunkt die Ausnahme oder die öffentlichen Verträge wandern an den Port. Ein weiteres festes Plugin sollte keine neuen Importe in den Router erfordern.

## Spec

| ID | Anforderung und beobachtetes Verhalten | Korrektur und Gegenprobe |
| --- | --- | --- |
| A4 · P1 | [Ticket 129](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/.scratch/architecture/issues/129-workflows-starten-auf-ereignisse.md#L28) verlangt, dass die Erweiterung läuft und vertraut ist. [Die Verteilung](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/ipc/routes/workflow-runs.ts#L101) weckt alle offenen Umgebungen. Für `ext.*` kennt [payloadFields](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/shared/workflows/trigger-events.ts#L37) keine Umgebungsfelder. Die isolierte Auswahl in B erzeugte für ein Ereignis mit A in der Nutzlast einen Startkandidaten. | Die Herkunft aus der registrierten Instanz ermitteln und unveränderlich mitführen. Im Zielordner Aktivität und Vertrauen prüfen. Eine Nutzlastangabe ersetzt keine vom Kern bestätigte Herkunft. Ein echter Arbeitsstart über zwei Fenster wurde nicht ausgeführt. |
| A6/A7 · P1 | [Der Live-Weg](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/workflows/triggers/index.ts#L217) prüft die Laufzugehörigkeit, [replayed](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/workflows/triggers/wait.ts#L37) nur den Filter auf der ersten Seite. Ein fremder Lauf wurde live abgewiesen, beim Wiederöffnen aber akzeptiert. Ein passender lokaler Treffer auf Seite zwei blieb aus. | Live und Journal durch dieselbe fachliche Zulässigkeitsprüfung schicken. Bis zum Treffer, Ende oder explizit gespeicherten Fortsetzungspunkt lesen. Lokalen Treffer, fremden Lauf und abgelaufenen Cursor testen. |
| A5 · P2 | [eventLineage](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/workflows/triggers/events.ts#L97) und [ownRun](https://github.com/MichaelKayos/Minimap/blob/edf0eb4920072320398a4852e079a8327c1d23d2/src/main/workflows/triggers/events.ts#L116) lesen jedes Textfeld `run` als Workflow-Laufkennung. Der zulässige Beispielwert `finished` eines eigenen Ereignisses wird dadurch als fremder Lauf verworfen. | Die Bedeutung an den Ereignistyp und sein Schema binden. Dasselbe Feld in einem eigenen Ereignis bleibt Fachdaten. |
| B3 · P1 | [Ticket 35](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/.scratch/erweiterungen/issues/35-haupt-faehigkeiten-ueber-den-erweiterungs-host.md#L65) verlangt die gleiche Anbieterwahl in Fenster und Hauptprozess. Der Host verwendet [eine globale Liste](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/src/main/app/extension-host-parts.ts#L176). [providersOf](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/src/main/ipc/plugins/host-capabilities.ts#L68) entfernt doppelte IDs vor der Auswahl der Umgebung. Bei A mit z und B mit a,z erhielt z.B den Aufruf, erwartet war a.B. | Zuerst auf erlaubte Instanzen für die Zielumgebung begrenzen, dann sortieren und auswählen. Derselbe Resolver speist Fenster und Hauptprozess. Mit vertauschter Öffnungsreihenfolge prüfen. Die Probe betraf die Reihenfolge innerhalb von B, keine Zustellung an A. |

## Nachstellen

Aus dem Repository mit installierten Abhängigkeiten und den drei lokal verfügbaren Git-Ständen ausführen.

```powershell
node .scratch/architecture/research/plugin-app-core/integration.cjs
node .scratch/architecture/research/plugin-app-core/importe.cjs
node .scratch/architecture/research/plugin-app-core/pruefen.cjs --check
```

Die Integrationsprobe schreibt Git-Objekte in einen eigenen temporären Ordner und entfernt ihn. Die Importprüfung akzeptiert optional eine vollständige Commit-ID als erstes Argument und meldet dann bei Treffern Exit 1. Sie ergänzt die vorhandenen Fallow- und Lint-Regeln. Die Vertragsprobe transpiliert lokal die untersuchten TypeScript-Module im Speicher. Sie verwendet synthetische Ereignisse, Verbindungen und Anbieter. Sie ist nur für überprüfte Git-Stände gedacht und stellt keine Sandbox dar.

Am Prüfstand ergaben sich **13 Vergleiche, davon 10 mit Abweichung**. M2 ist eine zusätzliche Beobachtung ohne Bestehenswertung. Ohne `--check` wird nur berichtet. Mit `--check` ist Exit 1 bei Abweichungen beabsichtigt, Exit 2 bezeichnet einen Ausführungsfehler der Proben. Für einen geprüften gemeinsamen Stand kann `--candidate=<vollständige lokale Commit-ID>` die beiden PR-Module ersetzen. Die Kontrolle für main bleibt fest. Nach einer Schnittstellenänderung sind die Testadapter an die neuen Verträge anzupassen.

Keine Hochrechnung auf die gesamte Testsuite. Der gemeinsame Stand enthält ungelöste Konflikte. Die Proben ersetzen weder einen Build nach deren Auflösung noch einen Lauf mit mehreren echten Fenstern.
