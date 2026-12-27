# PR 34 · Umsetzungsplan für die Wellen A–C

**Plan bestätigt, [Welle C und Korrekturen zur Prüfung](welle-c-pruefung.md).** Die [Nachprüfung von Welle A](welle-a-nachpruefung.md) bleibt dokumentiert. Die unabhängige Freigabeprüfung folgt nach gemeinsamer Abnahme. Das Urteil zum ursprünglichen Stand bleibt **NO-GO**. Der Plan aktiviert keinen Autopiloten. M15–M17 (native-agent-sessions/37–45) bleiben auch nach Abschluss der Wellen angehalten, bis der Nutzer sie gesondert freigibt.

Stand 13. Dezember 2026 · [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) · Kopf `228513c5b5113442f498feb18c78142d4f1644c6` · main `abb81a62a7d3563d9e97d9415859f3e27e331cb3`. Die [Ausgangsproben A–E](pruefprotokoll.md), [Einzelbefunde](befunde.md) und [Risiken R-01 bis R-03](zuverlaessigkeit-und-sicherheit.md) bilden die Vergleichsbasis. Für die spätere Ausführung gilt die dann aktuelle Basis. Der [separate Prüfauftrag](stabilisierung-review.md) beschreibt Übergabe, Nachweise und Entscheidung.

## 1. Reihenfolge und Arbeitsaufteilung

Die Tabelle ist eine empfohlene Aufteilung für den späteren Start. „Nach“ bezeichnet eine fachliche Voraussetzung. Eine gemeinsame Abnahme erlaubt parallele Vorarbeit. Die Wellen werden in der Reihenfolge A, B, C abgenommen.

| Schritt | Arbeit | Voraussetzung und Übergabe |
|---|---|---|
| 0 · Ausgangslage sichern | Integrationsverantwortliche Person erfasst PR- und main-SHA, lokale Änderungen, Plattformen und bestehende Fehler. Abweichungen zum Prüfstand zuerst bewerten. | Erst nach Umsetzungsauftrag. Der bereitgestellte Review-Arbeitsbaum lag auf main. Vor Änderungen prüfen, dass der Zielstand alle sechs Eingänge und die Reviewunterlagen enthält. |
| A1 · Reproduktion | Für IR-01–04 je einen fehlschlagenden Test aus den Proben A–D gewinnen. Gleichzeitig die C-Fehler am unveränderten Stand eingrenzen. | Die beobachtete Abweichung und die erwartete Garantie je Fall festhalten. Keine produktiven Konten, Modelle, Tickets oder Anbieterprofile verwenden. |
| A2 · Vier unabhängige Korrekturen | IR-01 Workflow, IR-02 Verlauf, IR-03 Ticketfassung und IR-04 Studio können getrennt bearbeitet werden. | Test vor und nach Änderung, jeweils mit Gegenfall. Gemeinsame Änderungen an Session-Lebensdauer oder Speichern zentral abstimmen. |
| A3 · Entwurfsrettung | IR-05 nach IR-02. Danach Abnahme A mit Neustart, zwei Fenstern und Schreibfehlern. | IR-04 liefert vergleichbare Bedienregeln. Es besteht keine technische Abhängigkeit von einem gemeinsamen Entwurfsspeicher. |
| B1 · Zuständigkeiten | IR-06 nach IR-01, IR-07 nach IR-03. IR-08 mit Probe E beginnen, IR-09 separat mit drei Startarten prüfen. | Vor der Verbindung von IR-06 und IR-08 festlegen, wer die Reservierung während und nach dem Start hält. Für IR-07 den gemeinsamen Zeitpunkt der letzten Prüfung festlegen. |
| B2 · Übergänge verbinden | IR-06 mit 07 und 08 in beiden Startreihenfolgen prüfen. IR-08 und 09 gemeinsam mit echtem Anbieterregister abnehmen. | Ein erfolgreicher Start hat genau einen Besitzer und eine nachvollziehbare Zuordnung. Kein stiller Wechsel des Ziels. |
| C1 · Befunde klären | IR-10, 15, 16 sowie R-01–03 und die offenen Umgebungsprüfungen. Vergleichsmessungen aus Schritt A1 heranziehen. | IR-10 mit IR-03/06/07, R-01 mit IR-02/06/08, R-02 mit IR-06 und R-03 mit IR-01/06 erneut prüfen. |
| C2 · Kandidat | Geprüfte Änderungen mit aktuellem main zusammenführen und den exakten Kandidaten festhalten. Alle relevanten Prüfungen an diesem Stand durchführen. | Vollständiges Nachweispaket an unabhängige Prüfer übergeben. Neue Änderungen ergeben einen neuen Kandidaten. |
| Abschluss | [Unabhängige Freigabeprüfung](stabilisierung-review.md) in eigener Sitzung. | Urteil zum konkreten SHA, gesonderte Entscheidung über Merge und Veröffentlichung. |

Vor parallelen Schreibern oder schweren Läufen freie Ressourcen und bereits laufende Arbeit gemäß AGENTS.md prüfen. Bei Engpässen nacheinander arbeiten. Je Arbeitskopie eine federführende Person für die Integration. Änderungen an `compose.ts`, Verträgen und gemeinsamen Testhilfen nacheinander integrieren. Fehlgeschlagene Prüfungen an der kleinsten betroffenen Änderung untersuchen und anschließend im Verbund wiederholen.

## 2. Welle A · Arbeit und Eingaben erhalten

### [IR-01 · Ende vor Neustart](../issues/01-stopp.md) · P0 · 2–4 PT

- **Einstieg.** In `src/main/workflows/monitor/index.ts` alle relevanten Übergänge vor ihrer Ausführung prüfen. Die aktive Wirkung kennt `dispatch.ts`, den fachlichen Zustand die Engine. Bestehende Auskunft über untergeordnete Läufe einbeziehen.
- **Verhalten.** Stoppen fordert Beendigung an. Solange eine betroffene Wirkung läuft, bleiben Abgleich, Neustart und Rücknahme gesperrt. Die Oberfläche zeigt den Grund. Nach bestätigtem Ende darf ein sicherer Schritt weitergehen. Bei ungewissem externem Ergebnis ist eine Klärung erforderlich. Ein Timeout allein gibt nichts frei.
- **Abnahme.** Probe A mit verzögertem Ende, stop und cancel, Eltern- und Kindlauf sowie zweitem Fenster. Vor Freigabe maximal ein aktiver Aufruf. Nach Ende und erforderlicher Klärung genau ein angeforderter Neustart. Späte Ereignisse dürfen den neuen Lauf nicht steuern.

### [IR-02 · Chatantwort sichern](../issues/02-verlauf.md) · P0 · 2–4 PT

- **Einstieg.** Fehler von `native-store.ts` über `native-sessions.ts` und `native-conversation.ts` bis zum Chat transportieren. Abschluss des Auftrags und letzte bestätigte Speicherung getrennt führen. Die Bündelung von Streaming-Ereignissen beibehalten.
- **Verhalten.** Antwort bleibt lesbar und kopierbar. Fehlgeschlagene Sicherung sichtbar kennzeichnen, erneutes lokales Speichern anbieten und vor Verlust beim Schließen warnen. Bei einem älteren Speichervorgang darf eine spätere Änderung nicht versehentlich als gesichert gelten.
- **Abnahme.** Probe B getrennt für zeitversetztes Schreiben und Abschluss ausführen. Speicher wieder freigeben, erneut sichern und neu starten. Text und Ergebnis sind vollständig, der Anbieter erhielt genau einen Auftrag. Bei dauerhaft nicht beschreibbarem Speicher bleibt die Rettung vor dem Schließen verfügbar. Ein harter Absturz kann ungesicherte Daten weiterhin vernichten.

### [IR-03 · Verbindliche Ticketfassung](../issues/03-ticketfassung.md) · P0 · 1–2 PT

- **Einstieg.** In `src/main/autopilot/start-ticket.ts` die gewählte Fassung mitführen und das Ergebnis von `git/new-worktree.ts` auswerten. Nach Vorbereitung die beabsichtigte und die tatsächlich verfügbare Fassung sowie die aktuelle Berechtigung und Eignung prüfen.
- **Verhalten.** Beim neuen Worktree führt eine fehlgeschlagene Übernahme trotz lesbarer HEAD-Datei zum Halt mit Pfad und Grund. Bei neuer Revision oder neuen Blockern die Auswahl neu bewerten. Bestehende bewusst weiterbearbeitete Worktrees behalten ihre Fassung gemäß Q24. Keine stillen Überschreibungen oder Löschungen.
- **Abnahme.** Probe C, zusätzlich geändertes Ticket während Vorbereitung, inzwischen blockiertes Ticket, verschwundener Ordner und unveränderter Kontrollfall. Null Starts mit unbekannter Grundlage. Nach Korrektur genau ein Start, ursprünglicher Ordner unverändert. IR-07 ergänzt die letzte Prüfung um die Zuständigkeit für das Ticket.

### [IR-04 · Studio-Kommentar erhalten](../issues/04-studiotext.md) · P0 · 1–2 PT

- **Einstieg.** In den Renderer-Stores `browser-tabs.ts` und `studio-notes.ts` den einzelnen Entwurf pro Umgebung dauerhaft seinem Ursprung zuordnen. Prototyp, Route, Auswahl, Viewport, Aufnahme, Text und gegebenenfalls Basisrevision erhalten. Ein wechselnder Tabindex reicht dafür nicht.
- **Verhalten.** Beim Tabwechsel und Schließen automatisch sichern, Browsergast freigeben und die Aufnahme bis zur Entscheidung behalten. Nur bei fehlgeschlagener Sicherung eine Rettungsentscheidung verlangen. Kein Absenden beim Schließen. Flüchtige Chatbelege getrennt halten.
- **Abnahme.** Probe D mit letztem Tab, eigenem Tab zwischen Nachbarn und Schließen links oder rechts. Neustart stellt denselben Kontext wieder her. Verwerfen entfernt nur den gewählten Entwurf. Abbrechen bei Speicherfehler erhält Eingabe und Tab.

### [IR-05 · Markdown-Auftrag wiederherstellen](../issues/05-reviewtext.md) · P1 · 2–3 PT · nach IR-02

- **Einstieg.** Revisionsgeschützte Speicherung in `use-native-draft.ts` und die Quellenprüfung in `stores/markdown-handoff.ts` verbinden. Lokal nur die zur Wiederaufnahme nötigen Texte, Referenzen, Revisionen und den Absendestand sichern.
- **Verhalten.** Nach Neustart darf der Nutzer weiterarbeiten. Quelle, Notizen, Sessionfolge, Konto und Ziel erneut prüfen. Bei Änderung Hinweise und eigene Ergänzungen behalten, veraltete Bezüge erkennbar machen. Keine frühere Versandfreigabe wiederherstellen. Unversendet, angenommen und ungewiss unterscheiden.
- **Abnahme.** Neustart vor Versand, nach Annahme und bei verlorener Bestätigung. Kein automatischer Versand, kein zweiter Auftrag, kein Überschreiben eines fremden Entwurfs. Entfernte Passage und Kontowechsel verhindern unbemerkte Übertragung. Fehlerbehandlung wie IR-02.

**Ausgang A.** Alle vier P0-Fälle mit ihren Gegenproben und der Markdown-Sonderfall sind belegt. Bei ungeklärtem Prozessende oder drohendem Datenverlust bleibt der betroffene Weg gesperrt. Kein P0 wird durch einen bloßen Warntext erledigt.

## 3. Welle B · Zuständigkeiten an den Übergängen

**Vier getrennte Entscheidungen.** Ein Gespräch hat höchstens eine schreibende Quelle. Das Ticket schützt vor Doppelvergabe. Die Arbeitskopie schützt vor unbemerkter Überschneidung. Der Prozessnachweis bestimmt, wann eine Belegung endet. Eine manuelle Ausnahme für den Ordner ändert die drei anderen Regeln nicht.

### [IR-06 · Schreibende Arbeit koordinieren](../issues/06-belegung.md) · P1 · 3–5 PT · nach IR-01

Die vorhandene Ordnerprüfung in `git/native-folders.ts` über `app/native-lifecycle.ts`, `ipc/routes/start-direct.ts` und `app/workflow-actors.ts` konsistent nutzen. Die Aufräumsperre in `git/worktree-use.ts` bleibt eine eigene Schutzfunktion. Physische Verzeichnisidentität einschließlich Alias, Symlink und Windows-Junction berücksichtigen. Prüfung und Übernahme müssen bei gleichzeitigem Start genau eine eindeutige Entscheidung liefern.

| Situation | Vereinbartes Verhalten |
|---|---|
| Getrennte Worktrees, nachweislich reine Leser oder normale Entwicklershell | Zulassen. Gewöhnliche Shells schützen weiter vor dem Entfernen ihres Ordners. |
| Zwei unterschiedliche manuell gestartete Schreiber im selben Checkout | Besitzer und Konflikt zeigen. Eigene Arbeitskopie bevorzugen, anderen Ordner anbieten. Fortfahren im selben Ordner nur nach ausdrücklicher Entscheidung für diesen Start. Beide Belegungen weiterführen. |
| Unbeaufsichtigter Schreiber bei Belegung | Zurückstellen und Grund anzeigen. Keine geerbte oder gespeicherte Ausnahme. |
| Gleicher Thread, ungeklärtes Prozessende oder Entfernen einer belegten Kopie | Keine manuelle Ausnahme. Sicheres Ende beziehungsweise unabhängige Freigabebedingung abwarten. |

Direkte Agenten-PTYs bei fehlendem Lesebeleg als potenzielle Schreiber behandeln. Vor Wirkung erneut prüfen, bei Fehlschlag genau einmal freigeben. Bei erfolgreichem Start bis zum bestätigten Ende halten. Beide Startreihenfolgen, zwei Fenster, gleichzeitige Anfragen, Abbruch, fehlgeschlagenen Start und das Ende nur eines von zwei bewusst zugelassenen Schreibern testen. Kein Anspruch auf Kontrolle fremder Editoren.

### [IR-07 · Doppelvergabe verhindern](../issues/07-warteschlange.md) · P1 · 2–3 PT · nach IR-03

`app/autopilot-parts.ts` und `compose.ts` sollen dem Wächter eine gemeinsame Hauptprozesssicht auf Terminal- und native Sessions liefern. Änderungen an Verknüpfungen und Lebenszustand wecken die Prüfung. Keine zweite dauerhaft gespeicherte Sessionliste und kein Modellaufruf zur Auswahl.

- **Lebend, auch frei oder wartend.** Zuweisung halten, Grund und Einstieg zur Session anbieten.
- **Ungewiss oder unvollständig.** Halten. Insbesondere darf eine unbekannte Position in `native-overview.ts` nicht als sicher beendet gelten.
- **Bestätigt beendet.** Eignung neu prüfen. Historie erhalten. Kein Start allein aufgrund eines Ende-Ereignisses.

Ticketanspruch und letzte Prüfung unmittelbar vor Start koordinieren. Die Reihenfolge mit IR-03 und IR-06 so testen, dass eine während der Vorbereitung neu verknüpfte Session auch bei anderem Zielordner gewinnt. Bei geändertem Status oder Berechtigungsentzug keine Wirkung. Nach Freigabe höchstens ein Start. Beide Anbieter und ein unabhängiges Ticket als Gegenfall.

### [IR-08 · Übergabe autorisieren](../issues/08-terminal.md) · P1 · 1–2 PT

In `app/provider-registry.ts` und `sessions/native-handoff.ts` die native Quellbindung erhalten und das Ziel über seine eigene registrierte Zielart prüfen. Vor Bestätigung und unmittelbar vor Wirkung Quelle, Sessionfolge, Konto, Ziel, Ordner und Richtlinie erneut validieren. „Terminal daneben“, „Arbeit übergeben“ und „Gespräch fortsetzen“ unterscheidbar machen. Nur ausgewählte Inhalte übertragen. Das Ziel verwendet seine eigene Konfiguration und seine eigenen Rechte.

**Mit IR-06 gemeinsam abnehmen.** Die Übergabe hält bereits eine Reservierung. Beim Start muss die Zuständigkeit ohne Lücke und ohne zweite konkurrierende Anforderung auf den Prozess übergehen. Probe E mit echter Registrierung und Ersatzadaptern für native und unterstützte Terminalziele. Abbruch, Widerruf auf beiden Seiten, Ordnerwechsel und Doppelklick prüfen. Vor Bestätigung null Starts, danach genau einer. Ungewisse Annahme sichtbar halten und nie automatisch wiederholen.

### [IR-09 · Studio-Start zuordnen](../issues/09-prototyp.md) · P1 · 2–3 PT

Die Startabsicht durch `NewSessionDialog.vue`, `EnvironmentDialogs.vue`, `stores/new-session.ts` und `stores/studio.ts` mitführen. Bestätigte Session-ID und stabile Auftragskennung verwenden. Gleicher Name und Prompt dürfen zwei Starts nicht verwechseln. Prototyperstellung, bestehende Zuordnung, Zustellung und Ergebnisbericht getrennt als Fähigkeiten bewerten.

- Unterstützte Starts ergeben genau eine Zuordnung. Nicht erfüllbare Absichten vor dem Start mit Grund sperren. Kein stiller Anbieterwechsel.
- Bei erfolgreichem Start und fehlgeschlagener Zuordnung die Session erhalten und nur die Verknüpfung reparieren. Abbruch vor Start hinterlässt weder Prozess noch verwaisten Prototyp.
- Traditionelles Terminal, nativer Chat und direkte CLI mit bevorzugtem Ziel, Zwischenfrage, Abbruch und Zuordnungsfehler prüfen. Den gemeinsamen Browser-Host behalten.
- **Vollständige native Rückmeldungszustellung bleibt [Studio 23](https://github.com/MichaelKayos/Minimap/blob/228513c5b/.scratch/design-studio/issues/23-zustellung-im-agenten-chat.md).** Keine Chips, Warteschlange oder neuen Zustellprotokolle aus diesem Plan ableiten.

**Ausgang B.** Produktionsverdrahtung mit simulierten Außenstellen für IR-06–09 bestanden. Manuelle Ausnahme, unbeaufsichtigte Sperre und Zuordnungsreparatur sind in getrennten Fällen nachgewiesen. Die gemeinsame Abnahme darf nicht allein auf Webtransporten beruhen.

## 4. Welle C · Diagnose und Freigabenachweise

**Verbindliche Regeln C1–C7.** Erst die Ursache belegen. Die ursprünglichen Zusicherungen erhalten. Schreibzugriff auf einen Thread erst nach positivem Nachweis wieder zulassen. Jeder von Minimap verwaltete Commit enthält exakt den bestätigten Stand. Terminals unabhängig und sicher wiederanbinden. CI anhand von Messungen verbessern und Produktbudgets beibehalten. Das Urteil gilt für den tatsächlich geprüften gemeinsamen Kandidaten.

### Ausgangslage am geprüften Kopf

Die im [ursprünglichen Bericht](release-readiness.md) offenen Jobs sind abgeschlossen. [Electron und Pakete](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327) und [Qualität](https://github.com/MichaelKayos/Minimap/actions/runs/49164095287) ergaben **7 erfolgreich, 6 fehlgeschlagen, 3 abgebrochen, 1 übersprungen**. Der macOS-Lauf mit Node 26 bestand. Windows erreichte beim Webtest die 25-Minuten-Grenze. Das macOS-Paket und die gesonderte macOS-Unit-Prüfung bekamen keinen Runner. Diese drei Nachweise fehlen. Die folgenden Aufgaben trennen diese Lücken von reproduzierten Produktproblemen.

### Diagnoseaufträge

| Auftrag | Untersuchung am Ausgangsstand | Abschlussbedingung am Kandidaten |
|---|---|---|
| [IR-10](../issues/10-zweiter-start.md) · 1–3 PT | Beide Systeme meldeten beim zweiten Autopilot-Start `start-failed / busy`. `reserveAutomaticFolder` fasst fehlende Liste, fehlenden Pfad, Belegung und fehlgeschlagene Übernahme zusammen. Fensterende, Prozessnachweis, Halter, tatsächliche Ordneridentität und erneute Auflistung zeitlich trennen. Gleiche und frische IDs mit gleichem und anderem Ordner kreuzen. | Auf Windows und macOS gleiche und frische ID je zehnmal prüfen. Lebender Vorgänger blockiert, nach bestätigtem Ende genau eine neue Session mit Herkunftswort. Ursprüngliches Fallpaar und gesamter Abschnitt ohne Retry grün. |
| [IR-15](../issues/15-heap.md) · 1–2 PT | macOS Node 24.23.0 meldete V8-Heap-Erschöpfung, Exit 134. Node 26 bestand. Für Node, E2E, Vue und Skripte Dateimenge, Typinstanziierungen, Spitzenverbrauch und Zeit je Compilerprozess unter Node 24 und 26 gegen main messen. | Engpass belegt, kleinste wirksame Korrektur. Alle vier Teilprüfungen zweimal in Folge und vollständige Qualitätsläufe grün. Unterstützte Versionen, Typstrenge und Einstiegsbudget erhalten. |
| [IR-16](../issues/16-feldrand.md) · 1–2 PT | macOS erreichte `outer-right` nicht. Vor und während der Geste Geometrie, Fokus, Skalierung, Zeiger, Drag-Zustand und sichtbares Ziel erfassen. Isoliert und in Originalreihenfolge prüfen. Nur die nachweislich fehlerhafte Schicht ändern. | Rechts volle Höhe, unten volle Breite. Vorschau vor Loslassen, Layoutänderung erst danach. Escape bewahrt den alten Stand. Erste, schnelle und langsame Geste prüfen, zehn macOS-Wiederholungen und vollständige Abschnitte beider Systeme grün. |
| R-01 · 1–2 PT | [Anbieter 10](https://github.com/MichaelKayos/Minimap/blob/228513c5b/.scratch/agent-providers/issues/10-besitz.md) und [native Sessions 12](https://github.com/MichaelKayos/Minimap/blob/228513c5b/.scratch/native-agent-sessions/issues/12-wiederanbindung-und-lebenszyklus.md). Verbindung, lokales Prozessende und Zustand des Anbieterauftrags einzeln simulieren. Alten Prozess nach Kanalverlust absichtlich offen halten. | Keine zweite schreibende Quelle, auch beim selben Besitzer. Lesbarer Verlauf, alte Ereignisse wirkungslos, kein erneuter Versand. Fensterwechsel und Neustart prüfen. Erst nach bestätigter Identität und sicherem Zustand weiterschreiben. |
| R-02 · 1–2 PT | [Workflows 19](https://github.com/MichaelKayos/Minimap/blob/228513c5b/.scratch/workflows/issues/19-git-isolation-und-integration.md). Im temporären Repo A bestätigen, nach letzter Prüfung B stagen. Zusätzlich Branch und Elternstand wechseln. Chat und Workflow prüfen, einschließlich erlaubtem Parallelzugriff. | Ausschließlich Baum A oder Abbruch mit erneuter Prüfung. Andere Änderungen bleiben erhalten. Bei verlorener Bestätigung kein Doppelcommit. Falls Korrektur nötig, vorhandene Baum- und Referenzprüfung in `native-publish.ts` vergleichen. Auswirkungen auf Hooks, Signatur und Autor dokumentieren. |
| R-03 · 1–2 PT | [Terminal 70](https://github.com/MichaelKayos/Minimap/blob/228513c5b/.scratch/terminal/issues/70-schreiber-erst-nach-exit-freigeben.md). Windows-Helfer mit drei Ersatz-Sessions ausfallen lassen. Pro Instanz Prozessnachweis, Freigabe, neues Attach und Ansicht protokollieren. Fremde, späte und doppelte Exit-Meldungen einspeisen. | Vor bestätigtem Ende null neue Attach-Vorgänge, danach genau einer je berechtigter Session. Unabhängige Sessions erholen sich einzeln. Eine Sammelmeldung, kein erneuter Auftrag. Fenster- und App-Ende bleiben zeitlich begrenzt. |

R-01 bis R-03 sind Prüfaufträge in bestehender Arbeit. Für einen bereits belegbar sicheren Weg genügt dauerhafte Regressionstestabdeckung. Bei bestätigter Lücke Ursache, Auswirkung und Zusatzaufwand dokumentieren, betroffenen Weg bis zur Korrektur oder wirksamen Einschränkung sperren und erneut prüfen. Eine unbekannte größere Reparatur braucht eine eigene Umfangsentscheidung.

### Weitere Pflichtprüfungen

1. **Migration.** [Anbieter 09](https://github.com/MichaelKayos/Minimap/blob/228513c5b/.scratch/agent-providers/issues/09-migration.md) unter Windows mit Last wiederholen. CI überschritt 5 s, lokal bestanden alle 22 Fälle zusammen in 1,57 s. Workerstart, Übernahme und Rücksicherung einzeln messen. Alias, Historie, Beziehungen, unveränderte Tickets und erneuten Aufruf prüfen. Ausschließlich synthetische Profilkopien verwenden. SQLite bleibt außerhalb des normalen Produktstarts.
2. **WebKit.** Den ersten Ausfall von `native-inventory.web.mjs:9` am 380 × 620 großen Chat mit Zeitverlauf, Fokus und Layout untersuchen. Sechs erfolgreiche Einzelwiederholungen ergänzen den Befund. Beide kompletten Browserläufe müssen ohne Unterbrechung bestehen.
3. **CI.** Gezielte Umstrukturierung ist bei gemessenem Nutzen vereinbart. Browserläufe bei Bedarf separat ausweisen, gemeinsame Voraussetzungen beibehalten, Dauer und Spitzenverbrauch vorher und nachher vergleichen. Infrastrukturzuweisung nur begründet ändern. Keine pauschalen Wiederholungen, zusätzlichen festen Wartezeiten, entfernten Assertions, versteckten Skips oder erhöhten Produktbudgets. Abgebrochene Jobs vollständig nachholen und den ersten Ausgang sichtbar lassen.
4. **Plattformen.** Fehlende macOS-Runner neu einplanen. Den Paketstart und die Laufzeitgrenzen je Betriebssystem anhand des [Prüfauftrags](stabilisierung-review.md) belegen. Fremde Konten, Modelle und produktive Daten bleiben ausgeschlossen.

## 5. Nachweise, Aufwand und Grenzen

Pro Änderung Ausgangsfehler, Ursache, geänderte Grenze, betroffenen Test, Gegenfall, Plattform, Ergebnis und offene Punkte im späteren Arbeitsprotokoll erfassen. In der Entwicklung gezielt testen, vor einem Commit gemäß AGENTS.md formatieren. Bei späterer Ticketbearbeitung vor dem Abhaken `npm run check` und `npm run quality:change` gegen die zutreffende Basis ausführen. Fehler mit Schritt und Ausgabe unter `## Comments` festhalten. Nur vollständig belegte Tickets in die konfigurierte Prüfspalte verschieben, Status erhalten. Schließen bleibt der Prüfung oder dem Nutzer vorbehalten.

| Umfang | Personentage | Annahme |
|---|---:|---|
| A · IR-01–05 | 8–15 | Vier P0-Fälle und der Review-Entwurf einschließlich gezielter Tests |
| B · IR-06–09 | 8–13 | Vorhandene Reservierungen und Startwege erweitern, vollständige Studio-Zustellung ausgeklammert |
| C · IR-10, 15, 16 | 3–7 | Diagnose und begrenzte Korrekturen |
| C · R-01–03 | 3–6 | Gegenproben, keine unbekannte größere Reparatur |
| **A–C** | **22–41** | **Arbeitsaufwand, keine Kalenderdauer** |

Für das unabhängige Abschlussreview eine eigene Sitzung und verfügbare Prüfer einplanen. Dafür lag keine separate Schätzung vor. Runner-Wartezeiten, zusätzliche Geräte, echte Kontoqualifikation, Signierung und größere Folgearbeiten sind außerhalb der Spanne. Nach der ersten Diagnose in C Aufwand neu bewerten, bevor der Umfang wächst.

Wellen D und E bleiben [Folgearbeit](verbesserungsplan.md). Keine neue Datenbank, zusätzliche Workflow-Engine, Neugestaltung der Felder oder neuen Anbieter einführen. Die offenen Fragen zu bereits gemergten Worktrees, Inbox-Fortsetzung und Plattformfreigaben aus der [Freigabeentscheidung](release-readiness.md) explizit beurteilen. Kein automatischer Übergang zu M15–M17.
