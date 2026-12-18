# Agenten-Sessions ausprobieren

[Clickdummy öffnen](clickdummy.html). Die Datei läuft im Browser und öffnet den Chat **Rückmeldungen auswerten** mit einem bereits erstellten Ergebnis. Nachrichten stehen im sichtbaren Verlauf, Werkzeugaktivität lässt sich bei Bedarf aufklappen. **Prototyp** in der Statusleiste rechts führt zu den übrigen Szenarien und zeigt die simulierten Aktionen. [Review](review.md) · [Recherche zu Chat-Mustern](../../chat-patterns.md)

**Code-Arbeit:** [Code-Auftrag öffnen](clickdummy.html#scene=code) · [Direkt zum Code-Review](clickdummy.html#scene=code-review). Unter **Prototyp → Code-Arbeit ausprobieren** beginnt das geführte Code-Kapitel. Im Beispiel **Nordlicht** den Plan im Worktree prüfen, Dateiänderungen und den Testbefehl getrennt erlauben, den fehlgeschlagenen Test aufklappen, die Korrektur testen und eine Diff-Zeile in den Composer übernehmen. Die Änderungen und Testausgaben sind simuliert. [Recherche und Freigabekriterien](../../code-work.md)

**Session-Einstellungen:** Modell und Aufwand in der Composer-Leiste ändern. **Kontext** zeigt den Arbeitsort sowie den aktiven und nächsten Auftrag. Bei einer offenen Code-Freigabe lässt sich ein anderes Modell für später wählen. **Berechtigungen ändern** wird wieder verfügbar, sobald die Session frei ist.

**Diff prüfen:** **Als geprüft markieren** gilt für die sichtbare Dateifassung. Ändert die Korrektur den Filter erneut, fällt dessen Prüfmarkierung zurück. Der Quelltext und der beobachtete Diff zeigen Zeilennummern. Ein angehängter Zeilenbezug bleibt als eigener Chip im Entwurf und springt zur referenzierten Zeile. Bezüge auf frühere Fassungen sind als **Veraltet** gekennzeichnet.

## Geführte Demo

Über **Demo** in der Statusleiste oder den [Direkteinstieg zur Demo](clickdummy.html#demo=start) öffnen. Die Tour hat sieben Kapitel und 20 Schritte in den Beispielordnern Sommerfest und Nordlicht. **Weiter** und **Zurück** wechseln einzelne Schritte. **Abspielen** ist optional und hält bei Interaktion mit dem Arbeitsbereich an. **Selbst ausprobieren** blendet die Anleitung aus und lässt den aktuellen Chat, Entwurf und Dateikontext stehen. Kapitelwechsel laden die jeweilige Ausgangssituation. **Szenarien** führt zurück zur freien Auswahl mit den zusätzlichen Randfällen.

| Kapitel | Was sich ausprobieren lässt |
| --- | --- |
| [Starten](clickdummy.html#demo=start) | Agenten- und Terminal-Sessions im Raster finden, Status filtern, einen Auftrag in einer leeren Session schreiben. |
| [Nachrichten](clickdummy.html#demo=context) | Kopieren, zitieren und zum Original springen. **@** öffnet die Dateiliste über dem Composer. Nach Namen oder Pfad filtern und per Tastatur oder Maus auswählen. **+** und der Reiter **Dateien** bieten weitere Einstiege. |
| [Agentenarbeit](clickdummy.html#demo=live) | Langen Verlauf lesen, Arbeitsschritte öffnen, zum neuesten Beitrag springen, unterbrechen und fortsetzen. Rückfrage und Dateifreigabe bearbeiten. |
| [Ergebnisse](clickdummy.html#demo=result) | Datei neben dem Chat prüfen, gerenderte Ansicht und Quelle vergleichen, die Teilung ändern und den Workspace wieder öffnen. |
| [Wiederaufnahme](clickdummy.html#demo=connection) | Verbindung wiederherstellen, einen Entwurf bei Kontingentgrenze behalten und einen beendeten Verlauf fortsetzen. |
| [Session-Arten](clickdummy.html#demo=terminal) | Terminal öffnen, in die Übersicht zurückkehren, eine Agenten-Session mit Optionen starten. Die vollständige simulierte Anmeldung steht unter **Szenarien → Anbieter einrichten**. |
| [Code-Arbeit](clickdummy.html#demo=coding) | Modell und Aufwand für den nächsten Auftrag wählen, [Sessionkontext](clickdummy.html#demo=code-context) prüfen, [Berechtigungen](clickdummy.html#demo=code-permissions) ändern und [Umsetzung und Tests](clickdummy.html#demo=code-run) durchführen. Chat, Einstellungen, Entwurf und Freigabe bleiben zwischen diesen Schritten erhalten. |
| [Skills und Dateien](clickdummy.html#demo=code-skills) | Mit **/** am Anfang des Entwurfs die Liste über dem Composer öffnen. Weitertippen filtert, Pfeiltasten und Enter wählen einen Skill, Escape schließt die Liste. **Skills** bleibt als eigener Einstieg verfügbar. Eine Datei aus **Dateien** oder dem Dateimanager auf den Composer ziehen. Der Clickdummy zeigt externe Dateinamen und simuliert Skills. Er liest keine externen Dateiinhalte. |

## Rundgang

1. Im Einstieg **2 Arbeitsschritte** aufklappen, die Quelle öffnen oder die Ausgabedatei neben dem Chat ansehen. Unter einer Nachricht blendet sich die Werkzeugleiste ein, wenn der Mauszeiger oder Tastaturfokus auf der Nachricht oder ihren Aktionen liegt. Dort **Auf Nachricht antworten** wählen und den Bezug im Composer prüfen. Mit Enter senden, mit Umschalt+Enter eine neue Zeile beginnen. Über **+** oder **@** eine Datei in den Entwurf aufnehmen.
2. Unter **Work → Alle Sessions** zur Übersicht wechseln und mit *braucht dich* die wartenden Sessions filtern. Die Session **Termin für das Vorbereitungstreffen** öffnen und die Rückfrage im Chat beantworten. **Work → Workspace** öffnet die zuletzt gemeinsam angezeigten Felder. Ein Klick im Reiter **Dateien** öffnet die Datei in einer eigenen Detailansicht.
3. Im Fenstermenü **Einstellungen** öffnen, **Agenten-Session** wählen und speichern. **Neue Session** verwendet diese Vorauswahl. Einmal **Terminal-Session** wählen, starten und im Raster wieder zu einer Agenten-Session wechseln. Die Einstellung im Browser bleibt erhalten.
4. **Prototyp → Dateifreigabe** zeigt eine Entscheidung im Chat. **Vorschau** öffnet den vorgeschlagenen Überblick daneben. **Einmal erlauben** führt über *läuft* zu *frei*. Dieselbe Szene erneut öffnen und ablehnen. Während einer ausstehenden Entscheidung lässt sich ein Entwurf schreiben, den man danach selbst sendet.
5. **Prototyp → Anbieter einrichten** öffnet **Neue Session** mit ausstehender Anmeldung. Name und erste Nachricht stehen oben. Unter **Optionen** lassen sich Session-Art und Anbieter wählen. **Im Browser anmelden** und dann **Anmeldung abschließen** simulieren die Anmeldung im selben Dialog. Der Entwurf bleibt erhalten. **Laufender Auftrag** zeigt **Unterbrechen** am Eingabefeld. **Verbindung verloren**, **Verlauf fortsetzen** und **Kontingent erreicht** zeigen die Wiederaufnahme.
6. **Viele Sessions** prüft lange Titel, Statusfilter und gemischte Session-Arten. **Leeres Raster** zeigt den Einstieg ohne vorhandene Sessions. **Alles zurücksetzen** stellt den Einstiegszustand wieder her und löscht die lokale Test-Voreinstellung.
7. **Langer Chat** beginnt bei einer laufenden Prüfung. Nach oben scrollen, um frühere Nachrichten, aufgeklappte Arbeitsschritte, eine abgelehnte Änderung und die erstellte Arbeitsnotiz zu sehen. Der Chat hält die Leseposition, während der Agent die nächste Rückfrage stellt. **Zur neuesten Nachricht** oder **Zur Entscheidung** führt zurück. Einen Termin auswählen, die vorgeschlagene Datei prüfen und ihre Erstellung einmalig erlauben oder ablehnen. **Unterbrechen** und **Prüfung fortsetzen** sind während der Prüfphase verfügbar.

## Direkteinstiege

| Ansicht | Link |
| --- | --- |
| Eingespielter Chat | [Agenten-Chat](clickdummy.html#scene=chat) · [Langer Chat mit laufender Prüfung](clickdummy.html#scene=long) |
| Dateifreigabe oder Rückfrage | [Dateifreigabe](clickdummy.html#scene=approval) · [Rückfrage](clickdummy.html#scene=question) |
| Aktivität und Ergebnis | [Laufend](clickdummy.html#scene=running) · [Ergebnis](clickdummy.html#scene=result) · [Ergebnis daneben](clickdummy.html#scene=result&file=result) |
| Session-Arten und Verbindung | [Raster](clickdummy.html#scene=grid) · [Neue Session](clickdummy.html#scene=new) · [Einstellungen](clickdummy.html#scene=settings) · [Anbieter einrichten](clickdummy.html#scene=setup) · [Terminal](clickdummy.html#scene=terminal) |
| Wiederaufnahme | [Verbindung verloren](clickdummy.html#scene=lost) · [Beendet](clickdummy.html#scene=ended) · [Kontingent](clickdummy.html#scene=quota) |
| Randfälle | [Leer](clickdummy.html#scene=empty) · [Viele Sessions mit Prototyp-Leiste](clickdummy.html#scene=stress&panel) |

Der Ordner **Sommerfest**, alle Antworten, die Abrechnung und die Anbieter-Verbindungen sind Beispieldaten. Der Browser speichert nur die Test-Voreinstellung. Dateiänderungen, Terminal-Ausgabe und Anmeldungen werden simuliert. Die Dateifreigabe veranschaulicht ein zukünftiges Profil mit Schreibfreigabe. Technische Voraussetzungen dafür stehen in der [Feature-Spezifikation](../../spec.md). Die [UX-Recherche](../../ui-discovery.md) erklärt die Entscheidungen für Session-Feld, Navigation und Freigaben.
