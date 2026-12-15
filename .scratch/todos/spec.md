---
title: "Todos"
description: "Persönliche Projektplanung mit Kanban, Kalender, Unter-Todos, Projektdateien und asynchronen Inbox-Chats."
---

# Todos

Der Nutzer hat den [Clickdummy](prototype/todos/README.md) am 15. Dezember 2026 abgenommen ([Ticket 01](issues/01-clickdummy-todos.md)). Die folgenden Abschnitte halten den Entwurf und seine Entwicklung fest. Die Abnahme gilt für den Prototyp.

Für die Implementierung gelten die [Entscheidungen Q01–Q24 und die Baufolge](specs/umsetzung.md). Die älteren Entwürfe und die Discovery dokumentieren die Entwicklung.

## Ziel

Arbeitstitel „User Tasks“. Der Nutzer bekommt eine eigene Todo-Liste, um sich selbst zu organisieren. Todos können Subtasks in einer Parent-Child-Beziehung haben und mit Epics, Features und Tickets verknüpft werden. Der Unterschied zum Feature Backlog: Dort wird maßgeblich Arbeit für Agenten geplant und vorbereitet, der Nutzer hat hier seine eigenen Todos.

## Vorgaben aus dem Gespräch (2026-12-14)

- Speicherort: lokal, je Umgebung (im Nutzerdatenordner, nicht im Repo, nicht geteilt).
- Begriff in der Oberfläche: „Todo“ / „Todos“ („Aufgabe“ ist im Glossar für Ticket zu vermeiden, `task` ist ein Ticket-Typ).
- Der Clickdummy soll zeigen: eigene Listen-Seite, Verknüpfen mit Epic/Feature/Ticket, Todos an Board, Epic und Ticket, Schnellerfassung.

## Persönliche Einstellungen

Der Nutzer kann die Todos pro Umgebung konfigurieren. Im [Clickdummy](prototype/todos/README.md) teilen sich alle Ansichten einen Einstellungsdialog. Der erste Entwurf umfasst Startansicht und Darstellung, Zeitbudget und Kalenderstunden, Kanban-Spalten und Kartendetails sowie Detailabschnitte, Standardagent und die Verwendung von Dateipfaden im Chat. Kanban ist weiterhin die Vorgabe. Ein Wechsel des Standardagenten ändert die Empfänger bestehender Unterhaltungen nicht.

Der Dialog bearbeitet einen Entwurf. Die Vorschau speichert Einstellungen im Browser unter dem Hauptordner des Beispielprojekts. Das Zurücksetzen der Einstellungen erhält die Spalten und ihre Zuordnungen. Die Prototyp-Steuerung bleibt davon getrennt.

## Einstieg und langfristige Planung

Kanban ist der erste Reiter und der Einstieg in die persönlichen Todos. Bei begrenzter Breite sind die Spalten über eine Auswahl und horizontales Scrollen erreichbar. Im Planungsmodus bleibt die Auswahl beim Filtern erhalten. Auch die Zahl der ausgeblendeten ausgewählten Karten ist sichtbar.

Der eigene Reiter „Kalender“ öffnet eine Jahresübersicht mit zwölf Monaten. Ein Klick auf Monat, Kalenderwoche oder Tag legt den Zeitraum für die Planung fest. Die vorhandenen Tages-, Wochen- und Monatsansichten verwenden dieselben Daten. Das Panel „Einplanen“ scrollt unabhängig vom daneben angezeigten Plan.

„Alle Todos“ startet mit aufgeklappten eigenen Todos und eingeklappten Tickets. Die Suche erfasst beide Bereiche und öffnet Treffer vorübergehend. Der Browser merkt sich die manuell gesetzten Abschnittszustände.

## Projektdateien als Kontext

Titel, Beschreibung und Kontext stehen direkt im Formular. Kontext enthält eine Liste eindeutiger, projektbezogener Dateipfade pro Todo oder Unter-Todo. Die Dateiauswahl verändert den Entwurf. Das Entfernen eines Verweises hat keine Wirkung auf die Datei. Die übrigen Angaben stehen in einzeln aufklappbaren Abschnitten mit einer Zusammenfassung. Die Verknüpfung zu einem Epic, Feature oder Ticket bleibt unabhängig von den Dateireferenzen.

## Chat und Wochenliste (Clickdummy 6)

Der Nutzer bestimmt einen Standard für neue Todo-Chats. Die Auswahl einzelner oder mehrerer Empfänger bleibt je Unterhaltung erhalten. Vorschläge füllen nur den Nachrichtenentwurf. Die Ansicht zeigt die Namen der Empfänger und Absender. Die simulierten Profile orientieren sich an der [Inbox V2](../agent-inbox/specs/agent-inbox-v2.md). Das vorgewählte Profil „Task-Assistent“ ergänzt die vier Beispielprofile der Inbox.

In der Wochenliste stehen Wochenaufgaben ohne Termin im Abschnitt „Ohne Tag“ unter „Einplanen“. Termine folgen der Uhrzeit. Der Fokus bleibt als Markierung sichtbar. Unter-Todos ohne eigene Planung erscheinen erst nach Aufklappen des Fortschritts.

## Eigenständige Unter-Todos und Inbox (Clickdummy 5)

Unter-Todos erhalten eigene Zeiträume, Startzeiten, Dauer und eine eigene Zuordnung zum persönlichen Kanban. Die Hierarchie bleibt einstufig. Die Planung des Haupt-Todos verändert diese Werte nicht. Separat terminierte Schritte erscheinen im Plan genau einmal. Im Entwurf bleiben Schritte mit Zeitraum oder aktiver Kanban-Spalte beim Abhaken des Haupt-Todos offen.

Der Assistent ist in beiden Detailansichten direkt schreibbereit. Die erste Nachricht eröffnet eine Unterhaltung in der [Inbox](../agent-inbox/spec.md). Spätere Nachrichten aus beiden Ansichten gehen an dieselbe Unterhaltung. Die Zuordnung erfolgt nach Todo-ID, unabhängig vom Titel. Nachrichten werden je Unterhaltung nacheinander bearbeitet. Das Schließen oder Abbrechen eines Formulars nimmt gesendete Nachrichten nicht zurück. Der Prototyp simuliert die Zustellung nur innerhalb der geöffneten Seite. Für den Betrieb gelten Q20–Q23 im Umsetzungsplan. Der Nutzer hat Kontextumfang, Einrichtung mit Leserechten und die Archivierungsfrage beim Löschen festgelegt.

## Persönliche Arbeitsabläufe (Clickdummy 3, 2026-12-15)

Der Nutzer möchte zusätzlich eine Kalenderansicht der Woche, sein eigenes Kanban mit Planungsmodus, eine Detailansicht mit Beschreibung, Tags, Gruppierung und Kategorie sowie einen KI-Assistenten pro Todo. [Abläufe im Clickdummy](prototype/todos/README.md)

- **Wann arbeite ich daran?** Ein Tag kann eine Startzeit haben. Dauer und Zeitbudget helfen beim Verteilen. Der Kalender und die Wochenliste greifen auf dieselben Todos zu.
- **Wie weit bin ich?** Persönliche Spalten sind unabhängig von der Terminplanung und den Ticketspalten. Ein Todo im Vorrat darf bereits einen Termin haben. Nur „Erledigt“ und das Häkchen bedeuten dasselbe. Der Planungsmodus verteilt eine Auswahl und kann dabei einen gemeinsamen Zeitraum setzen.
- **Was gehört zusammen?** Der Entwurf erprobt je Haupt-Todo eine freie Gruppe, eine Kategorie und mehrere Tags. Unter-Todos sind Schritte des Haupt-Todos. Die Verknüpfung zum Projekt bleibt unabhängig.
- **Was darf der Assistent sehen?** Im dritten Entwurf öffnete ein ausdrücklicher Start den Chat. Inzwischen ist die Eingabe direkt verfügbar. Der Kontext beschränkt sich auf das gewählte Todo. Die Übernahme eines Textvorschlags ist eine eigene Aktion. Die Inbox übernimmt Fortsetzung und Schutz vor parallelen Schreibzugriffen gemäß Q20–Q22. Der Clickdummy startet keine echte Session.

## Persönliche Projektplanung (Clickdummy 2, 2026-12-15)

Der Nutzer möchte seinen Tag, seine Woche und seinen Monat im Projekt selbst planen und die eigene Arbeit priorisieren. Die [Recherche](research/persoenliche-planung.md) vergleicht dafür sechs Werkzeuge und eine analoge Methode. Der [Clickdummy](prototype/todos/README.md) prüft folgenden Entwurf.

- Im zweiten Entwurf öffnete die Seite den Tagesplan. Im aktuellen Entwurf öffnet sie Kanban. „Alle Todos“ erhält die bisherige Gruppierung nach Projektkontext und „Tickets bei dir“.
- Ein Haupt-Todo ist ungeplant oder hat genau einen Zeitraum (Monat, Montag bis Sonntag oder einzelner Tag). Unter-Todos bleiben beim Vorhaben. Ein genauerer Plan ersetzt den gröberen. Die Übersichten zeigen die enthaltenen Zeiträume weiterhin.
- Der Stern setzt eine persönliche Priorität. Innerhalb derselben Priorität lässt sich die Reihenfolge ändern. Diese Variante erweitert die ursprüngliche Annahme „keine Priorität“.
- Ein vergangener Plan ist keine verpasste Frist. Die Übernahme bleibt freiwillig. Ticketstatus und Agentenabläufe bleiben unberührt.

## Historische Annahmen der Discovery vom 14.12.2026

Herleitung im [Dossier](../../docs/research/feature-research/todos/dossier.md). Empfehlung der Discovery: `research-more`. Die Punkte sind Hypothesen für den Clickdummy ([01](issues/01-clickdummy-todos.md)) und die Experimente EXP-02 und EXP-05; nummerierte Entscheidungen erst danach.

- **Objekt:** Todo mit Titel, erledigt, Reihenfolge, optional einem Eltern-Todo (eine Ebene, „Unter-Todo“) und höchstens einer Verknüpfung auf ein Epic, ein Feature oder ein Ticket. Keine Fälligkeit, keine Priorität, kein Zustand „wartet“.
- **Ablage:** lokal im Nutzerdatenordner, Schlüssel ist der Hauptordner der Umgebung, damit Worktree-Fenster dieselbe Liste sehen (Vorbild `inbox-root.ts`). Agenten lesen und schreiben Todos nicht.
- **Verknüpfung:** gespeichert mit Ziel und letztem Titel, beim Anzeigen aufgelöst; Zustandswörter archiviert, eingestellt, fehlt. Nie still entfernt.
- **Ort:** Ansichtszeile „Todos“ im Reiter Work mit neutraler Zahl; Abschnitt „Todos“ in den Ticket-Details; neutrale Zahl im Board-Kopf. Nichts zählt in „braucht dich“, kein Amber.
- **Reshape-Kandidat:** Die Seite zeigt neben eigenen Todos die Tickets, die auf dich warten (`ready-for-human`), nur lesend.
- **Erfassen:** Befehl „Neues Todo …“ im Register (damit in der App-Suche), Kürzel, Plus der Ansichtszeile, Kontextmenü an Ticket, Feature und Epic; Verknüpfung aus dem Kontext vorbelegt.
- **Später/nicht:** Todos an der Epic-Karte, mehr Ebenen, „In Ticket umwandeln“ später; Fälligkeiten, Erinnerungen, Benachrichtigungen nicht.

## Pläne

- [Persönliche Todos umsetzen](specs/umsetzung.md) · Q01–Q24, Tickets 02–35

- Discovery-Research: [docs/research/feature-research/todos/](../../docs/research/feature-research/todos/dossier.md)

## Tickets

[issues/](issues/)

<!-- feature-discovery-research:start ITER-01 -->
## Discovery research (ITER-01, 2026-12-14)

**Recommendation:** research-more — **confidence:** medium

Belegt sind bisher nur Übergaben von Agenten an den Menschen (`ready-for-human`), verstreut über viele Tickets und von Hand in Sammeltickets gebündelt, bei einem Nutzer in einem Repository. Für eigene Folgeaufgaben ohne Ticketbezug, das Kernproblem der Todo-Liste, gibt es keinen Beleg, und ob Folgeaufgaben verloren gehen, ist unbekannt. Eine Woche Tagebuch mit Interviews und ein Clickdummy-Vergleich entscheiden, ob eine kombinierte Seite (eigene Todos plus wartende Tickets), eine reine Sicht „Bei dir“ oder nichts davon gebaut wird.

**Key findings** (three to five)
- [inference] Die 42 `ready-for-human`-Tickets sind Übergaben des Agenten-Ablaufs, kein selbst gewählter Umweg des Nutzers (F-096)
- [unknown] Eigene Merkposten ohne Ticketbezug sind weder öffentlich noch im Projekt belegt (F-005)
- [inference] Die Schritte standen über zehn Tickets verteilt und wurden je Plattform in Sammeltickets gebündelt; das deutet auf fehlenden Überblick (F-089)
- [observation] Der Backlog ist mit einem zweiten Mitwirkenden geteilt, Schritte sind namentlich zugewiesen (F-097)
- [inference] Verknüpfungen auf Tickets und Features brechen bei Umbenennen außerhalb der App; ein Worktree braucht den Schlüssel des Hauptordners (F-040, F-075)

**Riskiest assumptions and proposed experiments**
- Eigene Folgeaufgaben ohne Ticketbezug entstehen beim Nutzer selbst (A-12, A-29) → EXP-01: Tagebuch und Interviews, mindestens 5 solche Einträge in einer Woche, ein berichteter Verlust, 3 von 5 Externen
- Ticketbezogene Schritte brauchen eine Sammelsicht (A-02, A-11) → EXP-02: Clickdummy, mindestens 3 von 5 ziehen eine Sammelsicht dem Ticketkommentar vor
- Verknüpfungen überstehen Umbenennen (A-28) → EXP-03: Spike, 9 von 10 echten Umbenennungen richtig, keine falsch

**Proposed first slice:** keine; bedingte Form (kombinierte Seite „Todos“) siehe Dossier

Story proposals and experiments are proposals and require product-owner review.

Full dossier: docs/research/feature-research/todos/dossier.md
<!-- feature-discovery-research:end -->
