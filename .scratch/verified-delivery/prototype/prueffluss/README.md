# Prüffluss ausprobieren

**Abgenommen am 15.12.2026** · Runde 23 · Referenzcommit `1107a36f1` in PR #68.

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt in einem Desktop-Browser. Sie nutzt den Grundstock des [Epics-Clickdummys](../../../workflow-board/prototype/epics/clickdummy.html) (Farben, Schriften, Knöpfe, Dialoge, Feature-Zeilen) und das CSS von `WorktreeFileRow.vue`, `AppRibbon.vue`, `RibbonButton.vue`, `SessionTile.vue`, `TileFacts.vue`, `TicketLink.vue` sowie den Feldkopf aus `frame/pane-bar.css` und die Diff-Stile aus `git-bar/GitDiffPane.vue` und `GitDiffTable.vue`. Grundlage sind die Entscheidungen Q1–Q78 in [`../../spec.md`](../../spec.md) und die Tickets der Bereiche `verified-delivery`, `aenderungen-pruefen` und `pruefliste`.

**Echt:** die Titel und Kriterien der fünf Tickets (zwei echte aus `sessions` und `worktree-management`, drei aus diesem Epic) und im Datensatz „Dieses Repo“ alle 290 offenen Tickets, die am 14.12.2026 in „Verify“ standen, mit Wartezeit seit ihrem letzten Commit. **Erfunden:** Belege, Diffs, Worktrees, Sessions und das Review-Urteil. Nichts wird gespeichert.

## Runde 15 · Orientierung und Diff

- [Letzter Punkt bei #03](clickdummy.html#ticket=aenderungen-pruefen/03&guide=5) – der rechte Pfeil ist deaktiviert. Über „Zur Entscheidung“ zur Übersicht wechseln. „Zurück zu Punkt 5“, ← oder K führen zurück. In der Pfeilleiste gibt es keinen separaten Sprung zur Übersicht.
- [Datei- und Zeilenzahlen](clickdummy.html#ticket=aenderungen-pruefen/03&guide=2) – auf das Diff-Feld im Kopf klicken, eine Datei wechseln und mit „Diff schließen“ oder Escape zum Vergleich zurückkehren. [Eingebetteten Diff direkt öffnen](clickdummy.html#ticket=verified-delivery/03&guide=2&diff=0). Das Feld bleibt auch in der Entscheidung sichtbar. Die Zahlen beziehen sich auf alle Dateien des Tickets, unabhängig vom Dateifilter.
- [Ein einzelner Prüfpunkt ohne Worktree](clickdummy.html#ticket=sessions/54&guide=1) und [unbekannte Basis](clickdummy.html#ticket=aenderungen-pruefen/03&nobase&guide=1) – hier fehlt eine belastbare Vergleichsgrundlage. [Ticket mit vollständigen Nachweisen](clickdummy.html#ticket=pruefliste/01&guide=1) – direkter Einstieg in die Entscheidung mit Diff und ohne leere Pfeilleiste.

## Runde 14 · Einzelprüfung, Serie und Notizen am Befund

- [Prüfnotizen und Runbook](clickdummy.html#ticket=verified-delivery/03&notes) – zwischen beiden Reitern wechseln und die gemeinsame Kopfzeile prüfen. Im [gefüllten Runbook](clickdummy.html#ticket=aenderungen-pruefen/03&runbook) einen Schritt auswählen, zu den Prüfnotizen wechseln und zurückkehren. „Geführt prüfen“ steht als Link in der Reiterleiste.
- [Datei akzeptieren](clickdummy.html#ticket=verified-delivery/03&diff=1) – die zweite Datei akzeptieren. Der Diff bleibt stehen. Über „Akzeptiert“ zurücknehmen oder mit „Nächste offene Datei“ bewusst weitergehen. Nach der letzten offenen Datei bleibt nur der Status mit Rücknahme. Die Ticketentscheidung ist unabhängig davon.
- [Nachweise aktualisieren](clickdummy.html#ticket=verified-delivery/03) – „Stand vergleichen“ zeigt die älteren Nachweise für Kriterien 2 und 5. „2 Prüfungen starten“ simuliert die Wiederholung. Nach dem Ergebnis „Offene Kriterien prüfen“ wählen, vier Kriterien bestätigen und abnehmen. Der Abschluss zeigt, was mit dem Ticket passiert ist. Der Prüfstand und die Entscheidung gelten im Clickdummy bis zum Neuladen.
- [Alle neun Kriterien von #16 bestätigen](clickdummy.html#ticket=worktree-management/16&guide=1) – neunmal „Erfüllt“ wählen. Vor dem letzten Klick kündigt die Führung den Wechsel zur Entscheidung an. Die Entscheidung und „Abnehmen“ zeigen neun manuelle Bestätigungen. Mit „Später prüfen“ einen Punkt wieder öffnen.
- [Belege und Bugreport](clickdummy.html#ticket=worktree-management/16&guide=1&diff=0) – Screenshot einfügen, Datei ablegen und Belege speichern. „Bug melden“ übernimmt die Anhänge. Unter „Gemeldete Bugs“ das Ticket öffnen und zurück zum Prüfpunkt springen. Alle Änderungen einschließlich der Dateien und Bug-Tickets gehen beim Neuladen verloren.
- [Geführte Prüfung von #03](clickdummy.html#ticket=aenderungen-pruefen/03&guide=1) – „Entwurf vergleichen“ zeigt die Abweichung. „Beanstanden“ legt eine Prüfnotiz mit Bezug und Stand an. „Später prüfen“ lässt den Punkt offen. Die Übersicht führt zurück zu jedem Punkt. Die Pfeile lassen Abweichungen und ausgesetzte Tests offen. Mit „Detailansicht“ und „Geführt fortsetzen“ zwischen beiden Ansichten wechseln.
- [Prüfserie](clickdummy.html#series) – nach „#03“ suchen, um zwei Tickets verschiedener Features zu erhalten. Alternativ das Epic „Prüfen und Abnehmen“ wählen. Mit „Pausieren“ die Prüfung anhalten und am selben Punkt „Fortsetzen“ wählen. Für einen Wechsel ins Backlog „Feature Backlog“ wählen und dort mit „Prüfung fortsetzen“ zurückkehren. Erst beim Abnehmen oder Zurückgeben geht es zum nächsten Ticket. „Ticket zurückstellen“ verschiebt das aktuelle Ticket ans Ende der Serie. [Große Auswahl](clickdummy.html#real&all&series) mit 290 Beispieltickets.
- [Wiederprüfung](clickdummy.html#ticket=aenderungen-pruefen/03&again&guide=1) – „Vergleichen“, Korrektur bestätigen und zum nächsten Nachweis wechseln. „Rückgängig“ stellt die letzte Bestätigung wieder her.
- [Visuelle Notiz](clickdummy.html#ticket=aenderungen-pruefen/03&compare) – den Ansichtsschalter als Beispiel für einen UI-Bezug auswählen oder auf der Umsetzung einen Bereich aufziehen. Mit den Pfeiltasten lässt sich eine Auswahl verschieben, Enter übernimmt sie. Die Notiz über „Prüfnotizen“ oder den Chat wieder öffnen. Die Markierung bezieht sich auf den dargestellten Ausschnitt, die Werte sind Prozentangaben.
- [Runbook](clickdummy.html#ticket=aenderungen-pruefen/03&runbook&step=4) – „Prüfnotiz“ übernimmt den Schritt. Bei einem Kriterium oder einem Testergebnis bietet der Befunddialog dieselbe Aktion. Die gespeicherten Notizen sind bei der Rückgabe einzeln auswählbar.
- **Tastatur** – J oder → vor, K oder ← zurück, Esc schließt zuerst den eingebetteten Diff, pausiert sonst die Führung und setzt sie in der Pause fort. Strg+Enter bzw. Cmd+Enter speichert eine Notiz. Ein Dialog wird zuerst geschlossen.
- **Grenzen der Simulation** – der persönliche Verlauf, die Serie, Markierungen und Chatbeiträge bleiben im aktuellen Tab bis zum Neuladen. Der Wechsel über „Prototyp“ lädt ein neues Beispiel. Für die Filterdemo sind alle Kriterien von Prüfliste #01 als bestanden simuliert. Alle vier Tickets mit Worktree haben Beispieldiffs. Die drei zusätzlich illustrierten Tickets verwenden kleine Ausschnitte mit neu berechneten Summen. Die Führung löst keine Agentenarbeit aus.

## Ticketentscheidung in den vier Reitern

Nachtrag zum Referenzcommit (Q68). Unter „Abnahme“ steht die Entscheidungszeile unter den offenen Punkten und vor den aufklappbaren Abschnitten. In Änderungen, Prüfnotizen und Runbook folgt sie unter dem Inhalt. Der Titel bleibt in jedem Reiter frei von Aktionen.

## Zum Durchklicken

1. **Prüfliste:** Feature Backlog, Abschnitt „Zu prüfen“, die älteste Wartezeit zuerst; je Zeile Stand der Belege als Wort, Änderungen und Review-Urteil. Das ausgeklappte Ribbon zeigt „5 zu prüfen“ unter „Feature Backlog“. Im Backlog gruppiert die Seitenleiste offene Prüfungen nach Feature. Ein Klick auf das Feature klappt die Tickets aus. Beim Prüfen zeigt die Leiste alle offenen Tickets in derselben Reihenfolge wie „Zu prüfen“. Das aktuelle Ticket ist markiert. Der Pfeil führt zum Backlog zurück.
2. **Abnahme** – Eine Zeile öffnet die Prüfseite direkt im Hauptbereich. Bei [#03 Diff-Ansicht im Feld](clickdummy.html#ticket=aenderungen-pruefen/03) stehen Auftrag, Review und Kriterien mit Belegen zusammen. Die Ausnahmeansicht zeigt die Abweichung und die reine Erfolgsmeldung sofort. [Alle Belege](clickdummy.html#ticket=aenderungen-pruefen/03&proofs) öffnet auch die nachgewiesenen Kriterien.
3. **Änderungen und Prüfnotizen** – [Änderungen](clickdummy.html#ticket=aenderungen-pruefen/03&diff=0) zeigt den Git-Diff über die verfügbare Breite. Die Dateiliste, ↑/↓ und Alt+↑/↓ wechseln die Datei. Über das Plus am Zeilenrand eine Notiz anlegen, mit Strg+Enter speichern oder mit Esc abbrechen. [Prüfnotizen](clickdummy.html#ticket=aenderungen-pruefen/03&notes) führt zur jeweiligen Zeile. Die Gruppierung nach Anforderung ist am Beispiel „Diff-Ansicht im Feld“ verfügbar.
4. **Entscheiden:** „Abnehmen“ fragt bei Abweichungen nach, bei vollständig geprüfter Arbeit schließt ein Klick mit Rückgängig-Option. „Zurückgeben …“ stellt einen editierbaren Nacharbeitsauftrag zusammen, übernimmt die ausgewählten Inhalte und bietet „Danach Session starten“ mit der Vorlage „Nacharbeit“ an. Danach steht das Ticket in „Build“ bzw. „Closed“, die Prüfliste ist um eins kürzer.
5. **Sessions:** „Alle Sessions“; Sessions, deren Ticket in „Verify“ steht, tragen den Chip „zur Prüfung“ (beendete nicht). Der Chip öffnet das Ticket.

Die Leiste **Prototyp** unten rechts schaltet die Daten („Dieses Repo“, „Nichts zu prüfen“) und die Randfälle für #03 (neuer Commit, offene Änderungen, ohne Review, ohne Worktree, Basis unbekannt, veraltete Prüfnotiz, eine Session braucht dich) und zeigt, was in welche Datei geschrieben würde.

Direkt in einen Zustand springen (auch für Bildschirmfotos): `#real` (290 Tickets), `#empty`, `#view=sessions`, `#ticket=aenderungen-pruefen/03`, `#ticket=aenderungen-pruefen/03&diff=0`, `#ticket=aenderungen-pruefen/03&diff=3&note=12` (Prüfnotiz im Entwurf), `#ticket=aenderungen-pruefen/03&diff=12` (zu groß), `#ticket=aenderungen-pruefen/03&dialog=return`, `#ticket=aenderungen-pruefen/03&dialog=accept`, `#ticket=aenderungen-pruefen/03&commit`, `#ticket=aenderungen-pruefen/03&open&diff=14`, `#ticket=aenderungen-pruefen/03&nowt`, `#ticket=sessions/54`, `&panel` öffnet die Leiste.

## Runde 13 · Was brauche ich jetzt?

| Einstieg | Hervorgehobene Aktion | Ergebnis |
|---|---|---|
| [Erstprüfung](clickdummy.html#ticket=aenderungen-pruefen/03) | Vergleichen | Der erste Befund führt direkt zum visuellen Vergleich. |
| [Wiederprüfung](clickdummy.html#ticket=aenderungen-pruefen/03&again) | Vergleichen, danach Test ansehen | In beiden Ansichten kann man die Korrektur bestätigen. Der Fokus wandert weiter. „Rückgängig“ stellt die letzte Bestätigung wieder her. |
| [Veralteter Stand](clickdummy.html#ticket=aenderungen-pruefen/03&commit&open) | Stand vergleichen | Ein gemeinsamer Befund für zehn veraltete Nachweise. Die offene Änderung lässt sich ansehen. [Ohne offene Änderungen](clickdummy.html#ticket=aenderungen-pruefen/03&commit) stehen erneute Prüfungen zur Verfügung. |
| [Rückfrage](clickdummy.html#ticket=aenderungen-pruefen/03&waiting) | Chat öffnen | Nach „Prototyp“ → „Antwort simulieren“ wechselt die Hauptaktion zum nächsten Befund. |
| [Schutzverstoß](clickdummy.html#ticket=aenderungen-pruefen/03&ready&incident) | Zurückgeben … | Die unerwartete Zustellung bleibt sichtbar, obwohl alle zehn Kriterien nachgewiesen sind. |
| [Freigabe](clickdummy.html#ticket=aenderungen-pruefen/03&ready) | Abnehmen | Direkte Abnahme mit der bisherigen Rücknahmefrist von 15 Sekunden. |

„Prüfplan, Dateien und weitere Nachweise“ enthält die persönliche Dateiprüfung, erfolgreiche Zusatzkontrollen und den Auftrag zum Vergleich. „Zuletzt gelesene Datei öffnen“ stellt die zuletzt gelesene Datei mit Gruppierung, Filter, Modus und Scrollposition wieder her, sofern ihr Inhalt gleich geblieben ist. Ein eigener Sprung „Erneut geändert“ führt zu einer veränderten Fassung. Im Diff führt Tab einmal zum Zeilenknopf. ↑/↓ und Pos1/Ende wählen die Zeile, Enter öffnet die Notiz.

Im Standardfall bei 1366 × 768 enthält der eingeklappte Inhaltsbereich 13 statt 29 bedienbare Elemente. Vom Reiter „Abnahme“ bis „Vergleichen“ sind es 7 statt 25 Tab-Schritte. Das sind Messwerte des Entwurfs in Edge. Ob er sich leichter anfühlt, bleibt im Nutzertest zu prüfen.

## Runde 12 · Erkenntnisse aus der Nutzerforschung

Die [Research mit 27 Beiträgen und neun Studien](../../research/nutzerabnahme/bericht.md) ist die Grundlage für fünf Versuche im Clickdummy. Alle Beispiele sind simuliert. Sie ändern weder echte Tests noch die Inbox oder das Board.

1. [Schutzbedingung](clickdummy.html#ticket=aenderungen-pruefen/03&ready&incident) – Alle zehn Kriterien sind nachgewiesen. Die zusätzliche Kontrolle „Notiz speichern, ohne zu senden“ zeigt trotzdem eine unerwartete Zustellung. Protokoll öffnen, „Beanstanden“ wählen und die Prüfnotiz kontrollieren. Ohne Klärung erscheint beim Abnehmen die Warnung.
2. [Geänderte Tests](clickdummy.html#ticket=aenderungen-pruefen/03) – „Test prüfen“ zeigt die frühere Erwartung und den ausgesetzten Test. „Test-Diff öffnen“ springt in die Datei. In der [Wiederprüfung](clickdummy.html#ticket=aenderungen-pruefen/03&again) sind der Test wieder aktiv und der Grenzfall ergänzt.
3. [Nach Anforderung](clickdummy.html#ticket=aenderungen-pruefen/03&diff=0&files&topics) – Die Dateiansicht lässt sich umschalten. Über die Anzahl der Dateien unter einem Kriterium öffnet sich die betreffende Gruppe. „Alle Anforderungen“ löst die Eingrenzung. Pfadsuche und Tastaturnavigation berücksichtigen die Auswahl.
4. [Weiterprüfen](clickdummy.html#ticket=aenderungen-pruefen/03&again&diff=0&unseen&files) – Drei bereits gelesene Dateien wurden erneut geändert. „Datei akzeptieren“ bestätigt die dargestellte Fassung. „Akzeptiert“ nimmt die Bestätigung wieder zurück. „Nächste offene Datei“ folgt der gefilterten Liste erst auf Klick. Zu „Abnahme“ zurückkehren und „Zuletzt gelesene Datei öffnen“ wählen. Filter, die die gewählte Datei ausschließen, werden dabei zurückgesetzt. „Erneut geändert“ ist ein eigener Sprung. Der persönliche Lesestand gilt innerhalb der laufenden Demo bis zum Neuladen und ist unabhängig vom Nachweis und vom Stand der letzten Rückgabe.
5. [Abschluss der Nacharbeit](clickdummy.html#ticket=aenderungen-pruefen/03&again) – „Für später“ merkt den Vorschlag im Tab vor. „Zur Nacharbeit“ übernimmt ihn als Prüfnotiz. Nur die zweite Wahl erzeugt einen offenen Punkt für die Entscheidung. Keine der Aktionen erstellt ein echtes Folgeticket.

Für #03 zeigt die Liste die vereinbarte Erwartung als Kurzfassung. Der Quellenlink am Beleg und „Auftragsstand“ enthalten den vollständigen Wortlaut. Die Zuordnung zu den Dateigruppen ist Beispieldaten entnommen.

## Runden 8–11 · Vom Auftrag zur Wiederprüfung

Die vollständige Strecke zeigt Ticket #03 mit allen zehn Kriterien aus `.scratch/aenderungen-pruefen/issues/03-diff-ansicht-im-feld.md`. Die Ansicht „Prototyp“ bietet dieselben Einstiegspunkte. Ein Wechsel des Beispiels lädt die Seite neu. Die Prüfungen, Prüftab-Freigabe, Agenten, Commitstände, Zeiten und Korrekturen sind simuliert. Der Entwurfsvergleich verwendet zwei gerenderte Ausschnitte der Dateivorschau. Es gibt keine echte Bildanalyse. Prüfstände, Chat und optionale Auswertung bestehen nur im aktuellen Tab.

1. [Erstprüfung](clickdummy.html#ticket=aenderungen-pruefen/03) – Sieben Kriterien sind eingeklappt. Eine Abweichung, eine Agentenmeldung und ein ausgesetzter Test bleiben offen. „Prüfplan“ zeigt die Erwartungen, die Prüftiefe, die Konfiguration der Gegenprüfung und die optionale lokale Auswertung. Der Quellenlink beim Kriterium führt zum Einzelbeleg. „Prüfen“ wiederholt den Grenztest.
2. [Geänderter Auftrag](clickdummy.html#ticket=aenderungen-pruefen/03&drift) – „Auftrag vergleichen“ öffnet den Ausgangsstand. Nach Bestätigung die geänderten Anforderungen neu prüfen. Über „Begründung“ die Änderung an der Lockdatei prüfen, akzeptieren oder beanstanden.
3. [Laufende Prüfungen](clickdummy.html#ticket=aenderungen-pruefen/03&checking) – Vier Ergebnisse treffen nach kurzer Zeit ein. [Vergleich](clickdummy.html#ticket=aenderungen-pruefen/03&compare) – die drei Modi wechseln. Im Prüftab „Zurücksetzen“, „Datei“ und „Nächste Datei“ wählen. Die Umsetzung springt auf „Diff“, der Entwurf behält „Datei“ bei.
4. [Offene Rückfrage](clickdummy.html#ticket=aenderungen-pruefen/03&waiting) – „Abnehmen“ oder „Zurückgeben …“ öffnen. Aus dem Dialog in den Chat springen. Über „Prototyp“ eine Antwort simulieren oder trotz ausstehender Antwort fortfahren.
5. „Zurückgeben …“ mit Grund bestätigen. „Nacharbeit simulieren“ bringt das Ticket zurück in die Prüfspalte. Die [Wiederprüfung](clickdummy.html#ticket=aenderungen-pruefen/03&again) zeigt den alten Stand, neue Antworten, Änderungen und übernommene Belege. „Zu den Prüfnotizen“ öffnet die Notizen. Einzeln oder gesammelt bestätigen. Der frühere Rückgabestand bleibt unter „Rückgabe“ abrufbar.
6. [Vollständig nachgewiesen](clickdummy.html#ticket=aenderungen-pruefen/03&ready) – „Abnehmen“ schließt sofort. Für diesen Entwurf bleibt „Rückgängig“ 15 Sekunden verfügbar, auch nach dem Wechsel zum nächsten Ticket. [Gegenprobe mit Rückfrage](clickdummy.html#ticket=aenderungen-pruefen/03&ready&waiting) zeigt trotz zehn Nachweisen die Bestätigung.

## Runde 7 ausprobieren

- [Dateisuche](clickdummy.html#ticket=aenderungen-pruefen/03&diff=0&open&files&path=DiffView) – „DiffView“ findet drei Einträge einschließlich der offenen Änderung. „styles/code.css“ findet den alten Dateinamen. Enter öffnet den ersten Treffer, Esc leert das Feld. Der angezeigte Diff bleibt bis zur Auswahl stehen.
- [Ticket ohne Worktree](clickdummy.html#ticket=sessions/54&notes) – „Ticketnotiz hinzufügen“, Text eingeben, Strg+Enter. Beim ersten Speichern entsteht ein eigener Chat. Abbrechen speichert nichts.
- [Prüfnotizen und Chat](clickdummy.html#ticket=aenderungen-pruefen/03&notes&chat) – „Chat“ neben einer Notiz springt zum zugehörigen Eintrag. Der Dateiverweis führt zur Zeile zurück. Änderungen und Löschungen ergänzen den Verlauf. Die Inbox links listet die Prüfchats der Demo.
- [Rückgabe](clickdummy.html#ticket=aenderungen-pruefen/03&dialog=return) – „Umfang anpassen“ öffnen, zwei Notizen auswählen, den Chat verknüpfen und eine Notiz wieder abwählen. Der Verweis auf den gesamten Verlauf wird mit abgewählt und lässt sich einzeln wieder setzen. Das Protokoll zeigt den Kommentar mit ausgewählten Notizen und gegebenenfalls dem Chat-Verweis.
- Die Inbox ist simuliert. „Senden“ zeigt eine wartende Zustellung. „Prototyp“ → „Antwort simulieren“ erzeugt im geöffneten Chat eine Beispielantwort. Es werden keine echten Agenten aktiviert, Dateien geschrieben oder Nachrichten verschickt. Beim Neuladen gehen Änderungen verloren.

## Runde 6 ausprobieren

- [Abnahme](clickdummy.html#ticket=aenderungen-pruefen/03) zeigt den Auftrag immer aufgeklappt über der Liste. Der Belegstatus steht links, Test oder Nachweis direkt unter dem Kriterium. Bei wenig Höhe scrollt der Auftrag mit. Der große Datensatz enthält nur Titel und Kriterien.
- [Runbook](clickdummy.html#ticket=aenderungen-pruefen/03&runbook&step=4) zeigt acht erfundene Schritte für #03. „Unerledigt“ filtern, „Beta“ suchen, Status ändern, Schritt hinzufügen oder bearbeiten. Auf schmalen Flächen stehen die Details unter der ausgewählten Zeile. [Leeres Runbook](clickdummy.html#ticket=sessions/54&runbook). Weitere Zustände über `&pending` und `&filter=Beta`.
- Die Schritte und die Referenz PR #84 sind Beispiele. Statusänderungen gelten nur im Tab. „Befehl kopieren“ schreibt den Text in die Zwischenablage. Es läuft kein Befehl, es wird kein PR geöffnet und nichts ausgerollt.
- [Diff](clickdummy.html#ticket=aenderungen-pruefen/03&diff=0) unterscheidet Prüfnotizen an der alten und der neuen Zeile 54 bis zum Eintrag im Protokoll.

## Runde 5 ausprobieren

- [Entwurf](clickdummy.html#ticket=aenderungen-pruefen/03&diff=3&note=12) – Text eingeben, mit Alt+↓ die Datei wechseln und zu „Zurückgeben …“ gehen. Der Entwurf steht vorausgewählt oben. Abwählen und im Protokoll kontrollieren, dass der Text fehlt. Entwürfe bestehen nur im aktuellen Tab bis zum Neuladen.
- [Kleines Fenster](clickdummy.html#ticket=aenderungen-pruefen/03&diff=0) – bis einschließlich 820 px Feldbreite ist die Dateiliste anfangs eingeklappt. `&files` öffnet sie, `&code` schließt sie unabhängig von der Breite.
- [Geänderter Stand](clickdummy.html#ticket=aenderungen-pruefen/03&commit&open) – geänderter Commit und offene Änderungen. [Ticket ohne Kriterien](clickdummy.html#real&ticket=codebase-quality/17) – die Abnahme nennt die Lücke ausdrücklich. Enter auf „Abbrechen“ lässt das Ticket offen.

## Entwurf der Prüfseite in Runde 4

Abnahme, Änderungen und Prüfnotizen sind als Reiter angelegt. Die Entscheidung bleibt oben erreichbar. Der Rückweg „Feature Backlog“ stellt die Listenposition wieder her, nach einer Entscheidung führt „Nächstes Ticket“ zum ältesten wartenden Ticket. Diese Aufteilung ist ein Vorschlag.

## Referenz für die Umsetzung

Die Beschlüsse [Q72–Q77](../../spec.md) ergänzen die abgenommene Demo. Die Demo speichert Anhänge und Runbook nur im Tab. Die Umsetzung legt Anhänge sofort unter `issues/assets/` ab und führt das Runbook als versionierte Begleitdatei. Frühere Fragen zu Status, Chip und Alttickets sind in Q77 geklärt.

Der [Nutzertest](../../issues/25-nutzertest.md) ist eine eigene Aufgabe. Den fünf Personen die [Aufgaben](../../specs/uebergabe.md#nutzertest) ohne Lösungshinweise vorlegen.

## Dialoge ausprobieren

- [Abnehmen](clickdummy.html#ticket=aenderungen-pruefen/03&dialog=accept) zeigt die betroffenen Kriterien als Zahlen und das abweichende Review-Urteil. „Trotzdem abnehmen“ schließt das Ticket.
- [Nacharbeitsauftrag mit Beispieldaten](clickdummy.html#ticket=aenderungen-pruefen/03&handoff&dialog=return) zeigt Beanstandung, Bug und Beleg. „Umfang anpassen“ öffnen, Beanstandung abwählen und prüfen, dass der zugehörige Beleg mit abgewählt wird. Eigene Formulierung ergänzen, zurückgeben und den Rückgabekommentar ansehen.
- [Zurückgeben mit normalen Notizen](clickdummy.html#ticket=aenderungen-pruefen/03&stale&dialog=return) bietet die Notizen über „Umfang anpassen“ an. Eine auswählen, Auftrag bearbeiten, zurückgeben und im Protokoll prüfen, welche Notiz ins Ticket gelangt. Mit Haken heißt der Knopf „Zurückgeben und Session starten“. Wie bei „Neues Ticket“ ist der Haken im Beispiel gesetzt. [Ohne Session starten](clickdummy.html#ticket=aenderungen-pruefen/03&dialog=return&nostart) zeigt die einfache Rückgabe. Beide Varianten schließen den Dialog sofort.
- [Diff ohne Dateiliste](clickdummy.html#ticket=aenderungen-pruefen/03&diff=0&code) nutzt die Darstellung der Git-Leiste für Beispieldaten. „Dateien“ blendet die Liste wieder ein. Die HTML-Datei liest kein Git und rendert keine Vue-Komponenten.

In Edge bei 1280, 1030 und 700 px die Dialoge geöffnet und den Diff mit Dateiliste angesehen. Durchgeklickt wurden Abnehmen, Zurückgeben mit Notizauswahl, Rückgabe mit und ohne Session, Dateiwechsel, Dateiprüfung, Diff/Datei und eine Notiz an einer entfernten Zeile.

## Geprüft in Runde 1

Bildschirmfotos bei 1280×900, 1030×900 und 700×900 von Prüfliste (klein und 290), Ticket mit Abnahme, Diff mit Prüfnotiz und Entwurf, beiden Dialogen und „Alle Sessions“. `impeccable detect` meldet nur die bekannten Fehlalarme (`#355484`, `#ffc4c6`, gestreifter Balken aus dem Grundstock). Durchgeklickt wurde im Bildschirmfoto-Browser nicht; die Klickwege sind nur im Code und über die Hash-Zustände geprüft.
