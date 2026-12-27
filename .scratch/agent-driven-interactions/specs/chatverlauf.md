# Nativer Chat und Composer

Stand 16. Dezember 2026 · [Recherche](../research/auswahlseiten/chat.md) · [Gespräch](../prototype/auswahlseiten/index.html#session) · [Code](../prototype/auswahlseiten/index.html#code) · [Daten](../prototype/auswahlseiten/index.html#arbeit)

## Produktentscheidung

Der Nutzer bleibt im nativen Gespräch, solange er das möchte. Seine Beiträge stehen rechts in Sprechblasen. Agentenantworten, Werkzeuge, Dokumente und bedienbare Elemente folgen links derselben Leseachse. Der Verlauf zeigt Auftrag, Ergebnis, Nachweis und nächsten Schritt. Zugeklappte Details verbergen weder einen Fehler noch eine ausstehende Freigabe. Eine Interaktion erscheint einmal an der passenden Stelle. Zentrale Übersicht und Großansicht zeigen denselben Zustand.

## Anknüpfung an main

- [NativeChat](../../../src/renderer/src/components/sessions/NativeChat.vue) trennt Verlauf, Suche und den unteren Bereich mit Laufstatus, Plan, NativeDecision, Composer und Queue. Die Leseachse hat im [Chat-CSS](../../../src/renderer/src/components/sessions/native-chat.css) höchstens 720 px. Der Composer bleibt unabhängig von der Länge der Antwort erreichbar.
- [NativeTranscript](../../../src/renderer/src/components/sessions/NativeTranscript.vue) gruppiert Aktivitäten, rendert abgeschlossene Antworten als Markdown und zeigt die letzte laufende Antwort als Text. Links und Bilder aus fremdem Markdown sind absichtlich inaktiv. [NativeMessage](../../../src/renderer/src/components/sessions/NativeMessage.vue) bietet bereits Nutzerblasen und Nachrichtenaktionen.
- [native-timeline](../../../src/renderer/src/sessions/native-timeline.ts) ordnet Werkzeugereignisse einem Lauf zu. Ein Erfolg korrigiert nur den passenden fehlgeschlagenen Befehl im selben Ordner. Diese Regel auch für neue Anzeigen erhalten.
- [NativeComposer](../../../src/renderer/src/components/sessions/NativeComposer.vue) besitzt Referenzauswahl, Texteingabe, Anhänge, Entwürfe, Optionen und Unterbrechung. Die neue Aktion ergänzt den bestehenden Einstieg. Bestehende Aktionen für Suche, Zitat, Wiederholung, Abzweigen, Kontext, Pläne, Review, Queue und Wiederherstellung bleiben erhalten.
- [NativeConversation](../../../src/main/sessions/native-conversation.ts) ist für den Lauf zuständig. Kein zweiter Schreiber und keine Berechtigungsänderung beim Wechsel der Ansicht. Die auf main geänderte Ordnerbelegung bleibt maßgeblich.

## Bedienung

1. **Eingang.** Eine Agentenantwort kann Text und mehrere strukturierte Inhalte enthalten. Die App rendert die aktuelle Aufgabe direkt im Gespräch. Beim Lesen älterer Beiträge oder während einer Eingabe springt sie nicht. Eine kompakte Aktion führt zum neuen Beitrag. Nach der Antwort bleibt eine aufklappbare Quittung.
2. **Lokale Interaktion.** Grilling, Quiz, Report, Vergleich und Konfiguration sind im Verlauf bedienbar. Die ganze Seite bewegt sich in einem gemeinsamen Verlauf. Nur lange Tabellen und Codeblöcke dürfen seitlich scrollen. Einklappen und einmaliges Öffnen in der Großansicht erhalten Eingaben, Markierungen, Frage, Version und Rücksprung.
3. **Composer.** Ein sichtbarer Bezug nennt die konkrete Frage, Aufgabe, Zeile oder Quelle. „Zur Nachricht“ und Escape stellen den vorherigen Entwurf wieder her. Eigene Antwort übernehmen ändert nur den lokalen Entwurf. Rückfrage senden erzeugt einen Gesprächsbeitrag. Das Plus-Menü bietet „Interaktiv darstellen“ mit Vorschau der tatsächlich übermittelten Daten. Im Beispiel wird die zum Gespräch gehörende Darstellung verwendet.
4. **Tastatur.** Enter im Nachrichtenfeld bedient ausschließlich dessen beschriftete Aktion, Umschalt+Enter erzeugt eine Zeile. Während Eingabekomposition und Referenzauswahl gelten die vorhandenen Regeln. Die Pfeiltasten in Auswahlfeldern senden nichts. Der Fokus kehrt nach dem Schließen zur auslösenden Stelle zurück.
5. **Status.** Nur die aktive, autorisierte Anfrage erlaubt Antworten oder Freigaben. Native Freigaben erscheinen im App-Bereich oberhalb des Composers. Agentenausgaben können keine solchen Steuerelemente erzeugen. Beobachtende, beendete oder getrennte Sessions behalten einen lesbaren Verlauf. Nicht mögliche Aktionen nennen ihren Grund.
6. **Terminal.** Der Agent gibt einen klickbaren Link mit Titel aus. Eingabe im Terminal bleibt unberührt. Ein sichtbarer Ersatz im Sessionkopf öffnet dieselbe ID. Nach der Antwort zeigt der Link den Abschluss. Bei mehreren Links gilt immer deren eigene ID. Der normale Shell-Terminal erhält dadurch keine Agentenrechte.

## Komponenten und Prüffälle

Die Spalte „Beispiel“ beschreibt die tatsächliche Abdeckung im Clickdummy. „Produkt“ markiert zusätzliche Anforderungen an die echte Integration. Eine Produktfunktion folgt den Fähigkeiten des laufenden Providers.

| Inhalt | Beispiel | Produkt und Rückfall |
| --- | --- | --- |
| Beiträge | Nutzerblase, Agententext, Rollen, Zitate, Anhänge | Sicheres Markdown, Listen, Aufgaben, Links, Überschriften, Tabellen, Code, Mathematik und Diagramme. Bei nicht unterstützter Darstellung den lesbaren Quelltext zeigen. |
| Auftragsstand | Plan, Fortschritt, gruppierte Dateizugriffe, Unterauftrag, Fehler | Laufzeit, Ziel, Werkzeug, Ein- und Ausgabe, Abbruch, ausstehende Reproduktion, Hintergrunddienste und Besitzer jeweils nur aus bekannten Ereignissen. |
| Code | TypeScript, Kopieren, Dateipfad, Zeile, Diff mit Plus und Minus, Zeilenkommentar | Spracherkennung, Zeilennummern, Umbruch, mehrere Dateien, Binärdatei-Hinweis, Umbenennung und markierte Fundstellen. Vollansicht an derselben Revision öffnen. |
| Terminal und Tests | Befehl, Ordner, Exitcode, erwartete und beobachtete Werte, Testwiederholung, ausstehender Build | stdout und stderr trennen, Steuerzeichen entschärfen, lange Ausgaben begrenzen, Abbruch, Timeout und unbekanntes Ergebnis unterscheiden. Keine blinde Ausführung einer Codezeile. |
| Git und Prüfung | Arbeitsbaum gegen HEAD, Zählung und kommentierter Diff | Scope, Branch, Commit, Konflikt, PR, Prüflauf und betroffene Dateien. Bei unbekannter Ausgangslage keine Attribution. Schreibende Aktionen über die vorhandenen Prüfwege. |
| Wissen | Zitat, Quellstelle, Codebeleg, Stand und offene Prüfung | Behauptung, Beleg, Versionsbezug, Abrufzeit, Quellenausfall und widersprüchliche Belege. Quellenstatus bleibt vom Testergebnis getrennt. |
| Daten | Tabelle mit Sortierung, Diagramm, Zahl, Einheiten, Quelle, CSV und Rückfrage zur Zeile | Filter und sichtbarer Umfang, fehlende Werte, zugängliche Tabellenalternative, keine Umdeutung von Meldungen zu Personen. Exportumfang prüfen. |
| Dateien und Medien | Datensatzvorschau, lokale Abbildung mit Beschreibung, Transkriptauszug mit Zeitmarke | Bilder mit Alternativtext, PDF-Seiten, Audio und Video mit Steuerung, Untertiteln, Zeitmarken und Transkript. Wenn nur ein Auszug vorliegt, dessen Art nennen. Keine externen Medien automatisch laden. |
| Entscheidungen | Geführte Schritte, Quiz, Bericht und native Kurzfrage | Alle drei Darstellungsstufen mit Versionsprüfung, isoliertem Gast und ohne doppelte Eingabe. Rechte und echte Freigaben ausschließlich im Host. |
| Zusammenarbeit | Kontext, Auftrag erneut in den Composer übernehmen, Übergabetext prüfen | Zitat mit Original-ID, echte Empfängerauswahl, verknüpfte Tickets, Artefakte, Freigabeumfang, Konflikt und nachvollziehbare Übernahme. |
| Robustheit | Suchen, Aufklappen, zum neuesten Beitrag, Pause und Stopp | Navigation per Tastatur, Anker pro Session, lange Historie, reduzierte Bewegung, erzwungene Farben, NVDA und VoiceOver. Neue abgeschlossene Beiträge gezielt melden, keine Ansagen pro Token. |

## Rendervertrag

Der Hauptprozess prüft fremde Daten mit Valibot. Der Renderer bekommt eine diskriminierte Folge von Inhaltsblöcken. Die gemeinsame Hülle umfasst stabile Block-ID, Session, Lauf, Beitrag, Reihenfolge, Autor, Herkunft, Version, Status und Textalternative. Nachrichteninhalt und autorisierte App-Aktion kommen über getrennte Verträge. Deltas aktualisieren die stabile Position. Doppelte Ereignisse sind idempotent. Veraltete Versionen überschreiben keine neueren Ergebnisse. Unbekannte Typen bleiben als sicherer Text mit Hinweis lesbar. Fehlende Daten werden nie durch Beispieldaten ersetzt.

Eine Aktion referenziert den gebundenen Block, die erwartete Revision und die konkrete Nutzerabsicht. Inaktive Zweige, private Quizantworten und frühere Composerentwürfe gehören nicht zum Rückfragekontext. Der Host prüft die Bindung im Moment der Aktion erneut. Längere Texte, Tabellen und Logs sind begrenzt und schrittweise abrufbar. Beim Wiederöffnen bleiben aktive Aufgaben, Leseposition und lokale Entwürfe getrennt von bereits verschickten Daten.

## Abgrenzung

Der Clickdummy zeigt kuratierte Beispielverläufe und simulierte Zustandswechsel. Er setzt keinen freien Markdown- oder HTML-Import, keine echten Modelle, Gerätefreigaben, Git-Operationen, Dateischreibvorgänge oder vollständigen Medienplayer voraus. Der CSV-Download und das Kopieren eines Codebeispiels sind echte, bewusst ausgelöste Browseraktionen. Die echte Umsetzung baut auf [Native Agenten-Sessions](../../native-agent-sessions/spec.md) und den dortigen Prüfwegen auf.

## Zuordnung der Umsetzung

Die Eigenschaften der Interaktion gehören zu [07](../issues/07-eingang.md) und [18](../issues/18-feedback.md). Die wiederverwendbaren Bestandteile des nativen Chats liegen im gleichnamigen Bereich.

- [46 · Verlauf und Inhaltsblöcke](../../native-agent-sessions/issues/46-verlaufsbloecke.md)
- [47 · Composer und Inline-Interaktion](../../native-agent-sessions/issues/47-inline-composer.md)
- [48 · Coding und Review](../../native-agent-sessions/issues/48-codeverlauf.md)
- [49 · Quellen und Daten](../../native-agent-sessions/issues/49-quellen-und-daten.md)
- [50 · Wiederaufnahme und Zugänglichkeit](../../native-agent-sessions/issues/50-verlauf-pruefen.md)
- [51 · Medien und Alternativen im Chat anzeigen](../../native-agent-sessions/issues/51-medien.md)
- [52 · Übergabe im Gespräch vorbereiten](../../native-agent-sessions/issues/52-uebergabe-chat.md)
- [53 · Leseposition und Eingaben im Stream erhalten](../../native-agent-sessions/issues/53-leseposition.md)
