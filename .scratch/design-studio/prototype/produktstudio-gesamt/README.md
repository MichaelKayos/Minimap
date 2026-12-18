# Produktstudio · gemeinsamer Clickdummy

[Design Studio](../../spec.md) · [Agents, Actors, and Personas](../../../agents-actors-and-personas/spec.md)

[Ideation öffnen](clickdummy.html#ideas) · [Feature Backlog](clickdummy.html#backlog) · [Wiederholbarer Test](clickdummy.html#testplan) · [Mira](clickdummy.html#persona) · [KI-Vorschläge](clickdummy.html#entwurf) · [Vergleich v1 und v2](clickdummy.html#freigabe)

Die Datei läuft direkt im Desktop-Browser. Alle Beispieldaten sind erfunden. Bitte keine echten Interviewdaten eingeben. Ab dem ersten Senden speichert der Clickdummy Interviews, offene Antworten, Entwürfe und simulierte Research-Stände im lokalen Browserspeicher je Beispielprojekt. Ein [zweites Beispielprojekt](clickdummy.html?projekt=nordlicht#ideas) simuliert den Ordnerwechsel. Unter „Prototyp“ lassen sich die Interviewdaten des aktuellen Beispiels löschen. Ohne verfügbaren Browserspeicher bleiben sie nur im Tab. Die übrigen Ansichten starten beim Neuladen neu.

Das Ribbon aus PR #65 wechselt den App-Bereich. Im Studio bleiben Ideation und Suche oben. Der Chat gehört zum geöffneten Projekt. Die drei Bereiche darunter lassen sich unabhängig einklappen. Alle aktiven Favoriten stehen oben, der zuletzt gesetzte Stern zuerst. „Alle anzeigen“ führt zum vollständigen Index im Hauptbereich. Weitere Einträge zeigt die Sidebar nur während einer Suche.

Der Pfeil neben dem Namen öffnet die Actor-Auswahl. Ein Haken zeigt, wer das nächste Interview führt. Der Stern wählt diesen Actor und speichert ihn als Projektstandard. Ein Klick auf eine andere Zeile wechselt den Actor nur für die aktuelle Auswahl. Laufende Interviews behalten ihren Actor.

## Studio-Sidebar bei vielen Einträgen

Der [große Beispielbestand](clickdummy.html?bestand=gross#ideas) enthält 12 Entwürfe, 26 Features mit je einem Interview und 12 Prototypen mit je vier Versionen. Das bestehende Wareneingangsbeispiel, die Kundenportal-Ansichten und das Archiv kommen hinzu. In diesem Modus werden die gespeicherten Interviews weder gelesen noch überschrieben. Neuladen setzt die Beispielinterviews und Prototypen zurück.

1. Öffne „Alle anzeigen“ bei Entwürfen und markiere vier Einträge. Im Beispielbestand zeigt der Index zwölf Entwürfe. In der Sidebar erscheinen nur die vier Favoriten.
2. Klappe „Features“ ein und suche nach „F-04 User“. Enter öffnet den passenden User Flow. Escape leert die Suche. Pfeiltasten wechseln zwischen Treffern.
3. Suche „Rechnung korrigieren“, markiere den Prototyp als Favoriten und öffne ihn. Er startet bei #48. Der Verlauf und die Versionsauswahl enthalten nur seine vier Versionen. Wechsle zu #45. Die Sidebar kennzeichnet #48 als neueste Version und öffnet sie beim nächsten Klick.

4. Markiere je einen Eintrag in Entwürfen, Features und Prototypen mit dem Stern. Prüfe, dass die geöffnete Ansicht stehen bleibt und die Suche auch weitere Favoriten findet. Mit „Rückgängig“ kannst du die letzte Markierung zurücknehmen.

Die Sterne für gespeicherte Entwürfe und Features bleiben im normalen Beispielprojekt im Browser erhalten. Das große Beispiel und neue Prototypen behalten ihre Sterne nur im Tab. Der [Prüfbericht](../../../agents-actors-and-personas/research/agent-runtime/review-studio-favoriten.md) enthält die Ergebnisse für Maus und Tastatur.

### Index und Verwaltung

[Entwürfe](clickdummy.html?bestand=gross#interviews) · [Features](clickdummy.html?bestand=gross#features) · [Prototypen](clickdummy.html?bestand=gross#prototypes) · [Komponentenvertrag für die App](../../../agents-actors-and-personas/specs/index-und-verwaltung.md)

1. Suche im Entwurfsindex nach „Lieferfenster reservieren“. Ein Klick auf den Namen zeigt die Details. „Öffnen“ führt direkt zum Gespräch.
2. Ändere über „Bearbeiten“ den Anzeigenamen und die Notiz. Das ursprüngliche Interview bleibt als Quelle erhalten.
3. Wähle „In Feature umwandeln“. Der Entwurf verschwindet aus der Liste und das neue Feature wird automatisch favorisiert. Die Arbeitsfläche öffnet sich direkt. Über „Interview“ kommst du zum bisherigen Gespräch zurück. Starte die Research erst, wenn der Entwurf für dich passt.
4. Über „Neues Feature“ wählst du einen Entwurf oder beginnst mit einer Idee. „Neuer Prototyp“ bietet vorhandene Flows und den Einstieg für externe Quellen an.

Die Verwaltung speichert Anzeigenamen, Notizen und Archivstatus im lokalen Browser je Beispielprojekt. Der große Bestand und neu erzeugte Prototypen bleiben auf den offenen Tab beschränkt.

## Feature-Arbeitsfläche

Öffne [Warenkorb teilen](clickdummy.html?bestand=gross#feature=F-04) oder klicke im Feature-Index auf einen Namen. In der Sidebar öffnet der Name die Arbeitsfläche und der Pfeil die zugehörigen Werkzeuge.

1. Prüfe links die Research, den Ablauf und den Prototyp mit vier Versionen. Öffne den Prototyp und kehre über „Zum Feature“ zurück.
2. Wähle rechts „Neuer User Flow“ und schreibe `Warenkorb öffnen → Link erzeugen → Link teilen`. Wähle „Vorschlag prüfen“. Ändere den Namen und die Schritte. Erst die Übernahme legt den Ablauf an.
3. Wähle „Im Chat bearbeiten“ und schreibe `Schritt 2: Kurzlink erzeugen`. Vergleiche den Vorschlag mit der bisherigen Fassung. Nach der Übernahme zeigt der Editor beide Versionen. Die bereits freigegebene Prototypversion bleibt unverändert.
4. Über „Interview“ erreichst du das ursprüngliche Gespräch mit seinem eigenen Entwurf. „Definition“ zeigt die Grundlage. Im Feature-Chat startet eine Frage zur Research keinen Auftrag. Erst die Bestätigung über „Research starten“ oder „Neue Runde“ löst die Simulation aus.

Der Feature-Chat verwendet die nativen Komponenten. Die Antworten sind regelbasiert. Die normale Probe speichert den Feature-Chat, seinen Textentwurf und übernommene Chat-Flows lokal. Noch offene Vorschläge, erzeugte Prototypen und der große Beispielbestand bleiben im Tab. Bei schmalem Fenster schaltet „Chat“ zwischen den Ansichten um.

## Agents und Inbox

[Übersicht](clickdummy.html#agents) · [Auftragsboard](clickdummy.html#jobs) · [Nachrichten](clickdummy.html#inbox) · [KI-Profile](clickdummy.html#actors) · [Akteure & Teams](clickdummy.html#team) · [Entscheidungen und Software-Design](../../../agents-actors-and-personas/specs/agent-runtime.md)

1. Wähle im Ribbon den Roboter zwischen Feature Backlog und Workflows. Unter „Braucht dich“ stehen eine Freigabe, eine fachliche Rückfrage und die Nachricht zu Ticket 61. Unter „Läuft“ arbeitet Robin.
2. Prüfe bei „Gegenprobe mit Sam“ den Ausschnitt, Empfänger und Umfang. „Ablehnen“ beendet den Vorgang. Unter „Simulation“ lässt sich das Beispiel zurücksetzen.
3. Wähle „Einmal erlauben“ und dann im aufgeklappten Simulationsbereich „Antwort empfangen“. „Im Studio prüfen“ führt zum beispielhaften Schritt. Nur dort lässt sich der Inhalt übernehmen oder verwerfen.
4. Wiederhole die Probe. Veröffentliche diesmal A3, bevor Sams Antwort zu A2 eintrifft. Der ältere Vorschlag lässt sich nicht auf A3 anwenden. Mit „Bestätigung unterbrechen“ und „Ergebnis abgleichen“ simulierst du eine fehlende Quittung ohne erneuten Versand.
5. Öffne „Zweiten Scan einordnen“ und dann „Unterhaltung öffnen“. Eine Chatnachricht lässt die fachliche Frage offen. Wähle „Scan im Studio klären“ und kehre über „Agents und Inbox“ zurück. Die offene Frage verschwindet aus „Braucht dich“.
6. Öffne „Ungelesen“, antworte auf die Nachricht zu Ticket 61 oder erstelle eine neue Nachricht. Ohne Betreff wird die erste Textzeile zum Titel. „Als ungelesen markieren“ hält den Filter und setzt den Fokus auf die Unterhaltung. Enter sendet, Umschalt+Enter fügt eine Zeile ein. Archiviere eine erledigte Unterhaltung. Im Archiv bleibt der Composer sichtbar. „Wiederherstellen und senden“ holt das Gespräch mit der Antwort zurück in die Inbox.
7. Klappe links „Verwaltung“ auf und öffne die KI-Profile oder „Akteure & Teams“. Beide gehören zum gemeinsamen Bereich. Aus der Ideation führt der Link im Actor-Menü zu den KI-Profilen. Mit dem Studio-Symbol kehrst du zurück.

Aufträge, Nachrichten und Antwortentwürfe dieser Probe sind erfunden und nur in diesem Tab bis zum Neuladen vorhanden. Die vollständigen Zustell- und Einstellungswege sind separat in [Inbox V2](../../../agent-inbox/prototype/agent-inbox-v2/README.md) dokumentiert. Die fachlichen Ausschnitte im Studio sind eigene Beispielansichten. Sie verändern weder bestehende Boards noch Projektdateien oder Interviews. Es gibt keinen echten Versand, keine fortlaufende Ausführung und keinen Zugriff auf fremde Projektordner.

### Direkt mit einem Actor sprechen

Öffne [Alex](clickdummy.html#profile=0), [Robin](clickdummy.html#profile=1) oder [Sam](clickdummy.html#profile=2). Schreib ohne Betreff in den Composer. Nach dem Senden siehst du die Unterhaltung mit einer simulierten ersten Rückfrage. Öffne das Profil erneut. Die Eingabe ist für eine neue Nachricht bereit, das bisherige Gespräch steht unter „Gespräch fortsetzen“. Unter „Nachrichten“ findest du denselben Verlauf. „Profil bearbeiten“ führt separat zu den KI-Profilen.

Bei [27 Profilen](clickdummy.html#agents&stress) bleibt die Suche über der Profilliste sichtbar. Filtere nach Name oder Rolle. Mit den Pfeiltasten wechselst du zwischen Treffern, mit Pos1 und Ende zum ersten und letzten Eintrag. Suche beispielsweise nach „Sam 27“ und drücke Enter. Die Einträge und Entwürfe dieser Probe gelten nur im aktuellen Tab bis zum Neuladen.

### Originalkomponenten für Chat und Verlauf

Der fertige [Clickdummy](clickdummy.html#ideas) öffnet direkt im Browser. Der lokale Build bindet [NativeTranscript.vue](../../../../src/renderer/src/components/sessions/NativeTranscript.vue) und [NativeComposer.vue](../../../../src/renderer/src/components/sessions/NativeComposer.vue) einschließlich ihrer Unterkomponenten aus diesem Checkout ein. Die Probe verwendet außerdem die native Verlaufssuche, die Rückfrage beim Übernehmen eines früheren Prompts und die Kontextansicht.

- Der Ideation-Einstieg öffnet einen leeren Composer. Nach dem ersten Senden zeigt der Interviewverlauf Fragen, Antworten, übersprungene Fragen und mitgesendete Bezüge.
- Flow-Refinement, Versionsfeedback und Whiteboard besitzen je einen eigenen Gesprächskontext. Die Aktionen zum Bearbeiten und Freigeben bleiben im Studio.
- Direktchat, Inbox und Auftragsdetails verwenden für dieselbe Unterhaltung denselben Entwurf und dieselben Nachrichten. Neue Profilnachrichten bleiben getrennt. „Antwort simulieren“ beendet einen laufenden Beispielzug.
- Die Verlaufssuche lässt sich über Strg+F bzw. Cmd+F öffnen. Bewege den Zeiger über eine Nachricht oder fokussiere ihre Aktionen. Probiere Kopieren, Antworten, Bearbeiten und „Als Markdown speichern“. Die lokale Abzweigung öffnet einen neuen Direktchat mit dem bisherigen Verlauf und dem gewählten Prompt im Entwurf.

**Entwicklung.** Bei Änderungen am nativen Chat oder an der [Anbindung](native-chat/bridge.js) im Projektstamm neu bauen und anschließend prüfen.

```sh
node .scratch/design-studio/prototype/produktstudio-gesamt/native-chat/build.mjs
node .scratch/design-studio/prototype/produktstudio-gesamt/native-chat/build.mjs --check
node --test .scratch/design-studio/prototype/produktstudio-gesamt/studio-flow.test.mjs
```

Der [Builder](native-chat/build.mjs) ersetzt ausschließlich den Bereich zwischen den beiden StudioNative-Markierungen. Die Prüfung kontrolliert, dass die Originalkomponenten im Bundle enthalten sind und der erzeugte Stand zur HTML-Datei passt. Keine separat geladenen Skripte oder Dev-Server erforderlich.

**Grenzen.** [Simulation und Dienste](native-chat/simulation.js) verwenden lokale Beispieldaten. Es gibt keine Verbindung zu echten Sessions, Modellen oder Projektdateien. Markdown-Antworten werden nur im Speicher des Tabs abgelegt. Dateiauswahl verwendet im Browser den Dateinamen. Drag-and-drop und Einfügen können lokale Vorschauen erzeugen. Nutze erfundene Testdaten. Die Zwischenablage unterliegt den Browserrechten. Anbieterfunktionen, tatsächliche Ausführungsrechte, Wiederherstellung von Anhängen nach Neustart und der Start externer Prozesse sind nicht Bestandteil der Probe. Die eigenständige HTML-Datei enthält keine zusätzlichen Shiki-Sprachgrammatiken oder KaTeX-Schriften für die separate Dateivorschau.

### Standardaufgaben und Native-Session-Composer

1. Öffne [Alex](clickdummy.html#profile=0). „Vorlagen → Vorlagen verwalten“ öffnet die Projektliste. Lege eine Aufgabe an, wähle „Alle Agents“ oder einzelne Namen und speichere sie. Über die Bearbeitung kannst du die Reihenfolge ändern. Die ersten passenden Aufgaben stehen direkt an der Eingabe.
2. Tippe zuerst einen Satz. Wähle eine Vorlage und probiere „Anhängen“, „Ersetzen“ oder „Abbrechen“ aus. Erst Enter oder der Pfeil sendet. Umschalt+Enter erzeugt eine weitere Zeile.
3. Wähle über **+** einen Bezug. **@** filtert Beispielpfade, **/** Skills. Pfeiltasten und Enter bestätigen, Escape schließt die Auswahl. Eigene Dateien lassen sich einfügen, ablegen oder auswählen. Für die lokale Vorschau nur erfundene Testdaten nutzen.
4. Über das Schild wählst du die Berechtigung und den Planmodus. Stelle Modell und Aufwand ein. Der Kreis öffnet den simulierten Kontext. Nach dem Senden kannst du unterbrechen, umlenken oder eine Nachricht einreihen. „Antwort simulieren“ schließt den Versuch vorzeitig ab. Über „Antworten“ nimmst du Bezug auf einen Beitrag. „Vorlagen“ bietet zusätzlich eine simulierte Review-Übergabe.
5. Wechsle zwischen Alex und Sam. Die Eingabe bleibt unten, auch wenn ein Profil mehr Gespräche hat. Die [Aufgaben](clickdummy.html?projekt=nordlicht#profile=0) im zweiten Beispielprojekt werden separat gespeichert.

Vorlagen bleiben im lokalen Browser gespeichert. Eine gespeicherte Vorlage enthält keine Anhänge oder Zugriffsrechte. Die [Grenzen der Simulation](../../../agents-actors-and-personas/specs/agent-runtime.md#gemeinsamer-composer) gelten für alle Profilchats.

### Aufträge

1. Öffne [Aufträge → Kanban-Board](clickdummy.html#jobs). Wähle „Neuer Auftrag“ oder „Auftrag anlegen“ in der Inbox. Gib „Onboarding vereinfachen“ ein und wähle bei Bedarf einen anderen Agent.
2. Kehre über „Aufträge“ im Chat zurück. Die Karte liegt in der Inbox. Öffne sie und antworte „weiß nicht“. Die Rückfrage erscheint einmal in „Braucht dich“.
3. Antworte „Vergleiche zwei Varianten für die erste Anmeldung“. Die Karte bleibt in „Bereit“. Starte die Warteschlange im persönlichen Backlog oder aktiviere Always-on für den automatischen Start.
4. Öffne den Chat erneut. Probiere „Rückfrage simulieren“ aus, beantworte sie und wähle nach dem erneuten Start „Abschluss simulieren“. Die Karte unter „Beendet“ führt zum Gespräch zurück.

Der Tab merkt sich den zuletzt gewählten Agent für den nächsten Auftrag. Beim Neuladen werden die Beispielaufträge zurückgesetzt. Die Probe erkennt einzelne unklare Antworten per Textregel.

### Agenten-Backlog

1. Aktiviere in [Alex’ KI-Profil](clickdummy.html#actors) „Always-on-Agent“ und speichere. Öffne den Direktchat und wähle oben rechts „Backlog“. Wähle „Weitere Starts pausieren“ und „Drei Beispielaufträge laden“. Die zeitkritische Prüfung steht zuerst.
2. Ändere die Reihenfolge mit den Pfeilen oder wähle „Agent priorisieren lassen“. Mit „Starts fortsetzen“ beginnt der erste Auftrag nach kurzer Wartezeit.
3. Öffne den laufenden Auftrag und simuliere eine Rückfrage. Kehre zum Backlog zurück. Der nächste Auftrag läuft an. Antworte im ersten Chat und beobachte die erneute Einordnung.
4. Öffne im Direktchat ein anderes Profil und lade über „Backlog“ weitere Beispiele. Auf dem Kanban-Board zeigt „Bereit“ den Platz je Agent. Auch beim Wechsel in die Inbox arbeiten die Warteschlangen weiter.

Die Probe läuft nur im offenen Tab. Ein freier Always-on-Agent startet nach 4,5 Sekunden. Ein neuer Auftrag endet nach rund 20 Sekunden mit einem simulierten Protokoll, die drei Beispiele haben vorbereitete Ergebnisse. Die interaktiven Beispiele zu Scanner und Gegenprobe laufen bei wartenden Folgeaufträgen selbstständig bis zur nächsten Entscheidung. Neuladen setzt die Simulation zurück.

### Zeitplan aus dem Direktchat

1. Schreibe [Robin](clickdummy.html#profile=1) „Fasse mir jeden Montag und Mittwoch um 9 Uhr die offenen Tickets zusammen.“
2. Wähle „Anpassen“, ändere die Uhrzeit und übernimm den Vorschlag. Im Backlog gibt es noch keinen Zeitplan. Erst „Aktivieren“ speichert ihn.
3. Probiere „Prüfe täglich die Inbox“ und antworte auf die Rückfrage mit „Um 8 Uhr“. Mit „Lieber um 10:30 Uhr“ kannst du die Uhrzeit korrigieren. Verwirf den Vorschlag.
4. Schalte Always-on im Backlog um. Öffne „Profil bearbeiten“ und prüfe den gespeicherten Wert. Die Direktchat-Liste zeigt mit Punkt und Wort den Arbeitszustand. Beim Antworten hat „Antwortet“ Vorrang, danach folgen laufende Aufträge, Rückfragen, pausierte Starts, bereite Aufträge und „Frei“.

Die Erkennung nutzt deutsche Textmuster und simulierte Antworten. Unbestätigte Vorschläge bleiben im offenen Tab.

### Wiederkehrende Aufgaben

1. Öffne [Alex im Direktchat](clickdummy.html#profile=0) → Backlog → „Zeitplan“. Gib Titel und Auftrag ein. Wähle beispielsweise Montag und Mittwoch um 09:00 Uhr. Prüfe den nächsten Termin und speichere.
2. Wähle „Termin simulieren“. Ohne Always-on bleibt der Auftrag bereit. „Warteschlange starten“ arbeitet alle bereiten Aufträge nacheinander ab. Ist der Durchlauf beendet, wartet der nächste fällige Auftrag auf einen neuen Start. Mit Always-on beginnt die Abarbeitung selbstständig.
3. Simuliere während der Bearbeitung einen zweiten Termin. Der Verlauf vermerkt den übersprungenen Termin. Die reguläre Fälligkeit bleibt unverändert.
4. Pausiere den Zeitplan und lade neu. Die Einstellungen bleiben lokal erhalten. Bereits angelegte Aufträge und aktive Ausführungen werden beim Neuladen zurückgesetzt.

### Auftragsdetails

1. Öffne [Testereignisse prüfen](clickdummy.html#job=scan) über die Karte auf dem Board oder per Klick in der Liste „Läuft“. Der Zurück-Button führt zum jeweiligen Einstieg. Rechts zeigt der markierte Schritt, welche Scan-IDs Robin vergleicht. Auf schmalen Fenstern wechselt „Details“ zur Übersicht.
2. Tippe „Wie erklärst du die Abweichung?“ und öffne „Vergleich der Scan-IDs“. Mit „Im Chat zitieren“ erscheint der Zwischenstand als Bezug über dem unveränderten Entwurf. Sende die Frage.
3. Wähle „Nächsten Schritt simulieren“ und öffne den Bestandsabgleich. Nach „Abschluss simulieren“ steht der Prüfbericht neben den Zwischenständen bereit. Über „Aufträge“ kehrst du zur Karte zurück.
4. Bei „Gegenprobe mit Sam“ prüfst du Kontext und Rechte vor dem Agentenwechsel. Eine Nachricht ersetzt keine Freigabe. Die fachliche Prüfung bleibt im Studio.

### KI-Profile und Agent-Editor

Im Abschnitt „Direktchat“ öffnet ein Klick auf den Namen das Gespräch. Der kleine Stern verschiebt das Profil an den Anfang derselben Liste. Mehrere Favoriten sind möglich. Der Stern in der Actor-Auswahl der Ideation setzt weiterhin den Interview-Standard.

1. Öffne [KI-Profile](clickdummy.html#actors). Wähle Alex oder erstelle einen Agenten. Vergleiche die Sprachproben unter „Persönlichkeit“.
2. Wähle [Fähigkeiten](clickdummy.html#actors&tab=1). Ändere einen Skill und ein Werkzeug getrennt. Aktiviere bei Bedarf „Experten konsultieren“.
3. Öffne [Verhalten](clickdummy.html#actors&tab=4). Klappe „Arbeitsmodi“ und die Testszene nach Bedarf auf. Starte den Test und gehe mit „Weiter“ bis zum Ergebnis. Klappe unter der gewählten Aktion die Alternativen auf und prüfe die Gründe.
   - Lege einen Ast an. Er erscheint vor „Immer“. Ziehe ihn am Titel oder verschiebe ihn mit dem Pfeil hinter „Immer“. Prüfe die Warnung und wähle „Davor einordnen“.
   - Öffne eine Bedingung oder Aktion, ändere Inhalt und Position und brich ab. Wiederhole den Versuch mit „Übernehmen“ und prüfe beide Änderungen.
4. Verschiebe unter [Ziele](clickdummy.html#actors&tab=2) das zweite Ziel ganz nach oben. Gehe innerhalb der Ansicht zurück zu „Verhalten“ und spiele denselben Fall durch. Achte auf das Ziel und das Erfolgskriterium im Ergebnis.
5. Speichere und öffne den Direktchat. Sende „Bitte antworte knapp.“ und wähle „Antwort simulieren“. Unter [Gedächtnis](clickdummy.html#actors&tab=3) kannst du den Eintrag prüfen, bearbeiten oder entfernen. Speichere deine Änderung. [Nordlicht](clickdummy.html?projekt=nordlicht#actors&tab=3) zeigt einen getrennten Bestand.

Profile, Favoriten und Erinnerungen liegen pro Beispielprojekt im lokalen Browser. Die Probe erkennt „Ich bevorzuge …“, „Bitte antworte …“ und „Merke dir …“. Es gibt keine semantische Analyse und keine echte Verbindung zu einem Anbieter. Die fünf Bereiche teilen sich einen Entwurf. Die Direktlinks starten die Seite neu, daher vor dem Wechsel über einen Link speichern.

## Das erste Interview ausprobieren

Sende „Ich möchte aus Interviewnotizen erkennen, welche Probleme bei mehreren Kunden auftauchen.“ Wähle „Ähnliche Aussagen gruppieren“ und „Originalzitate vergleichen“. Ergänze im Composer „Auch Widersprüche zeigen“. Erst nach dem Senden erscheint die Kombination unter „Richtung“. Der Actor fragt nach zwei schwer einzuordnenden Aussagen. Korrigiere rechts die Formulierung und vergleiche sie mit dem Gespräch. Die Vorschläge und Rückfragen sind für ausgewählte Beispiele vorformuliert.

## Eigeninitiative ausprobieren

Öffne die [KI-Profile](clickdummy.html#actors), wähle einen Actor und speichere seine „Eigeninitiative im Interview“. Sende in der Ideation beispielsweise „Ich möchte spontane Ideen schnell festhalten. Vor dem Speichern ist eine Pflichtkategorie erforderlich.“ Wechsle die Stufe und öffne das Interview erneut. Vergleiche den Hinweis am Entwurf und die unveränderte Frage im Chat. „Im Chat vertiefen“ öffnet die Abwägung. Für einen zweiten Fall probiere „Jeder Scan soll nur einmal zählen.“

Die Anmerkungen starten eingeklappt. Öffne den Kurztext rechts, wähle „Ausblenden“ und klappe unter „Abschnitt ergänzen“ die Liste „Ausgeblendet“ auf. „Wieder einblenden“ bringt die Anmerkung zurück. Die Liste bleibt beim Fortsetzen erhalten.

## Auf eine Änderung reagieren

Antworte auf die Frage zur Zielgruppe mit „Produktteam“. Beginne eine Antwort zum gewünschten Ergebnis. Klicke rechts auf „Zielgruppe“, trage im Dialog „Support-Mitarbeitende im Kundengespräch“ ein und speichere. Wähle am Hinweis „Im Chat vertiefen“. Sende deine angefangene Antwort. Antworte auf die Rückfrage mit „Einen ähnlichen Fall öffnen“. Rechts kannst du den Vorschlag zum gewünschten Ergebnis bearbeiten, übernehmen oder verwerfen.

## Von der Idee zum ersten User Flow

1. Schreib direkt in den Chat oder wähle eine Beispielsituation. Enter sendet, Umschalt+Enter fügt einen Zeilenumbruch ein. Erst die erste gesendete Nachricht startet die Refinement-Session.
2. Beantworte die nächste Frage. Passe rechts den Entwurf an. Der Chat behält den Wortlaut deiner Antworten. Kehre über „Ideation“ auf die Startseite zurück und öffne das Gespräch unter „Interview fortsetzen“. Auch nach dem Neuladen ist eine noch nicht gesendete Antwort vorhanden.
3. Öffne den Feature Backlog. Der Entwurf zählt noch nicht als Feature. „Idee ausarbeiten“ führt hier und aus der Kopfzeile in den Chat.
4. Wähle „In Feature umwandeln“ oder ordne den Entwurf einem bestehenden Feature zu. Wähle am Feature „Research starten“. Prüfe die Frage und den aufklappbaren Auftrag für `feature-discovery-research`. Abbrechen erhält das Feature ohne einen Research-Auftrag.
5. Starte die Research und schreibe im Feature-Chat oder über „Interview“ im bisherigen Gespräch weiter. Der Actor arbeitet mit einer Kopie des Entwurfs. Über „Details“ kannst du die Simulation vorzeitig abschließen. Beim Verlassen des Studios ist die Runde auch über „Agents und Inbox“ erreichbar. Nach einem Neuladen kann eine unterbrochene Runde über „Runde fortsetzen“ neu simuliert werden.
6. Wähle in der Arbeitsfläche „Flow prüfen“. Frage „Warum dieser Flow?“ oder lass dir eine Alternative zeigen. Probiere „Schritt 2: Artikel scannen“ und „Neuer Schritt: Menge bestätigen“. Weitere Texte landen als Designhinweis in der Übergabe. Bearbeite rechts direkt die Schritte und ihre Reihenfolge. Die Auswahl der Research-Beiträge und eigene Befunde mit Quelle bleiben pro Runde erhalten.
7. Wähle „Übergabe prüfen“. Ändere die Beschriftung der Hauptaktion. Der Auftrag für `ui-clickdummy` ist aufklappbar und kopierbar. Erst „Freigeben und ausprobieren“ öffnet den Prototyp. Bei vorbereiteten Mustern folgt der Testfortschritt deinen Aktionen. „Eigener Leitfaden“ zeigt die vereinbarten Schritte separat. Im Muster „Eigene Schrittfolge“ führt die Hauptaktion von Station zu Station.
8. Probiere „Zur Research“ und „Interview“. Auch eine ungesendete Antwort bleibt stehen. Weitere Runden sind über die Auswahl „Research-Runde“ erreichbar. „Als User Flow öffnen“ überträgt die freigegebene Fassung in den Flow-Editor.

## Whiteboard und User Flows

### Board-Chat

[Mit drei Notizen starten](clickdummy.html#beispiel) · [Leeres Board](clickdummy.html#board) · [Geänderter Stand](clickdummy.html#konflikt)

1. Das Sparkle-Symbol oben rechts blendet den schwebenden Chat ein und aus. Die Uhr öffnet den scrollbaren Verlauf über der nativen Eingabe. Beide Aktionen lassen den Entwurf unangetastet.
2. Wähle eine Notiz, mehrere mit Umschalt+Klick oder die Gruppe durch Klick auf ihren Titel. „Im Chat besprechen“ fokussiert den Composer. Über die Kontextangabe kannst du die Notizen für den nächsten Beitrag weiter einschränken.
3. „Zuhören“ hält die Nachricht im Gespräch fest. Wähle „Co-Design“ und sende einen Auftrag. „Zum Vorschlag“ bringt die Karte in den sichtbaren Bereich. Wechsle das Profil und wieder zurück. Vorschlag und Entwurf gehören zum jeweiligen Profil und Board.
4. Verschiebe eine Notiz, während der Vorschlag offen ist. „Neu prüfen“ stellt den Auftrag wieder her. Prüfe den Kontext und sende ihn erneut. „Verwerfen“ lässt das Board unverändert, „Übernehmen“ fügt eine Notiz hinzu. Die Übernahme ist rückgängig zu machen.
5. Über die Werkzeugleiste oder das Kontextmenü einer Notiz öffnest du „User Flow aus Auswahl“. Prüfe Titel, Ziel und Reihenfolge. Ändere einzelne Schritte und bestätige. Jeder Schritt zeigt seine Ausgangsnotiz. „Auf dem Board zeigen“ führt zur Quelle zurück.

### Drei interaktive Flow-Demos

Öffne die [Feature-Übersicht](clickdummy.html?bestand=flows#features). Wähle den Feature-Namen und dann „Ablauf ansehen“. Die Demoauswahl in der Kopfzeile wechselt das Beispiel. Mit „Zum Feature“ kommst du zurück. Das normale Projekt öffnet „Flow-Demos“ in einem eigenen Tab.

| Ablauf | Probe | Beobachtung |
|---|---|---|
| [Wareneingang](clickdummy.html?bestand=flows#demo=scan) | „Im Flow testen“, scannen, zur Entscheidung gehen und „Erneut scannen“ wählen. | Der Bestand bleibt bei 12. Erst die Bestätigung erhöht ihn einmal auf 13. Probiere auch die ausbleibende Antwort und den Statusabgleich. |
| [Dateiwechsel](clickdummy.html?bestand=flows#demo=file) | Notiz ändern, Session wechseln, zwischen Speichern, Hierbleiben und Verwerfen entscheiden. | Bei Abbruch bleibt der Text offen. Speichern erhält ihn. Verwerfen zeigt die ursprüngliche Fassung. |
| [Warenkorb teilen](clickdummy.html?bestand=flows#demo=cart) | Menge wählen, Link erstellen, in der Kopie die Menge ändern. | Das Original bleibt unverändert. Vergleiche den Leselink und einen abgelaufenen Link. |

Klicke einen Knoten an, um Perspektive, Ziel und Auslöser zu prüfen. „Im Flow testen“ führt durch die simulierten Aktionen. „Anderen Weg testen“ kehrt zur Entscheidung zurück. Im Editor bleiben Varianten, Vergleich und Abnahme verfügbar.

### Eigene Verzweigungen

1. Wähle im [Wareneingang](clickdummy.html?bestand=flows#demo=scan) die Entscheidung „Was passiert vor der Buchung?“ und „Ausgang hinzufügen“. Bei einem einfachen Schritt heißt die Aktion „Verzweigung hinzufügen“. Gib dem bisherigen Weg und dem neuen Ausgang eindeutige Namen.
2. Probiere „Barcode beschädigt“ mit einem neuen Schritt „Nummer eintippen“. Leite ihn zur Bestätigung weiter. Alternativ kann ein Ausgang direkt zu einem vorhandenen Schritt, zu einem eigenen Ende oder zurück zu einem früheren Schritt führen.
3. Vergleiche „Original“ und „Vorschau“. „Geänderten Weg testen“ beginnt an der Entscheidung und hebt den neuen Ausgang hervor. „Ganzen Flow testen“ startet am Anfang der angezeigten Fassung. Über „Zum Vergleich“ kehrst du zurück. Wähle die Vorschau und übernimm sie als neue Version oder verwirf sie. Ein Klick auf eine Ausgangsbeschriftung öffnet die Bearbeitung einschließlich Entfernen.
4. Öffne für eine zweite Probe die unveränderte Demo und wähle „Flow prüfen“. Sende im Chat `Vorschlag 1 zurück zu Schritt 1`. Wähle über der Eingabe „Vorschlag 1 anzeigen“ und spiele „Barcode unlesbar“ durch. Kannst du den Artikel nach dem Rücksprung noch einmal scannen und die Buchung abschließen?

**Navigation.** „Detail“ hält den bearbeiteten Weg lesbar. „Übersicht“ passt alle erreichbaren Wege in die Fläche ein. Nummern im Diagramm, im Test und in der Versionsliste bezeichnen denselben Schritt. Verschiedene Ausgänge können zum selben Ziel führen. Die Versionsliste zeigt nach dem Umleiten nur erreichbare Schritte.

**Speicherung.** Die Demos gelten nur im Tab. Einen eigenen Flow kannst du im Feature-Chat vorschlagen, bestätigen und über „Ablauf ansehen“ verzweigen. Übernommene Versionen dieser Flows bleiben im Browser am Feature erhalten.

**Grenzen.** Die Prüfung simuliert den Agenten lokal mit Regeln für Fehler, Abbruch, Wiederholung und vorbereitete Fälle je Demo. Eigene Ausgänge testen die Navigation im Diagramm. Die App öffnet keine echten Dateien oder Freigabelinks und führt keine Buchungen aus. Der Studio-Clickdummy übernimmt die Interaktion aus dem Whiteboards-Entwurf für Notizen und Gruppen. Es gibt keinen gemeinsamen Speicher mit dem separaten Whiteboards-Editor.

### Vom Flow zum spielbaren Prototyp

Öffne einen gespeicherten visuellen Ablauf und wähle „Prototyp erstellen“. Der Prototyp startet mit allen erreichbaren Wegen. „Im Flow testen“ bleibt die Prüfung im Diagramm. In einer offenen Änderungsvorschau kannst du den Weg vorab testen. Übernimm sie, um daraus einen Prototyp zu erzeugen.

- [Wareneingang](clickdummy.html?bestand=flows#demo=scan) · Artikel scannen, Antwort simulieren und erneut scannen. Bestätige die erste Buchung. Springe rechts unter „Wege“ zur Entscheidung zurück und lasse die Antwort aus. Prüfe den Bestand nach dem Statusabgleich.
- [Dateiwechsel](clickdummy.html?bestand=flows#demo=file) · Ändere die Notiz und verwirf sie beim Wechsel. Springe zurück und speichere denselben Text. Die Wegübersicht zählt beide Ausgänge.
- [Warenkorb](clickdummy.html?bestand=flows#demo=cart) · Ändere die Menge in einer Kopie. Springe zurück und öffne den Leselink. Das Original behält die ursprüngliche Menge.
- Eigene Flows · Die Schritte werden zu Screens, die benannten Ausgänge zu Aktionen. Zusätzliche Wege kannst du an der Quelle modellieren. Über „Zum Flow“ öffnest du die verknüpfte Variante und Version.

„Anderen Weg ausprobieren“ springt am Wegende zur letzten Entscheidung zurück. Bei einem Rücksprung werden Eingaben und Stand der gewählten Entscheidung wiederhergestellt. Unter „Andere besuchte Entscheidungen“ erreichst du zuletzt besuchte Entscheidungen aus verlassenen Zweigen. „Neu spielen“ setzt den Lauf zurück. Die Anzahl ausprobierter Ausgänge bleibt für diese Prototyp-Version erhalten.

„Prototyp öffnen“ setzt den vorhandenen Stand fort. Nach einer Änderung am Flow erzeugt „Prototyp erstellen“ eine weitere Version desselben Prototyps. Der Versionswähler öffnet frühere Fassungen mit ihrem jeweiligen Spielstand. „Feedback“ unterstützt Elementkommentare und den Vergleich von Änderungen. Eine neue Generierung basiert auf dem gewählten Flow. „Zum Flow“ führt zur Quelle. Mit „Zurück zu Prototyp“ erreichst du die gerade gespielte Fassung, auch wenn eine neuere existiert.

**Anpassungen prüfen.** Benenne im Dateiwechsel per Elementkommentar den Button „Verwerfen und wechseln“ um und gib den Vorschlag frei. Entferne im Flow den Ausgang „Speichern“ und erstelle eine neue Prototyp-Version. Die neue Beschriftung bleibt am Ausgang „Verwerfen“ erhalten, obwohl er seine Position wechselt. Anpassungen für entfallene Ausgänge erscheinen unter „Wege“ zur Prüfung. Öffne bei Bedarf die frühere Fassung oder kommentiere das gewünschte Element neu.

Die Simulation der drei Beispiele läuft lokal. Eigene Schritte übernehmen Text und Navigation. Prototypen und Spielstände gelten für den geöffneten Tab.

## Elementfeedback und gemeinsame Freigabe

1. Öffne [Dateiwechsel](clickdummy.html#testen). Wähle „Kommentieren“ und klicke „Session wechseln“. Schreibe `Nenne den Button „Wechseln“`. Speichere den Kommentar. Die Schaltfläche führt ihre eigentliche Aktion dabei nicht aus.
2. Kommentiere die Überschrift mit „Bitte deutlicher hervorheben“. Beende den Modus mit Escape. Klicke jetzt „Session wechseln“ und lasse die Rückfrage offen.
3. Öffne „Zustand ansehen“ bei Kommentar 1. In der Testkopie siehst du die Datei vor dem Wechsel. „Zurück zum Test“ führt wieder zur offenen Rückfrage.
4. Wähle „Änderungen vorschlagen“. Wechsle zwischen „Original“ und „Vorschau“. Frage im Chat „Warum Kommentar 2?“ oder schreibe `Hauptaktion „Wechsel starten“`. Unter „Vorschlag anpassen“ lassen sich die Änderungen direkt bearbeiten.
5. „Freigeben und neue Version testen“ erzeugt die nächste Version. Neben dem spielbaren Test zeigt „Neu gegenüber #1“ die Änderungen und Gründe. „Diskussion zu #1 ansehen“ öffnet den Austausch zum Zeitpunkt der Freigabe. Über „Verlauf“ erreichst du die Ausgangsversion.
6. Gegenprobe im Wareneingang mit Schutz vor Doppelscan. Kommentiere die gesperrte Schaltfläche während der Buchung. Beende den Modus und empfange die Antwort. Die Kopie zeigt weiter die ausstehende Bestätigung, der laufende Test die gebuchte Menge.

Die Probe ist lokal im offenen Tab. Sie unterstützt die Studio-Testmuster und die freie Schrittfolge. Die Agentenantworten sind simuliert. Beschriftungen in Anführungszeichen, Hinweise, Hervorhebungen und die vorbereiteten Varianten sind direkt erprobbar.

### Browserprobe der Studio-Iteration

Mit installiertem Playwright und Chromium im Projektstamm ausführen.

```sh
node --test .scratch/design-studio/prototype/produktstudio-gesamt/studio-flow.test.mjs
```

Der [Prüfbericht](../../../agents-actors-and-personas/research/agent-runtime/review-studio-flow.md) beschreibt die Änderungen. Die Probe prüft drei Fensterbreiten mit voneinander getrennten Browserprofilen.

## [Ticket 35](../../../agents-actors-and-personas/issues/35-journey-zum-test.md) · Test ohne sichtbares Vorergebnis

1. Öffne [die Journey](clickdummy.html#journey) und wähle am Schritt „Bestätigung abwarten“ den Testplan. Alternativ übergibt „Testplan vorbereiten“ aus dem Wareneingangs-Entwurf die Aufgabe. Der bestehende freie Test ist weiterhin über „Frei testen“ erreichbar.
2. Wähle „Doppelte Zustellung“ und A. Starte, scanne einmal und warte auf die Antwort. Schließe ab. Wähle „Nur Variante auf C ändern“ und wiederhole denselben Ablauf. Ausgangsmenge und erwartete Menge bleiben gleich.
3. Wähle „Zweiter Tastendruck“ und fünf Sekunden. Vergleiche A und D. Die zweite Betätigung bleibt möglich und erhält ihre eigene Scan-ID. Ausschließlich der sichtbare Wartestatus ändert sich.
4. Über „Testplan weitergeben“ den Plan kopieren. In einem zweiten Fenster [Testplan](clickdummy.html#testplan) öffnen und unter „Testplan einfügen“ einsetzen. Frühere Ergebnisse werden nicht mitkopiert. Beim Wiederholen im selben Fenster erscheinen frühere vergleichbare Läufe erst nach dem Abschluss.
5. Notiere fehlende Angaben als Lücke im Protokoll. Nur „Beobachtung festhalten“ schreibt ausdrücklich beobachtetes Verhalten in den Pool. Bei einem importierten Plan erfolgt keine automatische Zuordnung zu einer nur gleichnamigen Persona.

## Ein Rundgang in sechs Schritten

1. **Personas.** Lies Miras Annahme aus v1 und öffne das Interview I-01. Prüfe danach B-02 und B-05 unter „KI-Vorschläge prüfen“. In B-05 ist der Ton hörbar und die Person scannt trotzdem erneut.
2. **Überarbeiten.** Wähle A für eine zusätzliche Bedingung oder B für zwei Erklärungen. Passe den Wortlaut, den Vertrauensgrad und die lokale Einschätzung an. „Zuordnen“ bewertet jede Quelle für die jeweilige Annahme. Der Entscheidungsgrund ist für das Team bestimmt. Erst „v2 freigeben“ macht den Entwurf aktuell.
3. **Versionen.** Vergleiche v1 und v2. Wähle v1 im Verlauf, um sie als neuen Entwurf zu öffnen. Verwerfen lässt v2 unverändert. „Teamansicht“ zeigt nur den freigegebenen Projektanteil. Die Ansicht simuliert einen zweiten Rechner.
4. **Research.** Unter „Notizen“ gelangst du zu den Quellen, zur Gruppierung und zur Journey. Öffne am Schritt „Bestätigung abwarten“ den Test. Vergleiche A und C mit derselben Scan-ID. Vergleiche anschließend A und D mit einer verzögerten normalen Antwort. In D ist ein zweiter Druck weiter möglich. Ein Probelauf oder eine simulierte Persona erzeugt von sich aus keine Beobachtung.
5. **Ideation.** Öffne „Als Feedback verwenden“ am Profil oder an einer Erkenntnis. Ein Interview liefert über „Originalzitat auswählen“ ausschließlich die markierte Passage nach einer Vorschau. Spiele den Versuch, öffne ihn als User Flow und fixiere seinen Stand. Über „Zum Versuch“ kommst du zurück. Erstelle eine neue Version und öffne sie wieder als Flow. Die fixierte Fassung bleibt daneben erhalten.
6. **Weiter verfeinern.** Auf dem Whiteboard lassen sich eine Persona mit Versionsangabe, eine Erkenntnis, ein Versuch oder die Schritte eines Flows als Momentaufnahme ablegen. Unter „Team“ teilen sich KI-Profile und Akteursverzeichnis dieselben KI-Mitglieder. Unter „Prüfen“ kannst du Rückmeldungen aus dem Kundenportal aufs Board übernehmen. Der ältere Studio-Entwurf v0.4 ist dort als Archiv auswählbar.

## Rückmeldungen zur Oberfläche

Oben rechts „Prototyp“ öffnen, Beobachtung festhalten und weiterklicken. Der Eintrag merkt den Bereich und den Kontext. Sein Titel führt in den Bereich zurück. „Kopieren“ sammelt die Einträge für die nächste Runde. Ein Klick stellt keinen früheren Bearbeitungsstand der gesamten Seite wieder her.

## Direkte Einstiege

| Bereich | Szenarien |
|---|---|
| Personen und Material | [Profil](clickdummy.html#persona), [Pool](clickdummy.html#pool), [Notizen](clickdummy.html#notizen), [Cluster](clickdummy.html#cluster), [Journey](clickdummy.html#journey), [Test](clickdummy.html#test) |
| Gestaltung | [Dateiwechsel](clickdummy.html#testen), [Board](clickdummy.html#board), [Vorschlag](clickdummy.html#vorschlag), [Konflikt](clickdummy.html#konflikt), [Varianten](clickdummy.html#vergleich), [Abnahme](clickdummy.html#abnahme) |
| Zusammenarbeit | [Team](clickdummy.html#team), [KI-Profile](clickdummy.html#actors), [Prüfaufträge](clickdummy.html#review), [Rundgang](clickdummy.html#persona&panel) |
| Randfälle | [Leeres Board und leere Sammlung](clickdummy.html#leer), [Viele Notizen und Actors](clickdummy.html#stress) |

## Grenzen der Simulation

Die KI-Empfehlungen und der erkannte Widerspruch sind für Mira vorbereitet. Eigene Personas lassen sich mit eigenen Quellen, Bewertungen, Entwürfen und Versionen pflegen. Das Beispiel modelliert eine zentrale Annahme je Persona. Die Vertrauensstufe wird begründet und von Hand bestätigt. Belegzahlen sind keine statistische Sicherheit.

Die Vorschau verwendet vier vorbereitete Interaktionsmuster und eine freie Schrittfolge. Der Scan in der Ideation hat eine manuell ausgelöste Antwort. Der Usability-Test hat einstellbare Verzögerungen. Die beiden Kundenportal-Ansichten sind eigenständige Prüfbeispiele. Es gibt keine Modellaufrufe, echte Synchronisation, externe Recherche oder automatische Übertragung an ein Projekt. Der gemeinsame Clickdummy ersetzt die beiden Projekt-Skills nicht.

Der Gesamtentwurf führt die lokalen Vorlagen [Produktstudio](../produktstudio/README.md), [Akteure](../../../agents-actors-and-personas/prototype/akteure/README.md) und [Studio](../design-studio/README.md) zusammen. Die bisherigen Dateien bleiben als Vergleichsstände erhalten.
