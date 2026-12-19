# Arbeitsstände gehören zum Projekt und überdauern Sessions

16. Dezember 2026 · Für [M15](../../.scratch/native-agent-sessions/specs/m15-entscheidungen.md) beschlossen. Umsetzung und Nachweise stehen aus.

## Anlass

Ein Vorhaben kann über mehrere Arbeitskopien und Anbieter weiterlaufen. Ein Ordnerschlüssel verliert beim Umzug seine Bedeutung. Eine Remote-Adresse würde unabhängige Klone vermischen. Die Lebensdauer eines Chats ist zu kurz für die fachliche Historie.

## Entscheidung

Der Arbeitsstand hat eine eigene Identität im lokalen Projekt. Eindeutig zusammengehörige Worktrees teilen das Projekt. Ereignisse behalten Arbeitskopie, Ausführung, ursprüngliche Zuordnung, Zeitpunkt und Herkunft. Ein späterer Sessionwechsel lenkt sie nicht auf ein neues Ziel um. Bei unsicherer Zuordnung ist eine Nutzerentscheidung erforderlich. [ADR 0024](0024-git-voraussetzung.md) gilt auch für Ordner ohne Repository.

Lebenszyklus, Rolle je Session, Versionswahl und Freigabe bleiben getrennt. Höchstens ein Schreibziel je Session erlaubt mehrere Sessions je Stand. Zusätzliche Quellen verleihen weder Schreibrechte noch Zugriff auf verknüpfte Projekte. Bei Pause ruhen automatische Änderungen. Vorgemerkte Ergebnisse werden erst nach Nutzerentscheidung übernommen. Ein Abschlussvorschlag hat keine Schreibwirkung.

Abschnittsart, stabile Identität, Titel, Darstellung und Rechte sind unabhängig. Der Kurzfortschritt entsteht aus bestätigten Fakten. Das Board bleibt für Ticketzustände und Prüfung maßgeblich.

## Folgen

Gemäß [ADR 0015](0015-hauptprozess-als-duenne-schicht.md) bleiben Zuordnung, Lebenszyklus und Konfliktregeln reine Fachlogik. Der Hauptprozess koordiniert Ein- und Ausgabe über Ports. Ribbon, linke Liste, Haupteditor, Chat und bestehendes rechtes Sidepanel verwenden denselben Bestand. Ein Arbeitsstand ist keine künstliche Agentensession. Der Preis ist die gesonderte Prüfung von Umzügen, entfernten Worktrees und veralteten Dateiverweisen.
