# Session-Kommunikation und Delegation im Composer

Entwurf vom 18. Dezember 2026 · [Native Agenten-Sessions](../spec.md)

[Composer als Chief of Staff ausprobieren](../prototype/chef/dist/clickdummy.html) · [Rundgang und Bauanleitung](../prototype/chef/README.md)

## Vom Auftrag zur Entscheidung

Im Gespräch mit „Chief of Staff“ schreibe ich „Können wir am Freitag veröffentlichen? Frag die laufende Migration nach Risiken und hol eine unabhängige Einschätzung von QA ein.“ Ich erlaube der Session einmalig, die Migration anzuschreiben und weitere Sessions zu starten. Der Agent beruft ein Council ein. Die Migration beendet erst ihren aktuellen Turn. QA startet in einer eigenen Session und meldet eine fehlende Prüfung. Ich sehe beide Beiträge im Ausgangschat und frage die Migration über `@Migration` selbst nach dem Rückweg. Der Chief of Staff fasst zusammen, wo sich beide einig sind, was offen ist und worauf seine Empfehlung beruht.

Jede native Session kann diese Rolle übernehmen. Eine gestartete Session besitzt einen eigenen Verlauf, lässt sich direkt ansprechen und kann nach eigener Freigabe weitere Sessions starten. Eine bereits laufende Session behält ihre bisherige Zuordnung. „Gestartet aus“ beschreibt die Herkunft, eine Nachricht allein verändert sie nie.

**Festgelegt** sind direkter Versand durch Menschen und native Agents, der Einstieg über @ und Menü, das Starten weiterer Sessions und die einmalige Freigabe pro Session für begrenzte autonome Arbeit. Die folgenden Grenzen und Standardwerte sind Entwurfsvorschläge für die erste Umsetzung.

## Mitgelieferte Agentenrollen

„Chief of Staff“ priorisiert Entscheidungen, holt unabhängige Einschätzungen ein und gibt eine begründete Empfehlung. „Orchestrator“ zerlegt einen Auftrag, ordnet Abhängigkeiten und prüft die Ergebnisse. [Im Clickdummy einen Orchestrator beauftragen](../prototype/chef/dist/clickdummy.html#orchestrator).

Beide Rollen stehen im freien nativen Sessionstart, für neue Teamaufträge und als Profilvorlagen in der Agent Inbox zur Wahl. Die Rollenbeschreibung wird Teil des Startauftrags. Eigene Namen bleiben möglich. Die Auswahl aktiviert weder Delegation noch Autopilot und ändert keine Berechtigungen. Die Automatik des Boards behält ihre eigenen Vorlagen.

## Composer

```text
An   [Migration · läuft ×]  [QA · neu ×]       + Hinzufügen
Welche Risiken sprechen gegen Freitag?
───────────────────────────────────────────────────────────
[+] [@ Sessions ▾]   [Delegation · 7 von 10 übrig]  [Council einberufen]
```

- Ohne Ziel geht die Eingabe wie bisher an die aktive Session. Das Menü „@ Sessions“ bietet „Nachricht senden“, „Neue Session starten“ und „Council einberufen“. Dieselbe Auswahl ist im bestehenden @-Picker neben Dateien erreichbar. Treffer nach Namen filtern, mit Pfeiltasten wählen, Enter übernimmt, Escape schließt. Die Auswahl ersetzt nur das angefangene @-Wort. Freitext, eingefügte Erwähnungen und E-Mail-Adressen lösen keinen Versand aus.
- Die Liste zeigt native Sessions desselben Ordners mit Name, Anbieter, relativem Arbeitsordner und Statuswort. Bei gleichen Namen hilft eine kurze ID. Die eigene Session entfällt. Beendete, unzugängliche oder anderweitig gesteuerte Ziele zeigen den Grund der Sperre. Laufende Ziele sind mit „Wartet bis zum nächsten freien Turn“ wählbar.
- Die Adresszeile bleibt über dem Text sichtbar. Jedes Ziel lässt sich entfernen. Bei mehreren Zielen wechselt die Aktion sichtbar zu „Council einberufen“. In schmalen Feldern öffnet „+2 weitere“ die vollständige Auswahl. Alle Aktionen haben zugängliche Namen, sichtbaren Fokus und deutsche und englische Texte. Nach der Auswahl kehrt der Fokus zum Eingabefeld zurück.
- Die Aktion heißt je nach Ziel „An Migration senden“, „Session starten“ oder „Council einberufen“. Eine Direktnachricht geht ausschließlich an das Ziel. Der Ausgangschat zeigt einen Beleg. Wer den eigenen Agenten mit der Koordination beauftragen will, schreibt ihm ohne Adressat. Die Vorschau zeigt vor dem Versand den tatsächlich geteilten Inhalt. Standard ist nur der Nachrichtentext. Zitate und freigegebene Auszüge sind explizit auszuwählen. Ungeeignete Anhänge blockieren mit Erklärung. Kein stilles Weiterreichen von Verlauf, Zugangsdaten, Entwurf oder Freigaben.
- Pro Session bleiben Text und Adressierung zusammen. Scheitert der Versand, bleiben beide erhalten. Fehlt beim Wiederherstellen ein Ziel, muss der Mensch es ersetzen oder die Adressierung bewusst entfernen. Ein lokaler Plan oder Review bleibt beim Wechsel unberührt. Erst bestätigte Annahme leert den versendeten Entwurf.
- „Neue Session starten“ übernimmt den Auftrag in die vorhandene Teamvorschau. Name oder Rolle, Anbieter, Modell, Ordner, Zugriff und Kontext sind sichtbar. Voreinstellung ist Lesezugriff. Eine neue Session erhält einen Verweis „Gestartet aus“. Die Ausgangssession zeigt Auftrag, Status, Rückfragen und Ergebnis samt „Session öffnen“. Die Auswahl anderer Sessions verschiebt den Fokus erst auf ausdrücklichen Wunsch.

## Zustellung und Antwort

Ein Auftrag verbindet eine Quell-Session, den tatsächlichen Akteur (Mensch oder Agent), eine Auftrags-ID und je Ziel eine eigene Nachrichten-ID. Antworten verweisen auf die Nachricht und den tatsächlich gestarteten Turn. Namen dienen der Anzeige. Nur die stabile Minimap-ID adressiert eine Session. Das Ziel sieht beispielsweise „Luis aus Chief of Staff“ bei bekanntem menschlichen Namen, sonst „Mensch aus Chief of Staff“ oder „Agent aus Chief of Staff“. „Antworten“ adressiert die Quelle vor. Eine Rückmeldung zum bestehenden Auftrag startet keinen eigenen Auftrag.

| Zustand | Verhalten |
| --- | --- |
| Wartet | Ein laufender Turn, eine Freigabe oder lokale Folgeaufträge haben Vorrang. Beleg mit Grund und „Zurückziehen“. |
| Läuft | Das Ziel hat einen eigenen Turn bestätigt. Die Quelle kann den Fortschritt sehen. |
| Braucht dich | Die Rückfrage führt zur zuständigen Session. Nur eine berechtigte Person entscheidet dort. |
| Beantwortet | Die zugeordnete Antwort steht in beiden Verläufen. Gekürzte Auszüge verlinken das Original. |
| Fehlgeschlagen oder abgebrochen | Grund und betroffene Zustellung bleiben sichtbar. Wiederholen betrifft nur dieses Ziel. |
| Unklar | Nach einem Verbindungsabbruch zuerst anhand der Befehls-ID abgleichen. Kein automatischer zweiter Start. |

Der Hauptprozess ordnet wartende Nachrichten je Ziel nach Annahmezeit. Er prüft direkt vor jedem Start erneut Zugriff, Konto, Umgebung, aktuelle Steuerung, Freigabe und Reservierung. Keine Texteingabe ins Terminal, keine automatische Beantwortung einer Freigabe, kein zweiter Schreiber. Eine wartende Nachricht darf zurückgezogen werden. Das Stoppen der Koordination lässt separat laufende Arbeit bestehen. Einen gestarteten Auftrag nur gezielt über dessen Lauf-ID unterbrechen. Nach Neustart Belege mit dem Verlauf abgleichen und offene Zustellungen bis zur Bestätigung pausieren.

## Einmalige Freigabe pro Session

„Delegation erlauben“ zeigt die erlaubten bestehenden Sessions, die Möglichkeit neuer Starts, zulässige Anbieter und Arbeitsordner, Rückgabe von Ergebnissen, Restbudget und Ablauf. Die Auswahl gehört der steuernden Person. Standard ist aus. Nur ausdrücklich gewählte Ziele und die im Rahmen dieser Freigabe gestarteten Sessions sind erreichbar. Ein Agent sieht dafür Name, Status und eine gebundene Referenz. Die Freigabe erlaubt weder das Durchsuchen fremder Verläufe noch zusätzliche Datei-, Shell- oder Kontorechte.

**Vorgeschlagene Vorgaben** sind zehn autonome Aktionen, davon höchstens drei neue Sessions, höchstens zwei gleichzeitige delegierte Aufträge und acht Stunden ab Freigabe. Die Freigabe endet spätestens bei Widerruf, Session-Ende, Neustart, Konto- oder Ordnerwechsel. Sie bleibt über mehrere Turns und beim Wechsel der Ansicht gültig. Neue Sessions erben sie nicht. Menschen können jederzeit selbst adressieren. Bestehende Ordnerregeln gelten für beide Wege.

- Eine Zustellung an ein bestehendes Ziel oder ein Start samt erster Nachricht verbraucht eine Aktion. Eine automatische Fortsetzung in der Quelle verbraucht ebenfalls eine. Statusabfragen, die Anzeige einer Antwort und identische Wiederholungen sind kostenfrei. Die Zählung begrenzt Aktionen, keine Geldbeträge oder Tokens.
- Vor Annahme atomar reservieren, bei sicher ausgebliebenem Start freigeben, bei unklarem Ausgang bis zur Klärung halten. Überzählige parallele Aufträge warten. Der Composer zeigt Restwerte, wartende Aufträge und „Widerrufen“. Bei erschöpftem Limit bleiben Ergebnisse lesbar. Nur der Mensch kann neu freigeben.
- Eingehende Aufträge erlauben genau die zugehörige Antwort. Weitere Delegation braucht die eigene Freigabe des Empfängers. Zyklische Weitergabe innerhalb derselben Auftragskette ablehnen. Automatische Fortsetzungen nur einmal je abgeschlossenem Auftrag, ohne automatische Antwort auf eine bloße Rückmeldung. Nach Widerruf keine weiteren Starts oder automatischen Fortsetzungen, laufende Turns bleiben sichtbar.

## Council

Eine Runde besteht aus einer gemeinsamen Frage und mindestens zwei unterschiedlichen Zielen. Bestehende Sessions und neue Rollen können gemischt werden. Jede erhält nur Frage, eigene Rolle und ausgewählten Kontext. Die Beteiligten sehen die anderen Stimmen zunächst nicht. Die Vorschau nennt die Anzahl neuer Starts und den Bedarf an Aktionen. Bei einem autonomen Council mit drei Zielen und Zusammenfassung werden vier Aktionen vorab reserviert. Reicht das Budget nicht, startet niemand.

Die Karte im Ausgangschat zeigt etwa „2 von 3 Antworten · Migration läuft“. Jede Zeile öffnet die Quelle. Nach Abschluss aller Ziele einschließlich Fehlern oder über „Jetzt zusammenführen“ wird der Stand eingefroren. Bei gültiger Freigabe erhält der Koordinator genau einen Turn mit den zugeordneten Beiträgen. Sonst kann der Mensch die Beiträge vergleichen und die Auswertung selbst anstoßen. Die Auswertung nennt Übereinstimmung, abweichende Einschätzungen, fehlende Stimmen und Empfehlung mit Quellen.

Eine vorzeitige Auswertung heißt „Zwischenstand“ und nennt die Zahl der berücksichtigten Stimmen. Späte Antworten erscheinen sofort im Council. Erst „Empfehlung aktualisieren“ bezieht sie in eine neue Auswertung ein. Frühere Zwischenstände bleiben aufklappbar. Diese Aktualisierung stellt die Frage keinem Teilnehmer erneut. Eine weitere Befragungsrunde erfordert einen neuen Auftrag.

## Anschluss an Minimap

- Die [Referenzauswahl](../../../src/renderer/src/components/sessions/NativeReferencePicker.vue) und der [Composer](../../../src/renderer/src/components/sessions/NativeComposer.vue) teilen die Auswahl. Ziel und Text gehören gemeinsam in den Entwurf. Die bestehende Teamansicht bleibt für Details erreichbar.
- [Teamstart](../../../src/main/sessions/native-team.ts), [Session-Steuerung](../../../src/main/ipc/routes/native.ts) und [Befehlsprüfung](../../../src/main/sessions/native-commands.ts) weiterverwenden. Der Hauptprozess führt das lokale Zustelljournal bei den nativen Session-Daten. Beide Verläufe referenzieren denselben Beleg. Beim Löschen einer Session offene Zustellungen sperren, bereits geteilte Nachrichten der Gegenseite als solche erhalten.
- Native Anbieter benötigen strukturierte Werkzeuge für Zielauswahl, Senden, Start, Status und Council. Identität und Rechte aus dem gebundenen Lauf ableiten. Antworten sind fremde Inhalte. Weder Markdown noch Modelltext als Werkzeugaufruf interpretieren. Die [Claude-Anbindung](../../../src/main/adapters/claude-native/request.ts) schränkt Werkzeuge heute ein. Unterstützung pro Anbieter nachweisen, sonst den manuellen Weg anbieten. Keine Hooks oder Änderungen an der globalen Anbieter-Konfiguration.
- Die [Agent Inbox](../../agent-inbox/spec.md) adressiert Profile und dauerhafte Chats. Hier ist das Ziel ein konkretes Gespräch in einer nativen Session. Kein neues Profil, keine zweite Inbox und kein automatisches Spiegeln ins Projektverzeichnis.

## Umsetzungstickets

- [82 · Nachrichten zwischen Sessions eindeutig zuordnen](../issues/82-nachrichtenvertrag.md)
- [83 · Freie und beschäftigte Sessions direkt erreichen](../issues/83-direktzustellung.md)
- [84 · Im Composer per @ oder Menü adressieren](../issues/84-composer-empfaenger.md)
- [85 · Eine verknüpfte Session im Composer starten](../issues/85-composer-subsession.md)
- [86 · Autonome Arbeit je Session begrenzen](../issues/86-delegationsfreigabe.md)
- [87 · Native Agents Nachrichten senden und Sessions starten lassen](../issues/87-agenten-delegation.md)
- [88 · Antworten beim koordinierenden Agenten zusammenführen](../issues/88-ruecklauf.md)
- [89 · Ein Council mit bestehenden und neuen Sessions einberufen](../issues/89-council.md)
- [90 · Den Chief-of-Staff-Ablauf durchgängig prüfen](../issues/90-orchestrierung-pruefen.md)
