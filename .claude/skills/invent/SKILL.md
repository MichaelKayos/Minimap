---
name: invent
description: Findet und beseitigt Lücken im Arbeitsablauf einer Minimap-Umgebung. Prüft zuerst vorhandene Funktionen, Einstellungen und Werkzeuge. Wählt bei Bedarf einen wiederverwendbaren Skill, ein Skript oder eine lokale Minimap-Erweiterung. Für /invent, fehlende Werkzeuge und wiederkehrende Blockaden in einem Projekt.
---

# Eine Lücke in der Umgebung schließen

Arbeite im geöffneten Projekt. Nutze `$ARGUMENTS`, die aktuelle Aufgabe und mitgegebene Dateien. Bei einem reinen Beratungsauftrag bleibe bei Recherche und Empfehlung.

## Mit /improve klären, was gebraucht wird

Nutze vor der Werkzeugwahl [den Skill /improve](../improve/SKILL.md) im Modus „Zielklärung für /invent“. Führe seine Schritte hier aus. Übernimm eine bereits vorliegende Entscheidungsvorlage und ergänze nur fehlende Punkte. Kläre am konkreten Beispiel, für wen die Erfindung welchen Schritt verbessern soll und woran der Nutzer den Erfolg erkennt. Gleiche den Wunsch mit dem Backlog ab. Wenn eine Antwort die Lösung verändern würde, stelle die wichtigste offene Frage und warte. Sonst fahre direkt fort.

Verwende Ziel, Grenzen und Belege aus dieser Klärung für die folgende Recherche. Wiederhole keine bereits erledigte Suche. Ist der Wunsch durch einen vorhandenen Weg erfüllt, demonstriere ihn am Beispiel. Ein vorgeschlagenes Plugin allein ist kein Grund, Code zu schreiben.

## Erst den einfachsten Weg prüfen

1. Beschreibe an einem Beispiel den Auslöser, den heutigen Ablauf und das beobachtbare Ziel. Stelle den Fehler möglichst lesend nach. Unterscheide fehlende Funktion, falsche Einrichtung, Produktfehler und fehlende Berechtigung. Eine Freigabe, eine absichtlich gesetzte Sperre oder einen laufenden Schreibzugriff darfst du nicht umgehen.
2. Lies die vorhandenen Projektregeln und `ENVIRONMENT.md`. Folge den dort angegebenen Pfaden. Suche unter deutschen und englischen Begriffen nach der Handlung und nach dem betroffenen Objekt. Prüfe passende Aktionen, Einstellungen, installierte Erweiterungen und die in **dieser Session** verfügbaren Werkzeuge. Unterscheide dokumentierte, installierte und tatsächlich nutzbare Funktionen.
3. Suche im Projekt nach Vorarbeiten. Nutze die Übersicht unten, die Skripte in `package.json`, vorhandene Tests, Tickets und Entscheidungen. Prüfe auch, ob zwei bestehende Schritte zusammen das Ziel erfüllen. Bei offenen Fragen zu externen Werkzeugen prüfe die zur installierten Version passende Originaldokumentation. Verwende für externe Suchen nur allgemeine Begriffe ohne private Projektdaten.
4. Probiere den einfachsten aussichtsreichen Weg am Ausgangsfall. Halte vor eigener Implementierung kurz fest, was du geprüft hast, wo der Beleg steht und welche konkrete Lücke bleibt. Reicht ein vorhandenes Mittel, wende es im erlaubten Umfang an, verifiziere das Ergebnis und beende die Aufgabe. Lege dann auch kein Gerüst an.

Für die einmalige Frage „Wie viele Tickets sind offen?“ prüfe die Filteransicht oder ein verfügbares Ticket-Werkzeug. Braucht der Agent das Ergebnis bei jedem Lauf als Datei, prüfe einen vorhandenen Export. Für eine dauerhaft sichtbare Zählung in Minimap prüfe vorhandene Erweiterungen und die mitgelieferte Beispiel-Erweiterung „Ticket-Zähler“.

## Wo die Lösung hingehört

Wähle die kleinste passende Änderung. Erweitere den bestehenden Eigentümer einer Funktion, wenn er die Lücke abdeckt. Prüfe vor dem Anlegen die Konventionen der konkreten Umgebung. Die folgenden Pfade beschreiben das Minimap-Projekt.

| Bedarf | Zuerst prüfen | Ablage bei wiederkehrendem Bedarf |
| --- | --- | --- |
| Ein Agent soll eine bekannte Anleitung finden | Projektregeln, vorhandene Skills und Rezepte | `.claude/skills/<name>/SKILL.md`, nur dafür benötigte Hilfen daneben |
| Eine Session soll mit passendem Kontext beginnen | Eingebaute und lokale Vorlagen, `docs/agents/issue-tracker.md` | `.minimap/templates/<id>.md` mit passenden Einstiegen |
| Ein Ablauf braucht mehrere Schritte, Auslöser oder menschliche Freigaben | Workflow-Bibliothek und `docs/workflows.md` | Über den Workflow-Editor in `.minimap/workflows/`. Board-Spalten und Epics liegen in `.minimap/workflow.json` |
| Ein reproduzierbarer Befehl für Menschen und Agenten | Bestehende CLI, npm-Skripte, `scripts/dev/` und `scripts/lib/` | Einstieg in `scripts/dev/<name>.mjs`, gemeinsam genutzte Logik in `scripts/lib/`, bei Bedarf ein npm-Befehl |
| Projektbezogene Funktion in Minimap, etwa Befehl, Seite, Einstellung oder Reaktion auf ein Ereignis | Vorhandene Erweiterungen und öffentliche API | `.minimap/extensions/<id>/` nach [Erweiterung bauen](extension.md) |
| Defekt in Minimap oder fehlende öffentliche API | Bestehendes Ticket und zuständiges Modul, `docs/architecture.md` | Im Minimap-Quellprojekt einen reproduzierbaren Fehler festhalten oder den beauftragten Fix mit Test umsetzen. Für eine ausdrücklich gewünschte Kern-Erweiterung gilt `docs/howto/neue-kern-erweiterung.md` |

Ein Projekt, das mit Minimap geöffnet wurde, kann eine andere Struktur und andere Sprachen haben. Nutze dort die vorhandenen Paket-, Skript- und Testverzeichnisse. Eine lokale Erweiterung soll ohne Checkout des Minimap-Quellcodes nutzbar sein.

## Umsetzen und nachweisen

- Behebe den konkreten Fall im erteilten Umfang. Wenn der Weg eine neue externe Veröffentlichung, eine Änderung für alle Projekte oder zusätzliche Rechte erfordert, kläre das separat. Lass Claude-Code-Konfiguration, Hooks und laufende Sessions unangetastet.
- Gib wiederverwendbaren Befehlen einen eindeutigen Aufruf, verständliche Fehler und eine dokumentierte Wirkung. Prüfe die Eingaben vor dem Schreiben und einen zweiten Aufruf auf doppelte oder verlorene Daten. Trenne persönliche Einstellungen, Geheimnisse und generierte Dateien vom geteilten Quellcode.
- Teste den Ausgangsfall und einen relevanten Fehlerfall mit isolierten Daten. Prüfe bei einer Erweiterung auch Aktivierung, Wirkung und Deaktivierung im vorgesehenen Projekt. Führe die passenden Projektprüfungen aus.
- Zeige zum Schluss, welcher einfachere Weg geprüft wurde, wo die Lösung liegt, wie der nächste Agent sie aufruft und wie sie sich zurücknehmen lässt. Nenne ungeprüfte Schritte und verbleibende Blockaden konkret. Wenn eine fachliche Entscheidung fehlt, formuliere die offene Frage für `/idea`, sofern verfügbar.
