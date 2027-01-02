# Der erste Bildschirm

[Projektstart](../projektstart.md) · [Anwendungsfälle](anwendungsfaelle.md) · [Datenmodell](datenmodell.md)

**Einstieg.** Minimap läuft am Rechner, das Projekt ist eingerichtet und geöffnet. Das gekoppelte iPhone erreicht den Rechner über Remote Control. Ich wähle das Projekt in Safari. Ich lande im fortlaufenden Minimap-Chat für dieses Projekt. Ich kann sofort eine Aufgabe eingeben, den Stand nachlesen oder ein Gespräch fortsetzen. Ich muss weder einen Agenten noch einen Anbieter auswählen.

## Zum ersten Mal heute

Textskizze mit erfundenen Daten. Sie zeigt den gesamten Inhalt einschließlich der Teile, zu denen man auf dem iPhone scrollt. Oben steht das Projekt. Die erste Nachricht kommt von Minimap. Die Listen gehören unter die Nachricht. Die Eingabe bleibt beim Scrollen am unteren Rand erreichbar.

```text
‹ Projekte       Nordlicht       Verbunden

Minimap                                  Heute
Was möchtest du als Nächstes erledigen?

Gestern hast du mit Mia die mobile Suche
skizziert. Offen ist, ob sie neben den
Projektnamen passt.

3 PRs sind offen. Ich würde mit PR 42
anfangen. Alle sechs Prüfungen sind grün,
das Review fehlt noch.
                           PR 42 ansehen ›

Letzte Sessions                         Alle ›
CSV-Export planen               vor 8 Min.
Wartet auf dich

Mobile Suche                       gestern
Mia · Ruht

Lesbarkeit im Dunkelmodus          gestern
Mia · Ruht

Offene Pull Requests                     Alle ›
42  Filter für Berichte        Review fehlt
39  Navigation vereinfachen    Freigegeben
36  Suche nach Kategorien     Tests laufen

[ Idee oder Aufgabe schreiben …             ]
```

„Gestern“ führt zum konkreten Chat **Mobile Suche**, der Vorschlag zur Ansicht von **PR 42**. Beides sind Angebote. Ein Tipp auf das Eingabefeld genügt, um stattdessen „Plane den CSV-Export für Berichte“ zu schreiben. Der Auftrag geht ohne Bezug auf den letzten Chat oder den vorgeschlagenen PR an den gewählten Agenten.

**Überblick und Zusammenfassung.** Minimap zeigt sofort die belegten Informationen, die der Rechner schon kennt. Es wartet dafür auf keinen Agenten. Für mehr Details kann ich zum Beispiel schreiben „Fasse mir die Entscheidungen zur mobilen Suche zusammen und nenne die offenen Fragen.“ Erst mit dem Senden wird daraus ein Auftrag an den gewählten Agenten. „Tagesüberblick“ zeigt jederzeit wieder die Fakten.

Die Texte illustrieren den Informationsgehalt. Die Aussage über den Platz der Suche setzt eine freigegebene, belegte Gesprächsnotiz voraus. Liegt nur der Titel vor, lautet der Satz „Gestern hast du mit Mia an ‚Mobile Suche‘ gearbeitet.“ Ein Vorschlag führt keine Aktion aus. Der Hinweis auf das Review ist kein Auftrag, etwas freizugeben.

### Was im Blick bleibt

- **Kopf.** Zurück zur Projektwahl, aktuelles Projekt und Verbindungszustand als Wort. Kein zusätzlicher Titel „Neuer Chat“.
- **Chat.** Die Frage und der kurze Tagesüberblick erscheinen im Gesprächsbereich. Kein eigenes Fenster, keine Bestätigung, kein künstlicher erster Auftrag. Die Orientierung gehört zum Einstieg und wird nicht automatisch als Nachricht im späteren Chat gespeichert.
- **Letzte Sessions.** Der fortlaufende Projektchat zählt als eine Session, auch mit mehreren Aufträgen. Pro Gespräch eine Zeile mit Titel, letzter Aktivität und Status. Eigene Agenten stehen mit Namen dabei. Beim Standardagenten entfällt der Zusatz, solange die Ablage keinen anderen Eindruck erweckt. Liegt ein Chat mit Minimap bei Mia, steht dort zum Beispiel „Mit Minimap · Bei Mia abgelegt“. Öffnen und Antworten führen zum selben Chat. Zwei Chats mit Mia bleiben zwei Ziele. Bei gleichen Titeln helfen z. B. ihr PR-Bezug und der Zeitpunkt.
- **Teilnehmer im geöffneten Chat.** In „Mobile Suche“ sehe ich nach Noahs [bestätigtem Beitritt](datenmodell.md#ab-wann-zählt-ein-agent-als-teilnehmer) „Mia (führt den Chat)“, „Du“ und „Noah“, auch wenn Noah noch nichts geschrieben hat. Am Projektstart bleibt es eine Zeile für „Mobile Suche“ mit Mia.
- **Hierarchie.** Mia [berichtet fachlich an Noah und organisatorisch an Lea](datenmodell.md#hierarchie-der-agenten). In „Letzte Sessions“ erscheint „Mobile Suche“ einmal mit Mia. Es entstehen keine weiteren Listeneinträge. Noah und Lea erhalten durch die Hierarchie weder Statusmeldungen noch Zugriff. In den Chatdetails erscheint Noah erst nach seinem bestätigten Beitritt.
- **Chatmenü.** „An einen Agenten hängen“ erscheint bei einem Minimap-Chat ohne Ablage, wenn ich Chats ordnen darf. Ein Chat mit Mia ist bereits bei ihr zu finden. War er früher zusätzlich bei Noah abgelegt, sehe ich „Mit Mia · Bei Noah abgelegt“ und kann diese [Zuordnung lösen](datenmodell.md#wann-ist-eine-zuordnung-sinnvoll). Danach bleibt „Mit Mia“.
- **Offene Pull Requests.** Nummer, Titel und der bekannte Stand als Text. Ein Entwurf ist als solcher erkennbar. „Alle“ öffnet die vollständige gefilterte Ansicht für genau dieses Projekt. Die Skizze zeigt je drei Beispiele, keine feste Obergrenze.
- **Eingabe.** Der ruhende Composer belegt **genau eine Zeile**, auch mit einem Entwurf. Keine zweite dauerhaft sichtbare Leiste für Agent, Kontext oder Optionen. Der Text bleibt vollständig erhalten. Die Tastatur öffnet sich erst auf Wunsch. Auch bei großer Schrift, mit Bildschirmtastatur und am unteren Safari-Rand bleiben Eingabe und letzter Listeneintrag erreichbar.

### Der Composer als Eingang

Ohne Auswahl schreibe ich im **Projektchat mit Minimap**. Er ist mein Eingang für Aufgaben, offene Entscheidungen und Ergebnisse. Den Tagesüberblick sehe ich je Gerät einmal am Tag. Die Aufträge und ihre Antworten bleiben über Geräte und Tage hinweg im selben Verlauf. Für die Orientierung ist kein eigener Wechsel in die Inbox nötig.

```text
‹ Projekte       Nordlicht       Verbunden

Minimap                         Zur Übersicht

Du · Mobile Suche
Bei langen Namen soll nur die Lupe stehen.
Denk auch an die Tastatur.

Minimap · Mobile Suche
Noah koordiniert zwei Frontend-Aufgaben.
Kopfzeile fertig · Tastatur in Arbeit
                         2 Einsätze ansehen ›

Minimap · CSV-Export
Welches Trennzeichen soll ich verwenden?
                         Auf CSV antworten ›

[ Idee oder Aufgabe schreiben …             ]
```

„Auf CSV antworten“ bindet meinen Text an den CSV-Auftrag. Auch wenn Noah jetzt die Suche fertig meldet, bleibt meine Antwort „Semikolon“ beim CSV-Export. Eine freie neue Aufgabe geht weiterhin an Minimap. Ist bei „Mach das so“ unklar, welchen Auftrag ich meine, fragt Minimap nach. Eine geschützte Freigabe erfordert ihre eigene Aktion.

Unter „Mobile Suche“ kann ich die freigegebenen [Worker-Chats und das gemeinsame Ergebnis](orchestrator.md#ein-auftrag-vom-iphone) aufrufen. Normale Statusänderungen aktualisieren den jeweiligen Auftrag. Der Eingang zeigt mir vor allem Rückfragen und entscheidungsreife Ergebnisse. Ein Verweis auf eine fremde Unterhaltung fügt deren Text nicht in meinen Projektchat ein.

**Direkt zu Mia.** Wähle ich für eine neue Unterhaltung im Composer Mia, entsteht ein separater Chat mit ihr. Der Minimap-Chat behält seinen Owner und seinen Verlauf. Beim nächsten freien Projektaufruf bin ich wieder bei Minimap.

### Eine Frage von Noah

Solange Noah [selbst entscheiden kann](ereignisse.md#was-noah-entscheiden-kann) und die Frage bei ihm liegt, steht beim Einsatz „Wartet auf Noah“. Der Zähler „Braucht dich“ bleibt unverändert. Gibt Noah sie an mich weiter, sehe ich im fortlaufenden Projektchat zum Beispiel folgende Karte.

> **Mobile Suche · Wartet auf dich**
>
> Frontend fragt zur Tastaturbedienung · Von Noah weitergegeben
>
> Soll Escape erst den Suchtext löschen oder die Suche sofort schließen?
>
> Noah empfiehlt „Erst den Text löschen, damit die Suche geöffnet bleibt.“
>
> **Erst Text löschen** · **Sofort schließen** · **Eigene Antwort**

Die Empfehlung ist keine Vorauswahl. Ein Tipp auf „Eigene Antwort“ bindet den Composer an diese Frage. Nur Öffnen oder Lesen beantwortet sie nicht. Die Karte und der Eintrag in der Inbox zeigen denselben offenen Vorgang. Nach bestätigter Antwort steht dort, wer entschieden hat. Solange B die Antwort noch nicht erhalten hat, bleibt der Zustellstand sichtbar. Ein Entwurf zum CSV-Export bleibt beim CSV-Auftrag.

### Eine Rückfrage an Noah

Ich öffne „Mobile Suche“ mit Mia. Für diese Rückfrage ist noch kein Noah-Chat festgelegt. In Mias Chat sehe ich den [Vorschlag für die erste Zustellung](datenfluesse.md#bericht-an-einen-agenten).

> **Mia möchte Noah fragen**
>
> Neuer Chat mit Noah · Rückfrage zu Mobile Suche
>
> Die Suche passt neben den Projektnamen. Bei langen Namen wird es eng. Was empfiehlst du?
>
> **Chat starten und senden** · Abbrechen

Beim Abbrechen bleibt der Vorschlag ungesendet. Nach der Freigabe sehe ich den Stand bei Mias Nachricht, etwa „Wartet auf Noah“. Nach Noahs Antwort kann ich beide Beiträge zusammen lesen.

> **Mia an Noah** · Beantwortet
>
> Die Suche passt neben den Projektnamen. Bei langen Namen wird es eng. Was empfiehlst du?
>
> **Noah antwortet**
>
> Bei wenig Platz würde ich nur die Lupe zeigen.

Mit „Übernimm Noahs Vorschlag“ schreibe ich direkt an Mia. Der Composer bleibt bei „Mobile Suche“. Falls ich inzwischen „CSV-Export planen“ geöffnet habe, bleibt auch dort mein Text stehen. Den neuen Chat mit Noah finde ich unter „Letzte Sessions“, sofern ich ihn sehen darf. Die Antwort erzeugt keine weitere Zeile für „Mobile Suche“.

## Wieder im selben Projekt

```text
‹ Projekte       Nordlicht       Verbunden

Minimap                   Tagesüberblick ›
Mobile Suche · Integration läuft
CSV-Export · Wartet auf dich
                         Zum Verlauf ›

Letzte Sessions                         Alle ›
CSV-Export planen               vor 8 Min.
Wartet auf dich
Mobile Suche                       gestern
Mia · Ruht

Offene Pull Requests                     Alle ›
42  Filter für Berichte        Review fehlt
…

[ Plane den CSV-Export für Berichte …        ]
```

Einmal pro **Projekt und Gerät**. Der Besuch am Rechner zählt für das iPhone nicht. Der Link „Tagesüberblick“ zeigt den aktuellen Stand erneut, ohne einen Chat anzulegen. Ein Wechsel zu einem anderen Projekt hat seinen eigenen Tagesstand. Ein direkt geöffneter Chat oder PR und die Rückkehr aus dem Hintergrund behalten ihr Ziel. Sie verbrauchen den Tagesüberblick nicht. Um Mitternacht wird kein laufendes Gespräch unterbrochen.

## Ein ganz neues Projekt

```text
‹ Projekte       Leuchtturm      Verbunden

Minimap
Was möchtest du als Nächstes erledigen?
Hier gibt es noch keine Chats oder
offenen Pull Requests. Beschreibe kurz,
was du als Erstes erreichen möchtest.

[ Idee oder Aufgabe schreiben …             ]
```

Das ist ein bestätigter Leerstand. Bei fehlender Verbindung steht stattdessen zum Beispiel „Rechner nicht erreichbar. Dein Entwurf bleibt hier.“ Bei einer unbekannten PR-Lage lautet der Hinweis „Offene PRs konnten nicht geladen werden.“ Der funktionierende Teil des Bildschirms bleibt verfügbar. Eine fehlende Berechtigung nennt die gesperrte Aktion. Es entsteht keine verdeckte Warteschlange.

## Übergabe an den Composer

| Augenblick | Was der Projektstart übergibt | Was beim Menschen bleibt |
| --- | --- | --- |
| Freie Eingabe | Projekt, Ziel „Projektchat“, lokaler Entwurf, erlaubte Agenten und passende Rechte | Sofort an Minimap schreiben. Den bestehenden Projektchat fortsetzen oder beim ersten Auftrag anlegen. |
| Antwort auf einen Auftrag | Projektchat und konkrete Auftragskennung | Den Bezug sehen und vor dem Senden lösen können. Neue Meldungen wechseln das Ziel nicht. |
| Antwort auf eine weitergegebene Frage | Auftrag, genaue Frage und erwartete Fassung | Die Frage beim Antworten sehen. Ist sie bereits geklärt, den eigenen Text erhalten und nicht als freien Auftrag senden. |
| Anderer Agent gewählt | Entwurf für einen eigenen neuen Chat | Bis zum ersten Senden änderbar. Der Owner des Projektchats bleibt Minimap. |
| PR angesehen | Zunächst nur die Detailansicht | Im Entwurf übernimmt erst „Im Chat besprechen“ den Bezug. Zurück erhält den Entwurf. |
| Chat geöffnet | Eindeutige Session, fester Owner, zugehöriger Verlauf und erlaubte Aktionen | Hier antworten oder zum eigenen Projektentwurf zurückkehren. |
| Gesendet | Bestätigung mit Session oder ein verständlicher Grund | Bei unklarem Ausgang den Stand prüfen. Kein automatischer zweiter Versuch. |

Während ich tippe, übernimmt ein später eintreffender Überblick weder den Fokus noch den Text und schiebt den Cursor nicht aus dem Bild. Die genaue Bedienung der aktivierten Eingabe, Anhänge, Vorschläge und das Senden gehören zum [Composer](../../../composer/spec.md). Der Projektstart und der Composer dürfen keinen zweiten Entwurf für dieselbe Eingabe pflegen. Die [Unterscheidung zwischen Owner, Teilnehmern und Zuordnung](datenmodell.md#owner-teilnehmer-und-zuordnung) gilt bei jeder Rückkehr.
