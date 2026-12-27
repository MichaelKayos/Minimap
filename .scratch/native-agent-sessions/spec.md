---
title: "Native Agenten-Sessions"
description: "Eine Minimap-Oberfläche für Sessions mit bestehenden Abos bei Claude, Google und OpenAI, neben den Terminal-Sessions."
---

# Native Agenten-Sessions

Ergänzung vom 16. Dezember 2026 · [Chatverlauf und Composer](../agent-driven-interactions/specs/chatverlauf.md) mit [Produktrecherche](../agent-driven-interactions/research/auswahlseiten/chat.md), [Coding-Beispiel](../agent-driven-interactions/prototype/auswahlseiten/index.html#code) und [Wissensarbeit](../agent-driven-interactions/prototype/auswahlseiten/index.html#arbeit). Die Tickets 46–53 ergänzen die bestehenden Chatfunktionen.

Stand: 11. Dezember 2026 · Produkt- und Architekturentwurf · UI-Entscheidungen im Clickdummy erprobt

Die [UX-Recherche und der Interaktionsentwurf](ui-discovery.md) beschreiben den Start, das Session-Feld, Freigaben, Ergebnisprüfung und die geplante Produktprobe. Die [Recherche zur Code-Arbeit](code-work.md) definiert den Entwicklerablauf, die Anbieterfähigkeiten und die Prüfbedingungen.

[HTML-Clickdummy öffnen](prototype/agent-sessions/clickdummy.html) · [Rundgang und Direkteinstiege](prototype/agent-sessions/README.md) · [Impeccable-Review und Chat-Entwurf](prototype/agent-sessions/review.md)

[Implementierungsplan für native Agenten-Sessions](specs/agenten-sessions-plan.md) · [Tickets](issues/)

[Session-Kommunikation und Delegation im Composer](specs/session-kommunikation.md) · Direktnachrichten, neue Sessions und Councils · Tickets 82 bis 90

## M15 · Dauerhaft bearbeitbare Arbeitsstände

[Ticketzuschnitt und Implementierungswellen](specs/m15-plan.md) · Tickets 46–77 · Die Tickets 37–39 bündeln die fachliche Abnahme.

**Stand 17. Dezember 2026.** Für M15 gelten [D01–D54](specs/m15-entscheidungen.md). Der [M15-Clickdummy](prototype/m15/README.md) zeigt zehn Wege mit Beispieldaten. Produktumsetzung und technische Abnahme stehen aus.

Ein Arbeitsstand hält die Arbeit an einem Vorhaben über Sessions, Agenten und Anbieter hinweg fest. Er gehört zum Projekt und bleibt nach dem Schließen des Quellchats und einem Neustart von Minimap bearbeitbar. Wer später mit einem anderen Agenten weiterarbeitet, kann denselben Stand auswählen, ergänzen und erneut verwenden.

Ein Projekt kann mehrere benannte Arbeitsstände enthalten. In einer Session kann der Nutzer einen vorhandenen Arbeitsstand auswählen oder einen neuen anlegen. Jeder Arbeitsstand lässt sich optional mit Features, Tickets und Git-Branches verknüpfen. Auch ohne Verknüpfung bleibt er vollständig nutzbar. Änderungen an einem Arbeitsstand lassen die anderen unverändert.

Für die Übergabe aus [Ticket 27](issues/27-kontinuitaet.md) wählt der Nutzer die relevanten Teile aus und prüft den Entwurf. Nur die bestätigte Auswahl geht an den Zielagenten. Konten und Freigaben bleiben getrennt. [Ticket 39](issues/39-arbeitsstand.md) beschreibt die Abnahme.

### Projekt und Arbeitskopie

Eindeutig zusammengehörige Git-Worktrees teilen einen Projektbestand. Ein unabhängiger Klon oder Fork bleibt getrennt, auch bei gleicher Remote-Adresse. Ein Ordner ohne Repository kann einen eigenen Bestand haben. Die [Git-Voraussetzung](../../docs/adr/0024-git-voraussetzung.md) für neue Entwicklungsarbeit bleibt bestehen. Branchwechsel und das Entfernen eines Worktrees löschen keinen Arbeitsstand. Bei einem Umzug mit unklarer Identität bietet Minimap eine manuelle Wiederverknüpfung an.

Ereignisse und Dateiverweise behalten ihre Herkunftsarbeitskopie, den relativen Pfad und, soweit bekannt, die Dateiversion oder Git-Revision. Minimap kennzeichnet veraltete Verweise. Bei mehreren möglichen Fassungen wählt der Nutzer bewusst, welche er öffnet oder übergibt. Ein gemeinsamer Projektbestand gewährt keinen zusätzlichen Dateizugriff.

### Arbeitsstände in der Oberfläche

Arbeitsstände übernimmt die bisherige Worktree-Ansicht. Es gibt keinen eigenen Ribbon-Eintrag „Worktrees“ mehr. Hauptordner und Worktrees bleiben unabhängig von vorhandenen Arbeitsständen erreichbar. Der Entwurf für [Weg 02](prototype/m15/clickdummy.html#2) lässt Nutzer von einer Arbeitskopie zu ihren Vorhaben und aus einem Arbeitsstand zu dessen Arbeitskopien wechseln.

Die Auswahl einer Zeile zeigt zunächst die Vorschau. Die aktuelle Arbeitskopie wird als solche bezeichnet. Nur eine ausdrückliche Aktion wechselt den Arbeitsordner. Die Zuordnung ist unabhängig vom Start einer Session und ändert weder Besitzer noch Rechte. Aufräumen eines Worktrees löscht keinen Arbeitsstand. Umgekehrt bleibt bei Abschluss, Archivierung oder Löschung eines Arbeitsstands der Worktree bestehen. Bestehende Schutzregeln und Direkteinstiege beschreibt [ADR 0032](../../docs/adr/0032-arbeitsstaende-und-worktrees.md).

Der Ribbon-Eintrag „Arbeitsstände“ (englisch „Work Contexts“) öffnet die Projektübersicht. In der bestehenden linken Seitenleiste können Nutzer die Liste durchsuchen und filtern. Jeder Eintrag zeigt seine Verknüpfungen und den Zeitpunkt der letzten Änderung.

Im Hauptbereich bearbeiten Nutzer den gewählten Arbeitsstand, sehen frühere Versionen ein und lösen Konflikte. Im Chat können sie den aktiven Arbeitsstand auswählen oder wechseln und einzelne Inhalte in den Entwurf übernehmen. Die Auswahl allein sendet keine Inhalte an einen Agenten.

Bei Bedarf zeigt die bestehende rechte Seitenleiste eine Kurzansicht des aktiven Arbeitsstands. Sie teilt sich den Platz mit Git, Sessions, Terminals und Studio. Es entsteht keine zusätzliche Seitenleiste.

### Reviews aus dem Arbeitsstand

Der mit der Session „Reviews durchführen“ abgestimmte [Integrationsentwurf](specs/m15-reviews.md) ergänzt einen Reiter „Reviews“ neben „Sessions“. Er führt zur vorhandenen Ticketprüfung und zurück. Die Prüfliste im Feature Backlog bleibt der ordnerweite Einstieg. Ein Abschluss betrifft nur das geprüfte Ticket. Die gemeinsame Gestaltung ist mit D49 angenommen. Eine separate Einzelentscheidung entfernt das Ticket aus einer laufenden oder pausierten Auswahl. Nur innerhalb der ausdrücklich laufenden Serie führt das Urteil automatisch weiter.

### Struktur und Vorlagen

Die Standardstruktur eines Arbeitsstands umfasst elf Abschnitte.

1. Ziel und Beschreibung
2. Anforderungen
3. Entscheidungen und Begründungen
4. Architektur
5. Erledigte Aufgaben
6. Offene Aufgaben
7. Blocker und Risiken
8. Verworfene Ansätze
9. Relevante Dateien und Verknüpfungen
10. Tests und Prüfergebnisse
11. Nächste Schritte

Beim Anlegen stehen Vorlagen für Feature-Entwicklung, Bugfix, Architekturentscheidung, Recherche, Release-Vorbereitung und ein freies Vorhaben zur Wahl. Nutzer können die Struktur jedes Arbeitsstands anpassen, indem sie Abschnitte ergänzen, umbenennen, ausblenden oder neu anordnen. Beim Wiedereinblenden sind die bisherigen Inhalte wieder sichtbar.

### Aufgaben und Fortschritt

Umbenennen, Sortieren und Ausblenden lassen die fachliche Abschnittsart und ihre Regeln bestehen. Vorlagen setzen Anfangswerte. Spätere Vorlagenänderungen überschreiben keine bestehenden Stände. Eigene Abschnitte beginnen privat und ohne Automatik. Nutzer können Bedeutung, Teilnahme am Grundkontext und Freigaben festlegen. Jede Verwendung bleibt an die jeweiligen Rechte gebunden.

Prioritäten sind optionale Eigenschaften offener Aufgaben. Der Kurzfortschritt entsteht lokal aus bestätigten Informationen wie erledigten Aufgaben, Testergebnissen und Blockern. Eine Aufgabenzahl sagt nichts über den Anteil des erledigten Aufwands aus. Für verknüpfte Tickets bleibt das Workflow-Board maßgeblich. Eine erledigte Aufgabe verschiebt oder schließt kein Ticket. Ein fehlgeschlagener Test ist ein Befund. Seine Bewertung als Blocker ist zunächst ein Vorschlag.

### Lebenszyklus eines Arbeitsstands

| Zustand | Verhalten |
| --- | --- |
| Aktiv | Die Arbeit läuft. Minimap aktualisiert den Arbeitsstand bei relevanten Ereignissen gemäß den festgelegten Schreibrechten. |
| Pausiert | Die Arbeit ist zurückgestellt. Der Nutzer kann sie jederzeit fortsetzen. |
| Abgeschlossen | Das Ergebnis bleibt dokumentiert. Nutzer können Inhalte für spätere Vorhaben als Kontext auswählen, ohne den Arbeitsstand wieder zu aktivieren. |
| Archiviert | Der Arbeitsstand ist in der regulären Übersicht ausgeblendet. Er bleibt im Archiv durchsuchbar und lässt sich wiederherstellen. |

Wenn ein verknüpftes Feature abgeschlossen oder ein zugehöriger Pull Request gemergt wurde, schlägt Minimap den Abschluss vor und nennt den Anlass. Erst „Abschließen“ ändert den Zustand. Bei „Weiterarbeiten“ oder „Später“ bleibt er unverändert.

### Pause, Wiederaufnahme und laufende Sessions

Nur ein fachlich aktiver Arbeitsstand kommt als Schreibziel für Agenten infrage. Die Auswahl im Chat ändert den Lebenszyklus nicht. Beim Pausieren bleiben laufende Sessions, Tests und Entwürfe erhalten. Der Nutzer darf manuell weiterbearbeiten. Automatische Änderungen und Agentenschreibzugriffe ruhen. Bereits verfügbare, eindeutig zugeordnete Ergebnisse werden zur Prüfung vorgemerkt. Beim Fortsetzen entscheidet der Nutzer über ihre Übernahme. Die Pause startet keine zusätzliche Überwachung.

Abgeschlossene Stände werden erst nach ausdrücklicher Wiederaufnahme wieder bearbeitbar. Archivierte Stände müssen zuerst wiederhergestellt werden. Alle vier Zustände bleiben gemäß den Rechten als Wissensquelle nutzbar. Ein Abschlussvorschlag zeigt weitere bekannte offene Verknüpfungen. Ein Merge beendet kein Vorhaben automatisch. Nach „Später“ fragt Minimap erst bei erneutem relevantem Anlass.

### Zuordnung beim Sessionstart

Der rechte Bereich merkt sich Inhalt und Entwürfe je Projekt. Bei der Rückkehr stellt Minimap die passende Ansicht wieder her. In einem inzwischen schmalen Fenster bleibt sie eingeklappt. Der Schalter zeigt einen Entwurf an und der Fokus bleibt beim Ausgangseintrag. Direkt am Eingabefeld steht der Sessionordner. Weicht er von der aktuellen Arbeitskopie ab, zeigt Minimap beide an.

Der Reiter „Sessions“ unterscheidet „Kontext angehängt“, „Verwendet · V4“, „Hier gestartet · Ohne Kontext“, „Wissensquelle · V2“, „Früherer Arbeitsstand · V4 verwendet“ und „Zugriff widerrufen“. Die Versionsnummern sind Beispiele. Für einen verwendeten Inhalt zählt seine tatsächlich übermittelte Fassung.

Bei nativem Standard öffnet „+ Neue Session“ am Arbeitsstand direkt einen neuen Chat im vorhandenen rechten Seitenbereich. Die Detailseite bleibt geöffnet. Der Eingabefokus und die Einladung „Teile deine Gedanken“ gehören zur Oberfläche. Sie erzeugen weder Chatnachricht noch Modellaufruf. Der erlaubte Grundkontext ist als Anhang mit Name und Version sichtbar, prüfbar und entfernbar. „Mit Kontext senden“ bestätigt die Auswahl und sendet sie mit der ersten Nachricht. Ändern sich Inhalt, Konto oder Freigabe, muss die Auswahl erneut geprüft werden. Der Terminal-Standard und die erweiterten Startoptionen bleiben erreichbar.

Der Detailreiter „Sessions“ listet die zum Arbeitsstand gehörenden Chats und Entwürfe. Der Nutzer kann einen Chat rechts öffnen oder in die Hauptansicht wechseln. Öffnen erzeugt keine neue Session, erteilt keine Rechte und verändert weder Schreibziel noch Arbeitskopie einer laufenden Session. Entwürfe anderer Chats und des bisherigen rechten Bereichs bleiben erhalten.

Im Dialog „Neue Session“ schlägt Minimap einen Arbeitsstand aus dem aktuellen Projekt vor und nennt den Grund. Die erste passende Stufe hat Vorrang.

1. Direkt verknüpftes Ticket
2. Verknüpftes Feature
3. Passender Git-Branch oder Worktree
4. Zuletzt verwendeter Arbeitsstand im Projekt

Bei mehreren gleichrangigen Treffern zeigt Minimap die Gründe und überlässt die Auswahl dem Nutzer. Der Nutzer kann den Vorschlag ansehen und bestätigen, einen anderen Arbeitsstand wählen, einen neuen anlegen oder ohne Arbeitsstand starten. Erst die ausdrückliche Bestätigung ordnet den Vorschlag der Session zu. Der Schnellstart bleibt ohne zusätzlichen Pflichtdialog möglich und aktiviert keinen unbestätigten Vorschlag.

Beim Wiederöffnen einer Session bleibt ihre bestehende Zuordnung erhalten. Ein Agentenwechsel erfordert weiterhin die ausdrückliche Bestätigung der Kontextübergabe.

### Arbeitsstand im Agentenkontext

Eine Session kann höchstens einen aktiven Arbeitsstand haben. Nur diesen darf der Agent im Rahmen der festgelegten Schreibrechte aktualisieren. Weitere Arbeitsstände kann der Nutzer ausdrücklich als schreibgeschützte Wissensquellen hinzufügen, auch aus anderen Projekten. Im Chat sind Rolle und Herkunftsprojekt jedes Arbeitsstands erkennbar.

Der Agent kann bei Bedarf freigegebene Inhalte aus den zusätzlichen Quellen nachladen. Dabei gelten die Freigaben der jeweiligen Quelle. Die Auswahl gibt dem Agenten keine Schreibrechte an der Quelle und keinen zusätzlichen Zugriff auf Dateien ihres Herkunftsprojekts.

Vor der Aktivierung sieht der Nutzer, welche Inhalte der Agent automatisch erhält. Die Bestätigung bindet die ausgewählten Inhalte und Fassungen an die Zielsession, den Agenten und das Konto. Erst beim nächsten ausdrücklich gesendeten Auftrag übermittelt Minimap den bestätigten Grundkontext automatisch. Die Aktivierung allein löst keinen Modellaufruf aus. Bei geänderten Inhalten oder Empfängern ist eine aktualisierte Vorschau erneut zu bestätigen. Bei Abbruch entfällt die Übermittlung. Ein dauerhaftes Leserecht aktiviert keinen Arbeitsstand in einer neuen Session. Er umfasst Ziel, aktuelle Prioritäten, verbindliche Entscheidungen, offene Aufgaben und einen kurzen Fortschrittsstand.

Detaillierte Anforderungen, frühere Entscheidungen, verworfene Ansätze, Testergebnisse und Dateiverweise lassen sich bei Bedarf gezielt nachladen. Für Gesprächsauszüge gilt die ausdrückliche Auswahl des Nutzers.

Das [Kontext-Popover](issues/37-kontext.md) unterscheidet den Grundkontext von nachgeladenen Inhalten und weist den zusätzlichen Tokenverbrauch aus, soweit er sich bestimmen lässt. Bei der [Verdichtung](issues/38-verdichten.md) bleibt der gespeicherte Arbeitsstand erhalten. Für einen neuen Chat gilt weiterhin die bestätigte Übergabe.

### Zusammenfassungen und Herkunft

Vor der Verarbeitung filtert Minimap die Quellen für den Empfänger und den Zweck. Eine lokale Übersicht braucht kein Modell. Für erzeugte Texte bleiben Quellen, Abschnitte, Fassungen, Ersteller, Zeitpunkt und Zweck auf Dokumentebene nachvollziehbar. Änderungen können eine Zusammenfassung veralten lassen. Bei Rechteentzug wird der betroffene Text vor jeder weiteren Verwendung gesperrt oder aus zulässigen Quellen neu erstellt. Bei unbekannter Herkunft erfolgt keine automatische Weitergabe.

Der Nutzer darf eine redigierte Fassung nach eigener Prüfung als eigenständigen Inhalt ausdrücklich freigeben. Diese Entscheidung betrifft nur den geprüften Text. Sie gibt keine Originalquelle frei. Bereits übermittelte Inhalte können im bisherigen Chat weiter vorliegen.

### Kontextanzeige und Verdichtung

Das Popover unterscheidet „Gemeldet“, „Geschätzt“, „Zuletzt bekannt“ und „Unbekannt“. Modell, Zeitpunkt und Herkunft bleiben erkennbar. Anweisungen, Skills, Dateien, Gespräch, Grundkontext und nachgeladene Inhalte sind nach Möglichkeit getrennt ausgewiesen. Eine Schätzung einzelner Quellen erklärt nicht zwingend die gesamte Belegung. Übertragener Umfang, aktuelle Kontextbelegung und Abrechnung sind verschiedene Größen. Entfernen betrifft nur ungesendete Entwurfsinhalte.

Bei einem Modellwechsel verfällt die bisherige aktuelle Messung. Nach Wiederanbindung gilt der frühere Wert bis zur nächsten Messung als zuletzt bekannt. Freie Kapazität und Prozentwerte setzen vergleichbare aktuelle Werte für Belegung und Grenze desselben Modellkontexts voraus. Die konfigurierbaren Hinweise beginnen standardmäßig bei 70 % dezent, bieten bei 85 % Verdichtung oder Übergabe an und warnen bei 95 % deutlich. Eine Schätzung blockiert keinen Auftrag. Minimap verdichtet nie ungefragt.

[Verdichten](issues/38-verdichten.md) innerhalb einer Session setzt eine nachgewiesene Anbieterfähigkeit voraus. Laufende Arbeit, offene Entscheidungen und Beobachterzugriff sperren die Aktion. Abbruch oder ungewisser Ausgang lösen keine automatische Wiederholung aus. Zeitpunkt, Herkunft und verfügbare Vorher- und Nachherwerte bleiben nach einem Neustart nachvollziehbar. Eine fehlende Folgemessung bedeutet unbekannte Belegung. Der lokale Verlauf bleibt lesbar.

Eine vom Anbieter selbst ausgelöste Verdichtung kann Minimap beobachten. Jede Verdichtung veranlasst eine Prüfung des bisherigen Arbeitsstands gemäß seinen Regeln. Eine Zusammenfassung ersetzt diesen Stand nie. „In einem neuen Chat fortsetzen“ bietet unabhängig von nativer Verdichtung einen bearbeitbaren, ausdrücklich zu bestätigenden Entwurf. Nachgeladene Details werden nur bei erneuter Auswahl übernommen.

### Anbieterunabhängiger Zugriff auf Arbeitsstände

Minimap verwaltet die Arbeitsstände über eine gemeinsame Schnittstelle. Welche Zugriffswege eine Session nutzen kann, hängt von den Fähigkeiten des Anbieters und den Freigaben des Nutzers ab.

- Native Agenten nutzen strukturierte Werkzeuge über die vorhandene Anbieterintegration, sofern diese das unterstützt.
- Für unterstützte Terminal-Agenten kann der Nutzer den lokalen Zugriff über das Model Context Protocol (MCP) ausdrücklich aktivieren. Ohne diese Entscheidung bleibt die externe Agentenkonfiguration unverändert.
- Für Agenten ohne passenden Werkzeugzugriff kann der Nutzer ausgewählte Inhalte als Markdown oder im Prompt übergeben.

Die Schnittstelle kann freigegebene Arbeitsstände auflisten, einen Arbeitsstand oder einzelne Abschnitte lesen, Änderungen vorschlagen, Fortschritt aktualisieren und die Historie abrufen. Die Werkzeugnamen sind noch offen.

Minimap prüft über alle Zugriffswege dieselben Rechte und Versionsregeln. Das gilt auch für Listen und historische Fassungen. Änderungen durch Werkzeuge und die Übernahme externer Markdown-Änderungen unterliegen derselben Konfliktprüfung. Eine Übergabe als Text erteilt dem Empfänger keine Schreibrechte in Minimap.

Für MCP muss die Identität überprüfbar und die Freigabe widerrufbar sein. Ein weiteres Terminal erbt keine Rechte. Fehlt der Nachweis, bleibt die kontrollierte Textübergabe. Minimap schützt seine Zugangswege. Eigenständige Dateizugriffe lokaler Prozesse und bereits versendete Kopien liegen außerhalb dieser Garantie.

### Versionswahl für Wissensquellen

Der Nutzer wählt für jede Wissensquelle getrennt, wie die Session mit neuen Versionen umgeht. Beim Verknüpfen ist für aktive Arbeitsstände „Dynamisch“ voreingestellt, für pausierte, abgeschlossene und archivierte „Fest“. Ein späterer Zustandswechsel ändert keine getroffene Versionswahl.

- **Dynamisch:** Neue Versionen stehen im Rahmen der bestehenden Freigaben automatisch zum Nachladen bereit. Minimap macht relevante Änderungen kenntlich.
- **Fest:** Die ausgewählte Version oder der benannte Meilenstein bleibt maßgeblich, bis der Nutzer die Auswahl ändert.

Die Session hält bei jeder Übernahme fest, welche Version der Quelle sie tatsächlich verwendet hat. Wird eine neuere Version verfügbar, bleibt die bisherige Verwendung nachvollziehbar.

### Speicherung und Freigabe

Minimap speichert Arbeitsstände standardmäßig privat und lokal je Projekt. Nutzer können sie auch offline anlegen, bearbeiten und wieder öffnen. Die lokale Nutzung bleibt kostenlos und setzt kein Team-Abonnement voraus.

Der Nutzer kann einzelne Arbeitsstände als Markdown im Repository freigeben. Die Verknüpfung mit einem Feature, Ticket oder Branch allein löst keine Freigabe aus. Die Dateien bleiben außerhalb von Minimap lesbar und bearbeitbar. Als Ablage ist beispielsweise `.minimap/contexts/` vorgesehen.

Minimap gleicht freigegebene Inhalte in beiden Richtungen ab. Vor dem Schreiben ins Repository zeigt Minimap die Änderungen als Diff. Erst nach Bestätigung schreibt Minimap die Markdown-Datei. Private Inhalte, interne Metadaten, Zugangsdaten und Agentenfreigaben bleiben ausgeschlossen. Gesprächsauszüge gelangen nur nach ausdrücklicher Auswahl in die Freigabe. Commit und Push bleiben eigenständige Nutzeraktionen.

Ändert jemand die Markdown-Datei außerhalb von Minimap, zeigt die App die Unterschiede und bietet die Übernahme an. Erst nach Bestätigung fließen die Änderungen in den lokalen Arbeitsstand ein. Bei widersprüchlichen Änderungen kann der Nutzer beide Fassungen vergleichen und den Konflikt vor dem Abgleich auflösen. Offene Entwürfe bleiben erhalten.

Für eine spätere Ausbaustufe von Minimap Multiplayer ist die optionale Synchronisation ausgewählter Arbeitsstände im Team vorgesehen. M15 umfasst die lokale Speicherung und die Markdown-Freigabe.

Der private Bestand liegt außerhalb des Repositorys. Der Export weist auf die mögliche Lesbarkeit für andere Prozesse und Personen hin. Bedeutungsfreie, stabile Abschnitts- und Eintragskennungen in Markdown-Kommentaren ermöglichen den Vergleich zwischen letzter bestätigter gemeinsamer Fassung, lokaler freigegebener Fassung und aktueller Datei. Bei fehlender eindeutiger Zuordnung entscheidet der Nutzer. Aus der Datei stammen ausschließlich Inhalte. Sie setzt keine Rechte oder Sessionbindungen und löst keine Werkzeuge aus.

Vor jeder Wirkung prüft Minimap Zielarbeitskopie, Datei, Inhalt und Rechte erneut. Änderungen entwerten die Vorschau. Nach einem Entzug bleibt privater Text auch auf der alten Seite des Vergleichs verborgen. Die Entfernung aus der Datei wird separat zur Bestätigung angeboten. Der Git-Verlauf bleibt unverändert.

### Freigaben pro Abschnitt

Vorlagen geben für jeden Abschnitt passende Rechte vor. Nutzer können sie jederzeit getrennt für Agentenzugriff, Markdown-Export und später für die Teamfreigabe über Multiplayer anpassen. Eine Exportfreigabe bestimmt, was in die Vorschau aufgenommen werden darf. Das Schreiben ins Repository erfordert weiterhin eine Bestätigung.

Für den Agentenzugriff gelten vier Stufen.

| Stufe | Wirkung |
| --- | --- |
| Privat | Kein Agentenzugriff. Auch Export und Teamfreigabe sind ausgeschlossen. |
| Nur lesen | Lesen ohne Änderungsvorschläge oder direkte Änderungen. |
| Vorschlagen | Lesen und Vorschläge hinterlegen. Erst die Annahme ändert den verbindlichen Inhalt. |
| Bearbeiten | Lesen, vorschlagen und im Rahmen der zusätzlichen Bestätigungsregeln direkt ändern. |

Nutzer dürfen auch für Anforderungen und Architektur bewusst „Bearbeiten“ wählen. Das allein hebt keine Bestätigungspflicht auf. Als Wissensquelle bleibt ein Arbeitsstand für die jeweilige Session schreibgeschützt.

„Ausgeblendet“ betrifft nur die Darstellung. „Privat“ sperrt den Abschnitt für Agenten, Markdown-Export und Teamfreigabe. So können persönliche Notizen vollständig privat bleiben, während interne Überlegungen für Agenten lesbar und vom Export ausgeschlossen sind.

Minimap prüft die aktuellen Rechte auch bei Historie, Suche, Versionsvergleich, Vorschauen, Zusammenfassungen und beim Zusammenstellen des Grundkontexts, beim Nachladen, vor Änderungen durch Agenten und vor dem Export. Das gilt auch für fest verknüpfte Versionen und Meilensteine.

### Geltungsdauer der Agentenfreigaben

Standardmäßig gilt die Freigabe für die aktuelle Session. Beim Wiederöffnen bleibt sie erhalten, wenn Minimap dieselbe Session, denselben Agenten und dasselbe Konto eindeutig erkennt. Bei unklarer Zuordnung oder einem Agenten- oder Kontowechsel verlangt Minimap vor dem nächsten Zugriff eine neue Bestätigung.

Für ausgewählte Agenten kann der Nutzer ausdrücklich ein dauerhaftes Leserecht am jeweiligen Arbeitsstand erteilen. Es gilt über Sessions hinweg für den gewählten Agenten und das bestätigte Konto. Ein Wechsel innerhalb einer Session erfordert weiterhin eine Bestätigung. Die Freigaben pro Abschnitt gelten bei jedem Zugriff. Dauerhaftes Lesen gewährt keine Schreibrechte.

Der Nutzer kann alle Freigaben jederzeit einsehen und einzeln widerrufen. Der Widerruf gilt auch für weitere Zugriffe aus bereits geöffneten Sessions. Bereits übermittelte Inhalte lassen sich dadurch nicht zurückholen.

### Schreibrechte und Änderungshistorie

Der Nutzer legt für jeden Arbeitsstand getrennt fest, welche Inhalte Agenten selbstständig aktualisieren dürfen und welche Änderungen seine Bestätigung erfordern. Für neue Arbeitsstände gelten die folgenden Voreinstellungen für freigegebene Agenten. Die Vorlage allein erteilt keine Sessionfreigabe.

| Inhalte | Verhalten bei Änderungen durch Agenten |
| --- | --- |
| Fortschritt, betroffene Dateien, Testergebnisse und erledigte Aufgaben | Bearbeiten mit automatischer Übernahme unter Beachtung der Herkunft und der Konfliktprüfung. |
| Ziele, Anforderungen, Entscheidungen, Architektur, offene Aufgaben einschließlich Prioritäten, Blocker und Risiken, verworfene Ansätze und nächste Schritte | Vorschlagen mit ausdrücklicher Bestätigung. Ablehnen lässt den Inhalt unverändert. |

### Versionen und Meilensteine

Minimap versioniert jeden Arbeitsstand automatisch, auch in Projekten ohne Git-Repository. Die Historie gruppiert zusammengehörige Änderungen und zeigt für jede Änderung Zeitpunkt, Urheber und, sofern vorhanden, die Quellsession. Nutzer können zwei Versionen vergleichen und wichtige Versionen als Meilensteine benennen und dauerhaft aufbewahren.

Nutzer können einzelne Abschnitte oder einen vollständigen Arbeitsstand aus einer früheren Version wiederherstellen. Bei einer teilweisen Wiederherstellung behalten alle übrigen Abschnitte ihren aktuellen Inhalt. Jede Wiederherstellung erzeugt eine neue Version. Die bisherige Historie einschließlich aller Meilensteine bleibt erhalten.

### Aufbewahrung und endgültiges Löschen

Es gibt in M15 keine automatische Löschung aufgrund des Alters. Minimap macht den Platzbedarf nachvollziehbar und gruppiert zusammengehörige Änderungen. Wiederherstellung erzeugt eine neue Inhaltsfassung unter heutigen Rechten. Alte Freigaben kehren nicht zurück.

Vor dem endgültigen Löschen zeigt Minimap Umfang und Folgen einschließlich Versionen, Meilensteinen, Vorschlägen, Konflikten und Verknüpfungen. Archivieren bleibt eine reversible Alternative. Erst nach Bestätigung entfallen lokale Inhalte samt Historie, Rechten, Suchindexeinträgen und Vorschauen. Abhängige automatisch erzeugte Texte werden entfernt oder sicher neu erstellt. Verweise zeigen „Quelle gelöscht“ ohne den früheren Namen. Verspätete Schreibvorgänge können den Stand nicht wieder anlegen.

Chatverläufe, Tickets, externe Dateien, Git-Historie und externe Sicherungen bleiben erhalten. Eine Dateientfernung braucht eine separate Bestätigung. Für eigene Sicherungen ist das Wiederherstellungsverfahren vor Freigabe nachzuweisen. Es darf gelöschte Stände oder widerrufene Rechte nicht unbemerkt reaktivieren. Eine vollständige physische Vernichtung aller Kopien wird nicht zugesichert.

### Arbeitsstand erstellen und ergänzen

Nutzer können auch nachträglich aus einer bestehenden Session einen Arbeitsstand erstellen. Dazu wählen sie die relevanten Gesprächsauszüge aus und können den daraus entstandenen Entwurf vor dem Speichern bearbeiten. Der Quellverlauf bleibt erhalten.

Minimap erfasst technische Fakten automatisch aus den verfügbaren Quellen. Dazu gehören Git-Commits, geänderte Dateien, Testergebnisse, CI-Status, Ticketstatus und Sessionverknüpfungen. Minimap hält Zeitpunkt und Herkunft fest. Für diese Erfassung ist kein Modellaufruf nötig.

Der aktive Agent ergänzt fachliche Inhalte wie Entscheidungen mit Begründungen, Erkenntnisse, verworfene Ansätze, Blocker, nächste Schritte und Zusammenfassungen des Fortschritts. Die Schreibrechte des Arbeitsstands gelten auch für diese Beiträge. M15 benötigt dafür keinen separaten Hintergrundagenten.

### Aktualisierung bei Ereignissen und Meilensteinen

Minimap prüft den aktiven Arbeitsstand, wenn eine Aufgabe abgeschlossen ist, ein Testlauf erfolgreich war oder fehlgeschlagen ist, sich relevante Dateien geändert haben, ein Blocker erkannt wurde oder ein Commit oder Merge erfolgt ist. Auch eine Kontextverdichtung und ein Sessionwechsel sind Anlässe, den bisherigen Arbeitsstand auf neue Informationen zu prüfen. Der Nutzer kann die Prüfung jederzeit mit „Arbeitsstand aktualisieren“ anstoßen.

Für jede Änderung gelten die Schreibrechte des jeweiligen Arbeitsstands. So kann ein fehlgeschlagener Test automatisch im Prüfverlauf erscheinen, während eine daraus abgeleitete Architekturentscheidung als Vorschlag offen bleibt. Eine gewöhnliche Agentenantwort allein löst keinen zusätzlichen Modellaufruf aus.

### Gleichzeitige Änderungen

Minimap führt unabhängige Änderungen am selben Arbeitsstand automatisch zusammen. Die Schreibrechte gelten dabei weiterhin. Ergänzt ein Agent ein Testergebnis und markiert ein anderer eine Aufgabe als erledigt, bleiben beide Änderungen erhalten. Schlagen zwei Agenten unterschiedliche neue Architekturentscheidungen vor, bleiben beide Vorschläge einzeln zur Bestätigung verfügbar.

Ändern mehrere Beteiligte denselben Eintrag widersprüchlich, zeigt Minimap die Fassungen mit ihrer Herkunft zum Vergleich. Der Nutzer kann eine Fassung auswählen oder die Inhalte selbst zusammenführen. Bis zur Entscheidung bleiben beide Fassungen erhalten. Unabhängige Änderungen können währenddessen weiter einfließen.

Wiederholte identische Vorgänge wirken einmal. Löschen gegen Bearbeiten erfordert eine Entscheidung. Ändert sich die Ausgangslage während der Auswahl, prüft Minimap die Fassungen erneut. Eine eingehende Änderung überschreibt keinen offenen Nutzerentwurf. Beim Speichern gelten für zwischenzeitliche Änderungen dieselben Regeln zur Zusammenführung und Konfliktauflösung.

## Ziel und erste Ausbaustufe

Wer einen Ordner in Minimap öffnet, kann darin einen Agenten mit Dokumenten oder Code beauftragen, seine Arbeit verfolgen und Fragen oder Freigaben direkt beantworten. Die neue **Agenten-Session** zeigt einen Gesprächsverlauf mit Nachrichten, Aktionen und überprüfbaren Ergebnissen in Minimap. Sie nutzt das bestehende Abo des Nutzers beim Anbieter. **Terminal-Sessions** bleiben ein gleichwertiger Einstieg für Menschen, die direkt im Terminal arbeiten wollen. Beide erscheinen gemeinsam im Raster und im Work-Reiter.

Beispiel: Eine Nutzerin öffnet den Ordner einer Veranstaltung, verbindet ihr Google-Konto und bittet den Agenten, die Rückmeldungen zusammenzufassen. In der Session sieht sie die gelesenen Dateien und die Antwort. Möchte der Agent eine Datei ändern, zeigt Minimap die beabsichtigte Änderung und die verfügbaren Entscheidungen. Die Session steht auf *braucht dich*, auch wenn die Nutzerin inzwischen eine andere Session geöffnet hat. Ein Kollege kann im selben Ordner parallel mit seiner Terminal-Session weiterarbeiten.

Eine Entwicklerin startet eine native Session im Worktree ihres Tickets, übergibt eine Datei oder Zeilenreferenz und prüft den Plan. Sie genehmigt die begrenzten Änderungen und den Testbefehl. Die App zeigt den fehlgeschlagenen Test mit seiner Ausgabe, die Korrektur und das anschließende Prüfergebnis. Die Entwicklerin prüft den tatsächlich beobachteten Diff, kann zu einer Zeile nachfragen und arbeitet bei Bedarf im Terminal oder Editor desselben Worktrees weiter.

Die erste Ausbaustufe umfasst die bevorzugte Session-Art, Anbieter-Einrichtung, gestreamte Antworten, geordnete Werkzeugaktivität, strukturierte Rückfragen und Freigaben, Unterbrechen, Beenden, lesbaren Verlauf und verifiziertes Fortsetzen. Der erste interne Lauf kann das Leseprofil prüfen. Ein Anbieter gilt in Minimap als **für Code-Arbeit freigegeben**, wenn sich mit seinem Abo im gewählten Arbeitsordner oder vorhandenen Worktree ein Auftrag planen, ausdrücklich ausführen, begrenzt ändern und testen lässt. Der Nutzer muss Änderungen mit erkennbarer Basis, Testausgabe und Exit-Code prüfen und einen Datei- oder Zeilenbezug in die nächste Nachricht übernehmen können. Grenzen und tatsächliche Fähigkeiten des Kontos, der Laufzeit und der Plattform entscheiden über die angebotenen Aktionen. Gemeinsame Vorlagenstarts, automatische Git-Integration, Cloud-Ausführung und Autopilot folgen als eigenständige Ausbaustufen.

**Abo** bedeutet hier Nutzung des Kontingents eines berechtigten Anbieterkontos. Minimap verwaltet Verbindungen und zeigt deren Zustand. Der Anbieter verwaltet Plan, Verbrauch und Abrechnung. Minimap bietet für diese Funktion weder eigene Kontingente noch eine automatische Ausweichroute mit API-Abrechnung an. Ein erschöpftes Kontingent führt zu einem sichtbaren Ende des Versuchs mit verständlichem Hinweis. Ein Anbieter mit unklarem Abrechnungsweg bleibt in der Abo-Oberfläche deaktiviert.

## Forschungsbefund zu den Anbietern

| Anbieter | Empfohlener Zugang | Abo-Nutzung und Freigabe |
| --- | --- | --- |
| OpenAI / Codex | Offizieller Codex App Server als lokaler Prozess über JSON-RPC und stdio. Für den verteilten Open-Source-Client den dokumentierten Weg **Sign in with ChatGPT** mit Plan-Nutzung prüfen und verwenden. | OpenAI dokumentiert diesen Weg für Open-Source- und lokal gehostete Apps und nennt berechtigte Plus- und Pro-Konten. Planberechtigung und Modellzugriff an der echten Verbindung prüfen. Die Vorschau und ihre Einschränkungen gehören zur Kompatibilitätsmatrix. Für ein kostenpflichtiges oder remote gehostetes Angebot gibt es einen eigenen Anfrageweg. [OpenAI Quickstart](https://developers.openai.com/siwc/quickstart), [OpenAI Übersicht](https://developers.openai.com/siwc/token-sharing-open-source), [App-Server-Anbindung](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server), [Einschränkungen der Vorschau](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) |
| Google / Gemini | Unveränderte Google-Antigravity-CLI mit `agy acp`. ACP über stdio, OAuth durch den offiziellen Client mit eigenem Nutzerkonto. | Google erlaubt eine Drittanbieter-Oberfläche vor der unveränderten Laufzeit ausdrücklich. Google AI Pro und Ultra geben persönliche Antigravity-Kontingente. Der Betrieb mit Gemini CLI oder Gemini Code Assist über ein persönliches Abo endete am 18. Juni 2026. [Google FAQ](https://antigravity.google/docs/faq/), [ACP-Anbindung](https://antigravity.google/docs/cli/acp/), [Abkündigung](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals) |
| Anthropic / Claude | Unverändertes **Claude Code** mit Anbieterauthentifizierung als Kandidat. Eine von Anthropic dokumentierte strukturierte Schnittstelle zum Originalprogramm auf Eignung prüfen. | Anthropic erlaubt unter den beschriebenen Commercial Terms das Angebot des unveränderten Programms mit seinen integrierten Anmeldewegen und der direkten Abrechnung je Nutzer. Dieselbe Seite verweist Drittanbieter-Apps mit dem Agent SDK auf API- oder Cloud-Authentifizierung und beschränkt die Verwendung von Claude.ai-Anmeldedaten. Der konkrete native Wrapper mit Abo muss vor Veröffentlichung geklärt werden. [Claude Code Legal and Compliance](https://code.claude.com/docs/en/legal-and-compliance), [Claude Plan und SDK](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) |

### OpenAI

Der App Server ist für eine eigene Oberfläche ausgelegt. Er liefert Threads, gestreamte Nachrichten und Werkzeugaktionen, Anfragen für Freigaben, Unterbrechen und Fortsetzen. Die Plan-Integration hat einen eigenen OAuth-Ablauf mit einer Clientregistrierung pro Nutzer und einem stabilen Host-Bezug. Die Bedingungen in § 3.1 sehen kostenlosen Zugang zur Abo-Nutzung, eine vom Nutzer kontrollierte Laufzeit und ausdrückliche Einwilligung für Hintergrundnutzung vor. Minimap hält Zugangsdaten ausschließlich lokal unter Nutzerkontrolle im geschützten Speicher auf der Hauptprozess-Seite. Den dokumentierten Tokenwechsel und anschließendes Wiederöffnen des Threads in einem Spike prüfen. Der App Server dokumentiert auch eine von Codex selbst verwaltete ChatGPT-Anmeldung. Welcher Zugang sich für Minimap eignet, hängt neben der technischen Eignung von der dokumentierten Berechtigung für das Vertriebsmodell ab. Die Teilnahmebedingungen des SIWC-Programms und die Planverfügbarkeit in der regulären Codex-App sind eigenständig. [App-Server-Protokoll](https://learn.chatgpt.com/docs/app-server), [Registrierung und Anmeldung](https://developers.openai.com/siwc/token-sharing-open-source/sign-in), [Integration und Tokenwechsel](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server), [SIWC-Bedingungen § 3](https://openai.com/policies/sign-in-with-chatgpt-terms/), [ChatGPT-Pläne für Codex](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)

### Google

Antigravity ACP liefert gestreamte Textantworten, Tool-Updates, Diffs und Berechtigungsanfragen. Google nennt Laden, Fortsetzen und Schließen gespeicherter Sessions. `session/load` und `session/resume` unterscheiden sich bei der Wiedergabe der Historie. Minimap hält daher seinen eigenen Anzeigeverlauf. Der offizielle Client führt Anmeldung und Verwaltung der Zugangsdaten aus. § 6 der Antigravity-Bedingungen erlaubt die ACP-Anbindung an die unveränderte Laufzeit. Die konkrete Konfiguration muss Abo-Nutzung erkennbar machen, insbesondere auf einem Rechner mit vorhandenen API-Konfigurationen. Der getrennte Ultra-Pilot vom 9. Dezember 2026 bis zum 9. Januar 2027 beschränkt direkte Gemini-Inferenz auf teilnehmende Apps. Die Abo-Integration in dieser Spezifikation stützt sich auf Antigravity ACP. [Antigravity ACP](https://antigravity.google/docs/ide/extensions/acp/), [Antigravity Anmeldung](https://antigravity.google/docs/install/?tab=cli), [Antigravity-Bedingungen § 6](https://antigravity.google/terms/), [Google Ultra-Pilot](https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/)

### Anthropic

Der erste Versuch verwendet das Originalprogramm und dessen eigene Anmeldung. Die technische Frage ist, ob der dokumentierte Stream-JSON-Modus mit dieser Integration echte Freigaben, Rückfragen, Abbruch und Wiederaufnahme zuverlässig liefert. Die Community-ACP-Brücke auf Basis des Agent SDK ist ein technischer Vergleich. Anthropics SDK-Dokumentation verlangt eine vorherige Genehmigung für Drittanbieter-Apps mit Abo-Anmeldung oder Abo-Kontingenten. Die Abo-Abrechnung von `claude -p` oder SDK-Aufrufen in der Anthropic-Hilfeseite belegt den Abrechnungsfall. Die Bedingungen für Minimap als Drittanbieter ergeben sich aus den Integrationsregeln. Vor einer öffentlichen Freigabe müssen der konkrete Einbau, die Verfügbarkeit sämtlicher Original-Anmeldeverfahren und der Abo-Nachweis geklärt sein. Claude wird für die native Abo-Funktion aktiviert, sobald diese Punkte für Minimap bestätigt sind. [Legal and Compliance](https://code.claude.com/docs/en/legal-and-compliance), [Programmatische Claude CLI](https://code.claude.com/docs/en/headless), [Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview), [Claude Help Center](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan)

## Einordnung in Minimap

Minimap verwendet Vue 3 und Pinia im Renderer, einen typisierten IPC-Vertrag mit Valibot und Ports im Hauptprozess. Die bestehende Session ist technisch und im Glossar an Claude Code gebunden. Der gemeinsame Begriff und die UI brauchen eine kleine Erweiterung, während Quellen und Bedienaktionen ihren jeweiligen Lebenszyklus behalten. Der bereits installierte Claude Agent SDK wird im Adapter für lokale Session-Daten verwendet. Dieser Einsatz liefert keine Grundlage für neue Abo-Aufrufe. [Architektur](../../docs/architecture.md), [Glossar](../../GLOSSARY.md), [Session-Typen](../../src/shared/session.ts), [Claude-Datenadapter](../../src/main/adapters/claude-data/index.ts)

| Fläche | Vorschlag |
| --- | --- |
| Neue Session | Name und erste Nachricht stehen oben. **Session-Art** ist eine Auswahlliste unter **Optionen** und übernimmt die bevorzugte Session-Art. Bei **Agenten-Session** stehen Anbieter und Anmeldestatus beieinander. Die Anmeldung erhält den Entwurf. Der Arbeitsordner steht unter den Optionen, bei Code-Arbeit mit Hauptordner oder vorhandenem Worktree als Ausführungsort. **Neues Terminal** startet eine eigenständige Shell. |
| Raster und Work-Reiter | Gemeinsames Zeilenmodell mit Statuswort, Ort, Titel, letzter Aktivität und Session-Art. Die Kachel führt zur Gesprächs- oder Terminal-Ansicht. Der Work-Reiter übernimmt die Navigation. Die Session-Kopfzeile beginnt unmittelbar unter dem Fensterrahmen. |
| Gespräch | Nachrichten, zusammengefasste Werkzeuge, sichtbare Dateipfade und Freigabekarten. Code-Aufträge ergänzen Plan, Befehlsausgabe, Diff, Datei- und Zeilenbezüge und überprüfbare Testergebnisse. Bei *braucht dich* führt die Kachel zur offenen Entscheidung. Dateiöffnen verwendet die vorhandenen Ordner- und Pfadprüfungen. Interne Fehlermeldungen erscheinen als lokalisierte Aktion, Details bei Bedarf. |
| Workflow-Board | Aus Lesesicht nutzen verknüpfte Sessions dieselbe Statusprojektion. Bestehende UUID-Verweise in Markdown bleiben lesbar. Ein manuelles Verknüpfen ist der erste Folgeschritt, sofern Identität und Statuspfad bestätigt sind. Vorlagenstarts und automatische Spaltenwechsel folgen mit dem Workflow-Startvertrag. |
| Ort, Herkunft und Freigaben | Session-Art, Anbieter und Ort bleiben eigene Merkmale. Eine native Session arbeitet in der App, auch wenn gerade ein anderes Feld offen ist. „Übernehmen“, „Anhängen“ und Terminaleingabe bleiben an die bestehenden Aktionen gebunden. |

Die Einrichtung soll im Normalfall aus Installieren, Browser-Anmeldung und Rückkehr zur App bestehen. Bei fehlerhafter Einrichtung zeigt Minimap den nächsten konkreten Schritt und kann danach die Verbindung erneut prüfen. In einer Freigabekarte stehen Aktion, betroffener Ordner oder Datei und ihre Folge. Die Bedienelemente für Antworten und Freigaben sind per Tastatur erreichbar. Bei Ablehnung bleibt der Ausgang sichtbar. Die Produktprobe gilt als bestanden, wenn eine Person ohne CLI-Erfahrung eine Verbindung herstellen, über einen Ordner eine Frage stellen, eine blockierte Session wiederfinden und ihre Arbeit im Verlauf nachvollziehen kann.

### Bevorzugte Session-Art

Unter **Einstellungen** kann jeder Nutzer zwischen **Terminal-Session** und **Agenten-Session** wählen. Die persönliche Einstellung gilt für alle Ordner und Fenster der lokalen Installation und bleibt nach einem Neustart erhalten. Als Vorgabe für bisherige und neue Profile ist die Terminal-Session vorgesehen. Bei einem fehlenden oder ungültigen gespeicherten Wert greift dieselbe Vorgabe.

- Der allgemeine Einstieg **Neue Session** verwendet die Einstellung als Vorauswahl. Ein ausdrücklich gewählter Einstieg oder ein Wechsel im Dialog gilt für den einzelnen Start. Die dauerhafte Einstellung ändert sich durch eine Auswahl unter **Einstellungen**.
- Ist die bevorzugte Art noch nicht einsatzbereit, zeigt der Dialog die passende Einrichtung und bietet die andere Art zur ausdrücklichen Wahl an. Für eine Agenten-Session ohne verbundene Laufzeit führt der Weg zur Anbieterauswahl und Anmeldung.
- Öffnen und Fortsetzen richten sich nach der gespeicherten Art der bestehenden Session. Eigene Starts wie **Neues Terminal** und bereits festgelegte Workflow-Starts folgen ihrem jeweiligen Vertrag.
- Technisch verwendet die Einstellung den vorhandenen typisierten Einstellungsvertrag, etwa mit `preferredSessionKind` und den Werten `terminal` und `native`. Der bestehende Einstellungen-Dienst speichert sie im lokalen Profil und verteilt Änderungen an alle Fenster. [Einstellungsmodell](../../src/shared/settings.ts), [Einstellungsvertrag](../../src/shared/contract/settings.ts)

### Entscheidungen für die native Gesprächsansicht

1. **Verlauf und Eingabe.** Nutzerbeiträge, Antworten, aufklappbare Werkzeugaktivität, Rückfragen, Freigaben und Ergebnisse stehen in einem sichtbaren Verlauf. Der Composer bleibt am unteren Rand. Ein Klick zeigt die Schreibmarke. Bei Tastaturfokus bleibt eine sichtbare Fokusmarkierung verfügbar. **Kopieren** und **Antworten** erscheinen unter einer Nachricht bei Maus- oder Tastaturfokus. Die App wahrt die Leseposition, wenn der Nutzer weiter oben liest. **Zur neuesten Nachricht** führt zurück. Bei laufendem oder wartendem Auftrag lässt sich ein Entwurf schreiben. Senden setzt eine verfügbare Session voraus.
2. **Modell und Aufwand.** Ein gemeinsamer Zugriff im Composer zeigt die Auswahl für den nächsten Auftrag. Die Laufzeit liefert Modelle, unterstützte Aufwandsstufen und den jeweiligen Standard. Eine noch gültige Stufe bleibt beim Modellwechsel erhalten. Andernfalls setzt die App sie auf den Anbieterstandard zurück und erklärt den Wechsel. Der Hauptprozess bestätigt und hält die wirksame Konfiguration beim Start fest. Änderungen während *läuft* oder *braucht dich* gelten für den nächsten neu gestarteten Auftrag. Die laufende Aktion und ihre Freigabe behalten ihre Einstellungen.
3. **Kontext und Berechtigungen.** **Kontext** im Sessionkopf zeigt Arbeitsordner, Branch, Anbieter, Phase, aktive bzw. letzte Konfiguration und Auswahl für den nächsten Auftrag. Dateibezüge, Zeilen, Zitate und Skills des Entwurfs stehen in einem eigenen Abschnitt. Der Dialog aktualisiert sich bei Laufabschluss und erhält den Fokus. **Nur lesen** und **Mit Freigabe** sind Profile, die unabhängig von Planung, Modell und Aufwand gelten. Während eines aktiven Auftrags kann man das Profil einsehen. Änderungen sind möglich, sobald die Session frei ist. Einmalige Freigaben bleiben an Lauf, Anfrage, Aktion und Ziel gebunden. Folgefreigaben übernehmen den Fokus auf der Karte, damit eine zweite Eingabe bewusst erfolgen muss.
4. **Dateien und Skills.** `@` öffnet oberhalb des Composers eine Liste der Workspace-Dateien und filtert nach Name oder Pfad. `/` am Beginn des Entwurfs öffnet an derselben Stelle eine filterbare Skill-Liste. Pfeiltasten und Enter oder ein Klick wählen einen Eintrag. Escape schließt die Liste und erhält den Entwurf. Die Auswahl ersetzt die Eingabe für den Bezug, während übriger Text erhalten bleibt. **+**, **Skills** und der Reiter **Dateien** bleiben weitere Einstiege. Drag-and-drop aus dem Dateibaum oder System-Dateimanager fügt Bezüge hinzu. Externe Anhänge sind gekennzeichnet. Die App prüft Pfade, Rechte und Größen und übergibt beim Senden nur unterstützte Referenzen oder ausdrücklich angehängte Inhalte. Die Auswahl erweitert den Arbeitsordner und die Laufzeitrechte nicht. Verfügbare Skills, ihre Identität und Aktivierung kommen aus der verbundenen Laufzeit und gelten für den ausgewählten Auftrag.
5. **Quelltext und Diff.** Quelltext und Diff erhalten Einrückung und Zeilennummern. Schmale Vorschauen scrollen horizontal. Zeilenaktionen sind bei Maus- oder Tastaturfokus erreichbar. Die Vorschau behält ihre Position bei Lauf-Updates für dieselbe Session, Datei und Ansicht. Ein vorgeschlagener Diff ist als solcher erkennbar. Quelltext und beobachteter Diff zeigen den angewandten Stand. Aus dem angewandten Quelltext oder dem beobachteten Diff lässt sich eine konkrete Zeile in den Composer übernehmen. Review-Markierungen und Zeilenbezüge gelten für die geprüfte Dateifassung. Dateien können neben dem Chat geöffnet werden. Bei engem Fenster führt Schließen der Vorschau zurück zum Chat.
6. **Umgebung und Hintergrundaufgaben.** Die Begleitfläche einer Agenten-Session bekommt den Reiter **Umgebung** neben Vorschau, Änderungen und Team. Er zeigt den Ort (Lokal), Ordner mit übergeordnetem Pfad, Branch und Repository der Session, darunter die übrigen Worktrees des Repositorys, je eine Zeile mit ihrem Branch, dann **Anweisungen** (Datei oder **Hinzufügen**) und **Gedächtnis**. Ohne Git entfallen Branch, Repository und Worktrees. Der Abschnitt **Hintergrundaufgaben** listet Subagents und Befehle der Session, laufende zuerst mit Laufzeit und ■ zum Stoppen, beendete mit Statuswort. Beide Listen zeigen höchstens vier Einträge, den Rest hinter „n weitere anzeigen“. Ohne Aufgaben entfällt der Abschnitt. Der Abschnitt **Dateien** listet, was die Session angelegt, geändert oder gelöscht hat: Name, Ordner, Statuswort aus den Änderungen und +/−-Zeilen (in schmaler Fläche ohne Zeilen); ein Klick öffnet die Datei, **Änderungen prüfen** wechselt zum Reiter Änderungen. Keine Zeile für Remote Control. Clickdummy: [Umgebung](prototype/umgebung/README.md), Tickets 57 und 58.
7. **Umgebung bauen.** Der Ort zeigt immer „Lokal“, solange Agenten-Sessions nur lokal laufen. Die Dateien kommen aus derselben Abfrage wie der Umfang „Session“ der Änderungsprüfung, damit beide übereinstimmen. **Anweisungen** zeigt `AGENTS.md` oder `CLAUDE.md` im Ordner der Session; **Hinzufügen** öffnet eine neue `AGENTS.md` im Editor und schreibt erst beim Speichern. **Gedächtnis** steht nur bei Anbietern mit Gedächtnisordner des Projekts (Claude Code), Minimap schreibt dort nichts. Umgebung und Dateien baut 57; die Hintergrundaufgaben folgen in 58, sobald 59 geklärt hat, was Claude Code und Codex über Subagents und Hintergrundbefehle melden und wie sie sich stoppen lassen.

Der Clickdummy zeigt diese Entscheidungen mit einer geführten Demo und frei wählbaren Beispielszenen. Modellkatalog, Skills, Testläufe, Dateiänderungen und Anmeldungen sind simuliert. Beim Drop aus dem System-Dateimanager zeigt der Prototyp nur Dateinamen. [Clickdummy](prototype/agent-sessions/clickdummy.html) · [Chat-Muster und Produktprobe](chat-patterns.md)

Die endgültigen Glossarbegriffe werden nach der Produktentscheidung eingetragen. Vorgeschlagen sind **Session** als gemeinsamer Begriff, **Terminal-Session** für den heutigen Weg über Claude Code und **Agenten-Session** für den neuen Gesprächsweg. In englischer UI gelten weiterhin *needs you*, *ready*, *running* und *ended*. Anbieter- oder Framework-Begriffe gehören in Verbindungseinstellungen und Diagnose. Die eigenständige Shell fällt weiterhin unter den Glossarbegriff **Shell**.

Für den Implementierungsplan liegen vier konkrete Übergänge im bestehenden Code:

- Die revisionierte Session-Übersicht und der Startseitenüberblick erhalten zwei unabhängig verfügbare Datenquellen. Ein langsames oder fehlendes Claude Code darf die native Liste nicht blockieren. Status-Hinweise für *braucht dich* nutzen die vorhandene Fenster-Aufmerksamkeit, die bereits nach Session-ID zusammenfasst. Der Startdialog prüft die ausgewählte Laufzeit. [Session-Übersicht](../../src/main/sessions/sessions.ts), [Fenster-Aufmerksamkeit](../../src/main/windows/attention.ts), [Startprüfung](../../src/renderer/src/stores/startup.ts)
- Das Öffnen einer Session verzweigt zentral nach Session-Art. Dieselbe Auswahl gilt im Raster, Session-Baum, Board, Archiv, Umschalter und beim Ziehen in ein Feld. Die Gesprächsansicht bekommt einen eigenen Feldinhalt mit gespeichertem Layout und eigener Wiederherstellung. Terminalbefehle liegen hinter ihrer typisierten Verzweigung. [Session-Öffnen](../../src/renderer/src/stores/terminals.ts), [Feld](../../src/renderer/src/components/frame/LayoutPane.vue), [Gespeichertes Layout](../../src/shared/contract/stored-layout.ts), [Session-IPC](../../src/main/ipc/routes/sessions.ts)
- `location: app` hat heute auch die Bedeutung einer angehängten Hintergrund-Session. Neue Entscheidungen über Leseansicht, Beenden, Live-Status und Aktionsmenüs verzweigen daher nach Art und Fähigkeiten. Entdeckt der Claude-Datenadapter einen Verlauf, der bereits einer nativen Session desselben Anbieters gehört, blendet die Terminal-Liste genau diesen bestätigten Anbieter-Thread aus. Fremde programmatische Sessions bleiben auffindbar. [Session-Typen](../../src/shared/session.ts), [Workflow-Status](../../src/shared/workflow/board.ts), [Bisherige SDK-Recherche](../sessions/research/agent-sdk-integration.md)
- Für den Entwicklerablauf muss die belegte Arbeitskopie schon während des Starts geschützt werden. Aufräumen und Start oder Fortsetzen müssen dieselbe Belegungsprüfung verwenden. Geteilte Markdown-Verweise auf eine lokale Session anderer Nutzer bleiben unaufgelöst, bis auf dem Rechner eine passende Session existiert. [Worktree-Aufräumen](../../src/main/git/worktree-cleanup.ts), [Workflow-Modell](../../src/shared/workflow/model.ts)

## Technischer Entwurf

```mermaid
flowchart LR
  Vue["Vue · Gespräch und Session-Rahmen"] <-->|"typisierte IPC"| Main["Hauptprozess · Sessions und Läufe"]
  Vue --> AI["TanStack AI · Vue-Chat und Stream"]
  Main --> Store["Lokaler Verlauf und Session-Metadaten"]
  Main --> Port["Gemeinsamer Anbieter-Port"]
  Port --> Codex["Codex App Server"]
  Port --> Google["Antigravity ACP"]
  Port --> Claude["Claude Code · Freigabe offen"]
  Legacy["Terminal-Sessions"] --> List["Gemeinsame Session-Übersicht"]
  Main --> List
  List --> Vue
```

### Rollen von Minimap, TanStack AI und Anbieter

- **Minimap** besitzt Session- und Lauf-IDs, Verbindungszustand, Benutzerabsicht, Ausführungsgrenzen, Statusprojektion, lokalen Anzeigeverlauf und Wiederanbindung eines Fensters. Ein Lauf entspricht einem Benutzerauftrag vom Start bis zu einem bestätigten Ergebnis. Eine Session kann viele Läufe enthalten.
- **TanStack AI** liefert die Vue-Chat-Integration und die Verarbeitung der gestreamten Nachrichtenteile. Empfohlen ist `@tanstack/ai-vue` mit eigener IPC-Connection und Übersetzung der Minimap-Ereignisse zu TanStack-`StreamChunk`/AG-UI. Die Vue-Komponenten verwenden Minimap-Stile. Die Session-Übersicht liest die Zustände des Hauptprozesses. [Vue API](https://tanstack.com/ai/latest/docs/api/ai-vue), [Custom Transports](https://tanstack.com/ai/latest/docs/transports/custom), [Stream Events](https://tanstack.com/ai/latest/docs/chat/stream-events)
- **Anbieter-Laufzeit** führt den Agenten aus, verwaltet ihren Gesprächskontext und liefert Ergebnisse, Fragen und Freigabeanforderungen. Minimap beantwortet eine Freigabe über genau diesen Lauf. Die UI-Übersetzung startet keinen zweiten Modellaufruf und führt aus dem Stream empfangene Werkzeuge nicht selbst aus.

TanStack AI 1.0 bietet eine stabile Basis für den Client. Die getrennte Harness-Schicht ist experimentell. Ihr Codex-Adapter arbeitet ohne interaktive Freigabe-Oberfläche. Die dokumentierten Claude-Code- und ACP-Freigabepfade arbeiten mit einem weiteren Lauf. Der direkte Anbieter-Port erhält die Freigabe im selben laufenden Auftrag. ACP dient dabei als Laufzeitprotokoll für Google, AG-UI als Ereignisformat für die Darstellung. Die generischen Modelladapter über `chat()` kommen für einen späteren Zugang mit eigenen Modell- und Werkzeugschleifen infrage, wenn dessen Modellzugang eigenständig geklärt ist. [TanStack AI 1.0](https://tanstack.com/blog/tanstack-ai-1-0), [Harnesses](https://tanstack.com/ai/latest/docs/sandbox/harnesses), [Codex-Adapter](https://tanstack.com/ai/latest/docs/adapters/codex), [Claude-Code-Adapter](https://tanstack.com/ai/latest/docs/adapters/claude-code), [ACP-Adapter](https://tanstack.com/ai/latest/docs/adapters/acp-compatible)

Im IPC-Spike zuerst `stream()` mit `hydrate` und `joinRun` prüfen. Ein eigener Connection-Adapter bleibt die Alternative, falls der Kontext für Wiederanbindung oder Abbruch dort klarer abgebildet wird. Die UI muss das Laden eines gespeicherten Gesprächs, das Anhängen an einen noch laufenden Auftrag und das Fortsetzen einer Anbieter-Session nach Prozessende auseinanderhalten. Ein generischer TanStack-Interrupt beendet den aktuellen UI-Lauf und beantwortet die Frage in einem Kindlauf. Die native Freigabekarte beantwortet deshalb die offene Anbieteranfrage direkt. Für die Visualisierung des aktiven Laufs bleiben Tool- und Statusereignisse von Minimap außerhalb des AG-UI-Nachrichtenmodells verfügbar. Der Spike prüft insbesondere, ob TanStack bei regulär geschlossenem Stream einen erfolgreichen Abschluss ergänzt und wie Minimap einen Verbindungsverlust davon unterscheidet. Das Lauf-Ergebnis stammt in jedem Fall vom Hauptprozess. [TanStack Persistence Handlers](https://tanstack.com/ai/latest/docs/transports/server-functions#persistence-handlers), [Custom Transports](https://tanstack.com/ai/latest/docs/transports/custom), [TanStack Interrupts](https://tanstack.com/ai/latest/docs/interrupts/overview), [Electron Context Isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation)

### Vertrag und Fähigkeiten

Ein portabler Anbieter-Port in `src/main/ports/` nimmt nur validierte Daten entgegen. Ein Adapter übersetzt das offizielle Anbieterprotokoll. Die Session-Funktion im Hauptprozess nimmt Anbieter-Ports beim Zusammenbau entgegen. Der Renderer spricht über den vorhandenen typisierten Vertrag und erhält gemeinsam definierte, validierte Ereignisse. Eine neue Anbieterintegration muss den Vertrag und seine Testfälle erfüllen, ohne Vue-Komponenten für einen bestimmten Anbieter zu benötigen.

| Vertrag | Inhalt |
| --- | --- |
| Verbindung | Laufzeit prüfen, Anmeldung anstoßen, Verbindung prüfen, Kontowechsel oder Trennen soweit offiziell unterstützt. Zustände: Einrichtung fehlt, Anmeldung nötig, bereit, vorübergehend nicht verfügbar, inkompatibel. Abo-Nutzung ist eine explizite Eigenschaft der Verbindung. |
| Session und Lauf | Einen Thread im geprüften Arbeitsordner öffnen oder anhand einer undurchsichtigen Referenz fortsetzen, Auftrag starten, laufenden Auftrag unterbrechen, Sitzung schließen. Fehler mit geschlossenen Gründen liefern, etwa Anmeldung, Kontingent, fehlender Ordner, inkompatible Laufzeit oder Verbindungsverlust. |
| Rückfragen und Freigaben | Typisierte Anfrage mit stabiler ID, Bezug zu Lauf und Aktion, erlaubten Antwortoptionen, verständlichem Gegenstand und gegebenenfalls Frist. Die Antwort gilt für genau diese Anfrage. Unbekannte oder nicht darstellbare Anfragen erhalten eine sichere Ablehnung oder führen zum Abbruch. |
| Ereignisse | Lauf gestartet, Textteil, Werkzeugänderung, Frage oder Freigabe angefordert und aufgelöst, Lauf erfolgreich oder fehlgeschlagen oder unterbrochen, Verbindung verloren. Jedes Ereignis trägt Session-ID, Lauf-ID wo zutreffend und eine monoton steigende Sequenz je Session. |
| Fähigkeiten | Aushandeln nach Version, Plattform, Konto und Session-Optionen. Dazu gehören die Anbieterangebote für Modell, Aufwand, Berechtigungsprofile, Skills sowie Dateireferenzen und Anhänge. Textstream, Abbruch sowie Verlauf und Fortsetzen bilden die allgemeine Basis. Die Code-Freigabe benötigt zusätzlich effektiv begrenzten Datei- und Befehlszugriff, getrennte Freigaben, eine überprüfbare Quellansicht, Befehlsausgabe und bestätigte Exit-Codes. Jeder Diff benennt seine Basis, Provenienz und Abdeckung. |

Anbieter-ID und Konto bleiben für eine Session fest. Anbieter-Threads sind keine Minimap-IDs. Für die gemeinsame Übersicht erhalten Agenten-Sessions eine von Minimap erzeugte UUID im vorhandenen Session-ID-Format und die Art `native`. Bestehende Einträge ohne Art werden als Terminal-Sessions gelesen. Native Referenzen werden intern mit Anbieter und Konto gebunden. Ein Anbieterwechsel beginnt eine neue Session. Eine neue Session mit manuell übernommenem Kontext ist ein eigener, sichtbarer Vorgang.

### Status und Wiederaufnahme

| Status in der App | Status im Code | Autoritativer Auslöser |
| --- | --- | --- |
| **Läuft** | `running` | Auftrag wurde angenommen, startet, streamt oder wird unterbrochen. Der Status bleibt bis zur Bestätigung des Abbruchs oder zum bestätigten Verbindungsverlust bestehen. |
| **Braucht dich** | `needs-you` | Mindestens eine offene, beantwortbare Freigabe oder Rückfrage blockiert den aktiven Lauf. Sind mehrere offen, bleibt der Status bis zur Lösung der letzten Anfrage bestehen. |
| **Frei** | `free` | Eine fortsetzbare Session hat keinen aktiven Lauf. Nach Abschluss oder sauberem Abbruch bleibt die Eingabe verfügbar. Ein wiederholbarer Fehler darf hier stehen, wenn kein Auftrag mehr läuft und der Adapter die Session als brauchbar bestätigt. |
| **Beendet** | `ended` | Die Session wurde geschlossen oder die Laufzeit ist endgültig verloren. Der Verlauf bleibt lesbar, der letzte Lauf erhält bei einem Abbruch oder Absturz den entsprechenden Ausgang. „Fortsetzen“ ist eine ausdrückliche Aktion und erscheint bei brauchbarer Anbieter-Referenz und passendem Konto. |

Ein vorübergehend abgehängter Renderer ändert den Status nicht. Bei einer unterbrochenen Verbindung zwischen Hauptprozess und Anbieter entscheidet der Adapter anhand einer begrenzten Wiederanbindungsphase, ob der Lauf weiter verfolgbar ist. Nach ungeklärtem Verlust zeigt Minimap den letzten Lauf als unterbrochen mit unbekanntem Ergebnis. Die App sendet ihn nie automatisch erneut, weil Dateien oder andere Aktionen bereits verändert sein können. Konto-Anmeldung, Kontingent und Kompatibilität stehen als Verbindungs- oder Ergebnisdetails neben dem Status. Eine Textfrage in der Antwort zählt erst dann als *braucht dich*, wenn das Protokoll einen wartenden Auftrag meldet.

### Daten, IPC und Lebenszyklus

- Die Session-Funktion hält pro Umgebung die Einträge und hängt pro Session höchstens einen aktiven Lauf an. Mehrere Fenster sehen dieselben Daten. Start- und Antwortbefehle tragen eindeutige Anforderungs-IDs. Der Hauptprozess prüft Absender, Umgebung, Konto, Session und aktuelle Anfrage und akzeptiert pro Freigabe genau eine Entscheidung. Ein zweiter Start während eines Laufs liefert einen belegten Zustand und sendet nichts. Nachrichtenwarteschlangen und Anbieter-Steering können später gezielt hinzukommen.
- Der Hauptprozess führt einen versionierten lokalen Anzeigeverlauf im Benutzer-Datenbereich, einschließlich abgeschlossener Nachrichten, Werkzeugzusammenfassungen und Lauf-Ergebnis. Er speichert Metadaten wie Arbeitsordner, Anbieter, Konto-Bezug und undurchsichtige Anbieter-Referenz. Das Anbieterprotokoll bleibt die Quelle des Kontexts für echte Fortsetzung. Teiltexte können mit begrenzten Checkpoints erhalten werden. Beim App-Neustart werden alte offene Freigaben ungültig. Ein alter Lauf wird nur bei positiver Bestätigung des Anbieters wieder aktiv.
- Ein Fenster lädt einen Snapshot mit Sequenz und setzt über eine gepufferte Ereignisfolge ab dieser Sequenz fort. Duplikate werden anhand der Sequenz verworfen. Bei einer Lücke oder nach Überschreiten des Puffers lädt das Fenster einen neuen Snapshot. Strukturierte Zustandsänderungen werden verlässlich zugestellt, Textteile können vor dem Versand in kleinen Batches zusammengefasst werden. Ein Tab-, Feld- oder Fensterwechsel beendet nur das Abonnement des Renderers. Eine explizite Aktion **Unterbrechen** ruft den Anbieterabbruch auf. Dieses Zusammenspiel mit `useChat` und dessen Scope-Abbau muss der IPC-Spike nachweisen. [TanStack Custom Transports](https://tanstack.com/ai/latest/docs/transports/custom)
- Der Hauptprozess besitzt die Prozesse und räumt sie mit seinem Lebenszyklus auf. Als Vorschlag laufen native Sessions beim Schließen eines einzelnen Fensters weiter, solange die App und ein Fenster derselben Umgebung offen sind. Vor dem Schließen des letzten Fensters der Umgebung oder der App weist Minimap auf aktive Aufträge hin und bietet kontrolliertes Beenden an. Bei erzwungenem Prozessende gilt der zuletzt bestätigte Zustand des Verlaufs. Die heutige Terminal-Funktion bietet Hintergrundbetrieb über das Beenden von Minimap hinaus. Dieselbe Zusage für native Sessions würde eine getrennt verwaltete Laufzeit und bei SIWC die passende Nutzereinwilligung erfordern. Diese Entscheidung gehört in die Produktabnahme. [Produktkontext](../../PRODUCT.md), [Beenden der App](../../src/main/quit/quit.ts), [App-Daten-Port](../../src/main/ports/app-data.ts)
- Lokale Verlaufsdaten können vertrauliche Dokumente und Dateinamen enthalten. Der Ordner dient als Arbeitskontext. Die Einrichtung erklärt, dass relevante Daten zum gewählten Anbieter gesendet werden können. Anbieterausgaben gelten als unvertrauenswürdige Daten. HTML, Links, Pfade, IPC-Größen und Freigabeinhalte werden entsprechend behandelt. Zugangsdaten, Rohprotokolle und komplette Werkzeugausgaben gehören weder in Projektdateien noch standardmäßig in Minimap-Diagnosen. Für den Verlauf braucht es eine lokale Löschaktion mit klarer Trennung von „Archivieren“ und providerseitigem Löschen.

### Ausführung im Ordner

Datei- und Befehlsrechte kommen von der jeweiligen Laufzeit mit geprüftem Arbeitsordner und wirksamen Anbieterregeln. Planung, Arbeitsordner und Berechtigungen bleiben getrennt. Der erste technische Nachweis pro Plattform ist ein überprüfbares Leseprofil. Für Code-Arbeit braucht es zusätzlich verständliche einmalige Freigaben und Tests, dass Ordnergrenzen auch bei Symlinks oder einem verschwundenen Worktree halten. Schreiben im selben Ordner durch zwei Sessions ist möglich, wenn beide ausdrücklich Zugriff erhalten. Die Nutzung bestehender Worktree-Aktionen braucht die Belegungsprüfung für beide Session-Arten. Änderungen und Testprotokoll bleiben anhand des tatsächlichen Worktrees nachvollziehbar.

## Umsetzung vorbereiten

| Arbeitspaket | Ergebnis für die Entscheidung |
| --- | --- |
| A. Abos und Laufzeiten | Auf Windows x64 und macOS arm64 je Anbieter mit eigenem zulässigem Testkonto prüfen: Anmeldung, Berechtigung, Abo-Nachweis bei vorhandenen API-Zugängen, Abruf einer Antwort, Kontingentfehler, Logout, aktuelle Protokollversion. Klären, ob das offizielle Programm installiert sein muss oder gebündelt werden darf. Unter Linux folgt ein eigener Nachweis vor Aktivierung. |
| B. Ein vollständiger Lauf über Electron | Mit Codex einen Stream von Start bis Ergebnis beobachten. Eine Freigabe beantworten, eine andere ablehnen. Abbruch, Neuaufbau des Renderers, Tokenwechsel und Wiederaufnahme des gespeicherten Threads nachweisen. Die Vue-Chat-Integration mit realistischen Ereignisfolgen und typisiertem IPC prüfen. |
| C. Zweiten Adapter integrieren | Google per ACP anschließen. Mit derselben UI Text, Freigaben, Rückfragen, Abbruch und Ladeverhalten prüfen. Danach den gemeinsamen Port anhand beider Laufzeiten präzisieren. |
| D. Claude-Entscheidung | Produktintegration und die vorgeschlagenen Authentifizierungsregeln mit Anthropic klären. Genau dokumentieren, welche Ein-/Ausgabe, Rückfragen und Wiederaufnahme das unveränderte Claude Code bietet. Aktivierung vom Ergebnis abhängig machen. |
| E. Vorschau im gemeinsamen Session-Rahmen | Persönliche Vorauswahl, Session-Erstellung, Verlauf, Freigaben, Liste, Raster und Umschalter lokalisiert end-to-end prüfen. Die Vorauswahl muss nach einem Neustart und in einem zweiten Fenster gelten. Bei unvollständiger Einrichtung muss der Dialog den nächsten Schritt und die andere Session-Art anbieten. Eine einmalige Auswahl und das Fortsetzen einer bestehenden Session verwenden jeweils die richtige Art. Ein Fensterwechsel bei offenem Dialog und eine gleichzeitig aktive Terminal-Session gehören zur Abnahme. Dokumentierte Installationsschritte und bei Bedarf verständliche In-App-Einrichtung liefern. |
| F. Code-Arbeit in einem vollständigen Lauf prüfen | Hauptordner und vorhandenen Worktree, Planfreigabe, Datei- und Befehlsfreigabe, einen fehlgeschlagenen Test mit Korrektur, finalen Diff und Kontextübergabe verifizieren. Modell und Aufwand bei offenem Freigabedialog ändern und bestätigen, dass der aktuelle Lauf seine Konfiguration behält. Dateiauswahl, Drag-and-drop und Skills mit den tatsächlichen Anbieterfähigkeiten prüfen. Danach die dazugehörigen Workflow-Verknüpfungen und die übrigen Anbieter ergänzen. |

**Freigabekriterien.** Eine öffentliche Zusage für alle drei Anbieter setzt voraus, dass jeder den dokumentierten Abo-Pfad, Einrichtung, Verlauf und Fortsetzen, die vier sichtbaren Status und den Entwicklerablauf mit sicheren Werkzeuggrenzen auf den freigegebenen Plattformen erfüllt. Eine interne Lesevorschau und ein erster Code-Adapter können früher verfügbar sein. Die Kompatibilitätsübersicht nennt belegte Fähigkeiten, Anbieterstände, Plattformen und planabhängige Grenzen.

**Prüffälle für den Implementierungsplan.** Port-Vertrag und Zustandsübergänge mit deterministischen Fakes abdecken. Anbietermeldungen über bereinigte Protokoll-Fixtures prüfen. Zustandswechsel, zwei gleichzeitig geöffnete Fenster, doppelte Freigabe, fehlende oder verspätete Ereignisse, Anbieterabsturz nach einer Dateiveränderung, Kontowechsel beim Fortsetzen und Original-CLI mit separaten Verbindungen durchspielen. Außerdem alte Session-Verweise, archivierte Einträge, vorhandene Terminal-Aktionen und Benachrichtigungen gegen Regressionen prüfen. Für neue Abhängigkeiten das gepackte Electron-Programm, Startgröße und Lizenzinventar auf beiden Zielplattformen verifizieren. Live-Abotests erfolgen gesondert mit berechtigten Testkonten. Die Recherche bestätigt Quellen und Codepfade. Ein Live-Test der Abos oder des gepackten Programms steht noch aus.

**Offene Produktentscheidungen.** Vor dem Implementierungsplan klären, ob die erste öffentliche Version auf alle drei Anbieter wartet und ob die Anbieter-Laufzeiten mitgeliefert oder geführt installiert werden. Die wirksamen Grenzen der beiden Berechtigungsprofile und die unterstützten Anhänge und Skills sind je Anbieter zu belegen. Die Produktprobe soll zeigen, ob ausdrückliches Fortsetzen nach App-Ende ausreicht oder die Zielgruppe laufende Arbeit über App-Ende hinaus benötigt. Das Ende eines Laufs, das Schließen einer Session und das Löschen ihres Verlaufs müssen in der Oberfläche klar unterscheidbar bleiben.
