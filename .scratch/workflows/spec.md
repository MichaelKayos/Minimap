---
title: "Workflows"
description: "Projektabläufe im Canvas als BPMN modellieren, mit Menschen und Agenten ausführen und jeden Schritt bis zur Abnahme verfolgen."
---

# Workflows

[Lieferplan und Tickets](specs/umsetzung.md) · [Bedienung](../../docs/workflows.md) · [Workflows als Skills](specs/workflows-als-skills.md) · [Wertstrom](specs/wertstrom.md) · [Autopiloten](specs/autopiloten.md)

Stand 13.12.2026 · Clickdummy geprüft und freigegeben. Die lokale Recherche unter `docs/research/feature-research/workflows/dossier.md` hält den früheren Kenntnisstand fest.

## Runde 1 · Gegenstand (Q1–6)

Ein Projekt verwaltet wiederverwendbare Definitionen in `.minimap/workflows/*.bpmn`. Jeder Lauf erhält einen eigenen Zustand. Start mit oder ohne Ticket, Feature, Datei oder Projektkontext. Definitionen sind über Git teilbar, Laufhistorie, lokale Freigaben und Zugangsdaten bleiben lokal.

Der vorhandene Canvas-Editor erhält einen Workflow-Modus. Import und Export über BPMN-2.0-XML. Zunächst Start, Ende, Aufgaben für Menschen, Prompts, Agenten und Dienste, Sequenzflüsse, exklusive und parallele Gateways sowie Teilprozesse. Fremde Elemente erhalten oder vor verlustbehaftetem Speichern schützen.

Referenzfall ist die Feature-Entwicklung von Recherche und Klärung über Spezifikation und Freigabe bis zu Umsetzung, Prüfungen, Korrekturschleife, Review und Abnahme.

## Runde 2 · Lauf (Q7–15)

Minimap steuert den Ablauf. Neue Session mit expliziter Übergabe als Vorgabe, alternativ vorherige, benannte oder ausgewählte Session. Nur ein Schreiber je Session. Typisierte Eingaben, Variablen und Ausgaben einschließlich Dateien und JSON. Vorlagen, Skills und eigene Prompts verwenden.

Abschluss über validiertes Ergebnis, Artefakt, Befehlsresultat, Ticketzustand, Bestätigung oder Kombination. Bei unklarem Ausgang anhalten. Mensch oder KI liefert bei Bedarf die Entscheidung, das Gateway wertet sie aus. Parallele Zweige getrennt führen und zusammenführen.

Geführt, automatisch, unbeaufsichtigt oder simuliert starten. Menschliche Aufgaben und Berechtigungen bleiben bindend. Nach Neustart gespeicherten Stand mit Sessions abgleichen. Zunächst kein Weiterbetrieb nach Beenden der App.

## Runde 3 · Oberfläche (Q16–25)

Eigener Navigationseintrag mit Schnellanlage. Bibliothek mit Definitionen, aktiven Läufen und Verlauf, Suche und Filtern. Anlegen, öffnen, umbenennen, duplizieren, importieren, exportieren, archivieren und löschen. Leerer Einstieg oder Vorlage für Feature, Bugfix, Review, Recherche oder Release. Eigene Vorlagen möglich.

Canvas mit einklappbarer Palette und eigenem Inspektor. Kontextuelles Hinzufügen und Verbinden, Tastatur, Ausrichtung, automatisches Layout, Zwischenablage, Rückgängig und Wiederholen. Detailgrad nach Zoom. Laufend prüfen, Entwürfe speichern, ungültige Starts blockieren.

Laufansicht auf demselben Diagramm mit Statuswort, Symbol und optionaler Farbe. Als Arbeitsbereichsfeld neben Sessions nutzbar. Lauf behält seinen Definitionsstand. Frühere Fassungen ansehen und duplizieren.

## Runde 4 · Aufgaben (Q26–36)

Typabhängiger Inspektor für Allgemeines, Ausführung, Daten und erweiterte Einstellungen. Vorgaben für Modell, Aufwand, Berechtigungen, Session, Arbeitsordner, Worktree, Subagenten und Budget innerhalb erlaubter Grenzen anpassen.

Q28 · Wiederverwendbare Agenten mit Agent Inbox abstimmen. Das Verzeichnis der Agent Inbox ist die gemeinsame Quelle.

Markdown-Prompteditor mit Variablen, Skills, Dateien, Ergebnissen und aufgelöster Vorschau. Konfigurierbare Startformulare, typisierte Ausgabeschemata und menschliche Entscheidungen. Rückfragen über die Inbox pausieren den betroffenen Zweig. Unabhängige Zweige dürfen weiterlaufen.

Dienstaufgaben mit typisierten Aktionen für Befehle, Skripte, Git, Dateien, Tickets, HTTP, Workflows und Benachrichtigungen. Lokale Aktionen zuerst. Fehlerpfade, Zeitlimits und Wiederholungen je Aufgabe. Nur bei sicher wiederholbaren Aktionen automatisch erneut versuchen. Einzeltest mit Beispieldaten, optionaler Isolation, Vorschau, Ergebnissen, Dauer und verfügbarer Verbrauchsanzeige. Echte Nebenwirkungen vor dem Test bestätigen.

## Abstimmung mit Agent Inbox zu Q28

Entwurfsstand aus der Übergabe der Agent-Inbox-Session vom 12.12.2026. Grundlage sind die V2-Entwürfe `.scratch/agent-inbox/specs/agent-inbox-v2.md` und `inbox-v2-vertrag.md` im Arbeitszweig von Agent Inbox. Die Integration ist noch nicht umgesetzt.

- Gemeinsames Projektverzeichnis `.minimap/agents/`. Im Workflow logische Inbox und stabile Agentenadresse wie `agent:reviewer` referenzieren. Anzeigename, Anbieter und Session-ID können sich ändern.
- Aufgelöstes Profil, Inhaltsfingerabdruck, Modell und Aufwand pro Lauf festhalten. Vor jeder Wirkung aktuelle Rechte prüfen. Ein Snapshot stellt widerrufene Rechte nicht wieder her.
- Die Aufgabe verwaltet Eingaben, Ergebnisse, Wiederholungen und Übergänge. Sie darf Rechte einschränken. Anbieterwechsel, zusätzliche Rechte oder höhere Autonomie erfordern lokale Zustimmung.
- Rückfragen über `ask_human` mit Zuordnung zu Lauf und Aufgabe stellen. Wartezustand dauerhaft speichern und nur einmal auf die passende Antwort reagieren.
- Agent Inbox verwaltet Identität, Verfügbarkeit, Kontakte und lokale Freigaben. Keine projektübergreifende Zustellung. Ein reines Postfach kann keinen verwalteten Lauf starten. Ein verwalteter Agent ist keiner interaktiven Session zugeordnet (Inbox Q84). Standardmäßig eine verwaltete Ausführung pro Agent.
- Für Rückfragen Grund, Optionen, Vorschlag, Auswirkungen und eindeutigen Schlüssel mitgeben. Thread und Nachricht speichern. Empfang gilt nicht als Abschluss. Unklaren Start niemals automatisch wiederholen.
- Snapshot auch für Anbieter, Rolle und Fähigkeiten, ohne Geheimnisse. `schema_version` bezeichnet das Format. Geänderte automatische Rollen benötigen Freigabe. Q38 klärt die Abweichungen für Modell und Aufwand. Offen bleiben die Bindung der Profilrevision und der Umgang mit geänderten Rechten bei wartenden Aufgaben.

## Runde 5 · Agenten und Prozessmodell (Q37–46)

- **Q37–38** Das gemeinsame Agentenverzeichnis zeigt Verfügbarkeit, Anbieter, Fähigkeiten und Einschränkungen. Reine Postfächer erhalten Aufträge per Inbox. Modell, Denkaufwand, Budget und engere Rechte dürfen pro Aufgabe abweichen. Anbieterwechsel, zusätzliche Rechte oder höhere Autonomie erfordern lokale Zustimmung. Das Profil bleibt unverändert.
- **Q39–40** Bei ausgelasteten Agenten mit sichtbarer Position warten oder ausdrücklich einem kompatiblen Agenten zuweisen. Unabhängige Zweige laufen weiter. Agentenaufgaben verwenden standardmäßig verwaltete Agenten, Promptaufgaben interaktive Sessions. Die Sessionauswahl aus Q8 gilt für interaktive Sessions. Beide Ziele bleiben im Lauf sichtbar.
- **Q41–42** Eingebettete Teilprozesse und Aufrufaktivitäten mit typisierten Ein- und Ausgaben unterstützen. Doppelklick öffnet den Teilprozess, die Pfadnavigation führt zurück. Bedingte Schleifen und sequenzielle oder parallele Verarbeitung von Listen mit Grenzen für Parallelität, Wiederholungen und Verbrauch sowie gesammelten Ergebnissen.
- **Q43** Manuelle Starts und Auslöser über Ticket, Feature, Git, Datei, Inbox, Zeitplan und Workflow-Abschluss am Startereignis konfigurieren. Automatik lokal aktivieren, niemals durch Öffnen des Projekts. Doppelstarts verhindern und zyklische Auslöser erkennen.
- **Q44–45** Dauerhaft auf Zeit, Nachrichten, Bedingungen, menschliche Antworten und externe Ergebnisse warten. Das Warten allein belegt keine aktive Agentensession und verbraucht keine Modell-Tokens. Angeheftete Zeit- und Fehlerereignisse unterstützen. Nicht unterbrechende Zweige nur dort anbieten, wo BPMN sie erlaubt.
- **Q46** Bahnen können einen Agenten vorschlagen. Beim Verschieben einer Aufgabe explizite Zuweisungen sichtbar lassen und nur nach Bestätigung ändern.

## Runde 6 · Ausführung und Wiederanlauf (Q47–57)

- **Q47** Autopilot als eingebauten, kopierbaren Workflow auf der gemeinsamen Ausführungslogik anbieten. Die einfache Einrichtung bleibt erhalten.
- **Q48–49** Isolation über Workflow, Teilprozess und Aufgabe vererben. Aktueller Arbeitsordner, vorhandener oder eigener Worktree sowie Worktrees je parallelem Zweig oder Aufgabe sind wählbar. Bei Dateiänderungen ist ein eigener Worktree pro Lauf die Vorgabe. Explizite Git-Aktionen für Commit, Vergleich, Merge, Rebase, Konfliktprüfung, menschliche Klärung, Pull Request und Aufräumen. Veröffentlichung und destruktive Eingriffe erfordern entsprechende Freigabe. Ungeklärte Arbeit erhalten.
- **Q50** Das Live-Diagramm ist die Hauptansicht. Zeitverlauf, Variablen, Artefakte und Protokolle ergänzen es. Aus einer Aufgabe direkt zur Session, den Eingaben und Änderungen wechseln.
- **Q51** Läufe pausieren, fortsetzen, stoppen, abbrechen, neu starten, duplizieren, untersuchen oder den Modus wechseln. Aufgaben pausieren, wiederholen, überspringen, neu zuweisen, Eingaben ändern, Anweisungen ergänzen, als geklärt markieren oder Session öffnen. Eingriffe protokollieren. Umgehen von Abschlusskriterien ausdrücklich bestätigen. Pause verhindert neue Starts und lässt laufende Operationen einen sicheren Haltepunkt erreichen.
- **Q52** Haltepunkte an Aufgaben und Verbindungen, vor und nach Aufgaben, Einzelschritte, Wechsel in und aus Teilprozessen, Variableninspektion und -änderung, Ausdrucksauswertung und simulierte Agentenantworten im Canvas. Bei kostspieligen oder folgenreichen Aktionen standardmäßig simulieren.
- **Q53** Nach Aufgaben und vor wesentlichen Außenwirkungen den Stand sichern. Historische Werte einsehen, fortsetzen, einzelne Aufgaben wiederholen, ab einer Aufgabe neu starten oder einen neuen Lauf ab einem Prüfpunkt anlegen. Bereits erfolgte Außenwirkungen vor Wiederholung abgleichen.
- **Q54** Autoren definieren Kompensationsaktionen ausdrücklich. Bei möglichem Arbeitsverlust oder Auswirkungen auf externe Systeme bestätigen lassen.
- **Q55** Grenzen für Dauer, Agentenschritte, Parallelität, Schleifen, Wiederholungen, Tokens und Kosten je Aufgabe und Lauf. Messwerte, Schätzungen und fehlende Angaben unterscheiden. Keine Zahlenvorgaben beschlossen.
- **Q56** Automatischer Laufbericht mit Ergebnissen, Entscheidungen, Artefakten, Sessions, Git-Änderungen, Verbrauch und offenen Punkten. Export als Markdown oder JSON.
- **Q57** Dauerhaftes lokales Journal mit Zeitfolge, Aufgabenstatus, Zuweisungen, ausgewerteten Bedingungen, Entscheidungen, Variablenänderungen, Freigaben, Wiederanlauf und verwendeten Fassungen. Aufbewahrung und Umgang mit sensiblen Daten konfigurierbar machen.

## Runde 7 · Entwurfshilfen, Versionen und Vertrauen (Q58–69)

- **Q58–59** Aus Freitext und ausgewähltem Projektkontext einen geprüften, bearbeitbaren BPMN-Entwurf erzeugen. Annahmen und fehlende Verweise kennzeichnen. Vor Ausführung prüfen lassen. Der Canvas-Assistent kann Änderungen am ganzen Ablauf oder an der Auswahl vorschlagen. Unterschiede visuell zeigen, annehmen, verwerfen oder rückgängig machen.
- **Q60** Optionale Qualitätsanalyse mit regelbasierten Prüfungen und ergänzender KI. Hinweise zu Zuverlässigkeit, Effizienz, Kosten, Rechten, Wartbarkeit, Wiederherstellung und Ressourcennutzung bleiben Empfehlungen.
- **Q61–62** Entwürfe dürfen unvollständig sein und getestet werden. Veröffentlichen erzeugt eine validierte, unveränderliche Fassung für reguläre Läufe. Automatische Auslöser verwenden nur veröffentlichte Fassungen. Archivierte Fassungen für Historie und bestehende Verweise erhalten. Diagramm, Konfiguration, Prompts, Datenschemata, Bedingungen und Rechte visuell und textlich vergleichen. Frühere Fassung als neuen Entwurf wiederherstellen.
- **Q63** Bei Veröffentlichung Teilprozessversionen fest binden und genehmigte Agentenprofile über Inhaltsfingerabdrücke festhalten. Aktualisierungen anzeigen und nach Prüfung bewusst übernehmen. Widerrufene Rechte bleiben entzogen.
- **Q64–65** Standard-BPMN-XML oder Minimap-Paket mit Manifest, Modell, Teilprozessen, Vorlagen, Agentenanforderungen und Dokumentation exportieren. Beim Import Abhängigkeiten lokalen Agenten, Skills und Projekteinstellungen zuordnen. Zugangsdaten, Freigaben und Laufhistorie ausschließen. Eingebaute, persönliche und projektbezogene Bibliotheken anbieten. Persönliche Abläufe je Umgebung als Vorlage nutzen oder ausdrücklich aktivieren.
- **Q66–67** Vor Aktivierung mögliche Auswirkungen, Agenten, Auslöser und angeforderte Rechte gemeinsam anzeigen. Rechte einzeln lokal genehmigen, Erweiterungen hervorheben. Vor jeder folgenreichen Aktion erneut prüfen. Bei Widerruf betroffene Aufgabe mit Begründung anhalten. Erneute Freigabe, Neuzuweisung, Anpassung der ausstehenden Aktion oder Abbruch anbieten.
- **Q68** Benannte Geheimnisse aus sicherem lokalem Speicher beziehen. Werte aus Definitionen, Exporten, Protokollen und Laufständen ausschließen. Standardmäßig keine Übergabe in Prompts.
- **Q69** Dokumentation aus dem Modell erzeugen, mit Markdown ergänzen und als Markdown exportieren. Zweck, Diagramm, Abhängigkeiten, Ein- und Ausgaben, Rechte, Ablauf, Fehlerbehandlung, menschliche Eingriffe, Beispiele und Versionen abdecken.

## Runde 8 · Zuständigkeit und Ausführungsregeln (Q70–80)

- **Q70** Persönliche Ausführung je Rechner oder Ausführung durch eine zugewiesene Person zuerst anbieten. Gemeinsame Ausführung erst mit zuverlässiger rechnerübergreifender Koordination der Übernahme.
- **Q71** Externe Änderungen erkennen und Fassungen vergleichen. Bei Änderungen mit Auswirkungen die Automatik bis zur erneuten Zustimmung aussetzen. Aktive Läufe behalten ihren Stand unter den jeweils gültigen Rechten.
- **Q72** Verpasste Termine überspringen, einmal nachholen, begrenzt alle nachholen oder nachfragen. Bei folgenreichen Abläufen standardmäßig nachfragen und verpasste Termine anzeigen.
- **Q73** Promptaufgaben senden die Anweisung automatisch an eine sichtbare interaktive Session und warten standardmäßig auf menschliche Bestätigung. Agentenaufgaben nutzen standardmäßig verwaltete Agenten und schließen mit geprüftem Ergebnis ab. Eigene Symbole, Einstellungen und Laufdarstellung je Typ.
- **Q74–75** Agenten dürfen zur Laufzeit Instanzen vordefinierter Aufgaben und Teilprozesse erzeugen. Aktionen, Abhängigkeiten, Parallelität und Budgets bleiben begrenzt. Zyklen in den Abhängigkeiten erkennen, unabhängige Aufgaben parallel ausführen und Wartegründe erklären. Änderungen am veröffentlichten Modell erfordern einen geprüften Entwurf.
- **Q76** Menschliche Aufgaben über stabile Identitäten zuweisen. Zunächst lokale Person und lokale Inbox. Entfernte Zuweisungen erst mit gemeinsamer Kommunikationsinfrastruktur.
- **Q77** Pause verhindert neue Starts und führt zu sicheren Haltepunkten. Fortsetzen setzt den pausierten Lauf fort. Stoppen beendet den Lauf und erhält erledigte Arbeit. Abbrechen bietet zusätzlich konfigurierte Kompensation an. Folgen vorher anzeigen. Neustart erzeugt einen neuen Lauf ab Anfang, Wiederholen betrifft eine fehlgeschlagene Aufgabe im selben Lauf, Abzweigen beginnt einen unabhängigen Lauf ab Prüfpunkt.
- **Q78** Zustände für Warteschlange, laufende Arbeit, Warten auf Eingabe, Agent oder Ereignis, Pause, Blockade, Wiederherstellung, Fehler, Stopp, Abbruch und Abschluss. Übersetztes Statuswort mit Symbol und Farbe. Parallele Aufgaben behalten eigene Zustände.
- **Q79** Kompakte Anzeige in der Seitenleiste für Aktivität und Handlungsbedarf. Menschliche Anfragen in die Agent Inbox leiten. Keine Unterbrechungen für gewöhnlichen Fortschritt.
- **Q80** Autorisierte MCP-Zugriffe auf Definitionen, Entwürfe, Starts, Fortschritt, Ergebnisse, Aufgabenausgaben und menschliche Rückfragen vorsehen. Infrastruktur und Berechtigungsmodell der Agent Inbox soweit passend wiederverwenden. Gleiche Schutzregeln wie bei Bedienung in der Oberfläche.

## Runde 9 · Interaktiver Entwurf (Q81–90)

- **Q81–82** Minimap-Rahmen mit Navigation, Arbeitsbereich, Sessions und Inbox. Bibliothek mit Diagrammvorschau und kompakter Liste. Ansicht merken.
- **Q83–85** Entwurf, Simulation und Überwachung im selben Canvas mit erhaltenem Ausschnitt und Auswahl. BPMN-Formen, Typensymbole, Statuswörter und Farben aus Minimap. Inspektor mit Grundeinstellungen, Konfiguration und erweiterten Optionen.
- **Q86–87** Knoten anlegen, bewegen und verbinden, Aufgaben konfigurieren, validieren und veröffentlichen. Die Simulation bietet neun Szenarien, Geschwindigkeitswahl, Pause und Einzelschritte. Keine echten Agenten oder Projektaktionen.
- **Q88–90** Simulierte KI mit Änderungsvorschau, fünf Beispiele (Feature-Entwicklung, Fehlerbehebung, Code-Review, Release und Autopilot) sowie Sprachwechsel Deutsch und Englisch.

## Abnahme

- **Q91** Der Nutzer hat den überarbeiteten [Clickdummy](prototype/workflows/clickdummy.html) aus Commit `07f9632a6` am 12.12.2026 geprüft und freigegeben. Diese Fassung ist die Referenz für die Bedienung und die Dialoge. Die Freigabe betrifft den Entwurf.

- **Q92** Alle 22 ausführbaren Tickets auf `codex/workflows` umsetzen und dort zur Prüfung belassen. Kein Merge in einen anderen Zweig. [Prüfprotokoll und Zuordnung](specs/pruefung.md)

[Rundgang und Grenzen](prototype/workflows/README.md) · [Produktprüfung](prototype/workflows/review.md)

## Integration von App, Kern und Erweiterungen

[Gemeinsamer Implementierungsplan und Reihenfolge](../architecture/specs/plugin-app-core.md) · [Architekturreview](../architecture/research/plugin-app-core/README.md)

- [59 · Workflow-Ereignisse auf ihre Herkunft begrenzen](issues/59-ereignisherkunft.md)
- [60 · Laufkennungen nach Ereignistyp auswerten](issues/60-laufkennung-nach-schema.md)
- [61 · Live-Auswahl und Journal am Wartepunkt angleichen](issues/61-wartepunkt-journal.md)
