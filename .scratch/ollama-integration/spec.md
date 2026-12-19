---
title: "Ollama Integration"
description: "Lokale Modelle über Ollama als eigener Anbieter: Minimap führt die Agentenschleife selbst und bietet später eigene Werkzeuge für lokale KI."
---

# Ollama Integration

## Ziel

Ollama wird ein eigener **Agentenanbieter** neben Claude Code, Gemini und Codex. Anders als diese ist Ollama keine Agentenlaufzeit, sondern ein lokaler Modellserver. Die Agentenschleife, also Modellaufruf, Werkzeugaufrufe, Freigaben und Verlauf, stellt deshalb Minimap selbst bereit. So kann Minimap später Werkzeuge anbieten, die gezielt für lokale KI gedacht sind, statt nur eine fremde CLI zu starten.

Entscheidung und Abgrenzung zu Q1 der [Agent Providers](../agent-providers/spec.md): [ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md).

## Nutzer

Entwicklerinnen und Entwickler, die mit lokalen Modellen arbeiten wollen, ohne Cloud-Konto, offline oder weil Daten den Rechner nicht verlassen sollen. Ollama installieren, starten und Modelle laden ist Sache des Nutzers, wie bei den anderen Anbietern die Anmeldung.

## Festgelegt

- **Eigener Anbieter** mit eigener ID `ollama`, kein Profil von Claude Code oder Codex (ADR 0029).
- **Minimap führt die Schleife** im Hauptprozess gegen die HTTP-API von Ollama. Kein zusätzlicher Daemon (ADR 0024), keine fremde Agenten-CLI dazwischen.
- **Zurückhaltend gegenüber Ollama:** Minimap lädt, löscht oder ändert keine Modelle und keine Ollama-Konfiguration ohne ausdrücklichen Klick. Die Verfügbarkeitsprobe löst keine Modellanfrage aus.
- **Gemeinsamer Vertrag:** Der Adapter erfüllt `ProviderInstance` und die Konformitätsprüfung ([Rezept](../../docs/howto/agent-provider.md)); die Auswahl in der Oberfläche kommt ohne eigene Verzweigung aus.

## Entschieden im Grilling vom 19. Dezember 2026

- **G1 · Session-Art:** nur nativer Chat. Kein Terminal, weil es keine Agenten-CLI gibt. Agent-Inbox und Autopilot (`AgentTurns`) folgen später in einem eigenen Ticket.
- **G2 · Werkzeuge der ersten Fassung:** Datei lesen, Ordner auflisten, suchen (ripgrep), Datei schreiben und bearbeiten. Die Shell kommt in einem eigenen Folgeticket, weil sie sich ohne Sandbox nicht auf einen Ordner begrenzen lässt.
- **G3 · Freigaben:** Lesen und Suchen laufen ohne Rückfrage. Jedes Schreiben und Bearbeiten fragt mit Diff. Neu im gemeinsamen Freigabeweg ist „Für diese Session erlauben“; Codex und Claude bekommen die Option mit.
- **G4 · Arbeitsordner als harte Grenze:** Jedes Werkzeug arbeitet nur im Arbeitsordner der Session (Umgebung oder Worktree). Pfade außerhalb, auch über Symlinks, weist es mit geschlossenem Grund ab. Pfade werden vor jedem Aufruf aufgelöst.
- **G5 · Host:** nur der lokale Server `127.0.0.1`, Port einstellbar. Entfernte Hosts brauchen eine eigene Entscheidung mit sichtbarer Kennzeichnung „entfernt“.
- **G6 · Modelle ohne Werkzeuge:** erscheinen in der Auswahl mit „Nur Chat“ und starten eine Session ohne Werkzeuge; die Session zeigt das als Wort.
- **G7 · Kontext:** Minimap setzt `num_ctx` selbst, Vorgabe 8192, je Modell in den Einstellungen änderbar, und zeigt die Füllung. Bei Überlauf endet der Lauf mit dem Grund „Kontext voll“ und bietet eine neue Session an. Keine automatische Verdichtung in der ersten Fassung.
- **G8 · Lokale KI-Werkzeuge:** eigene Werkzeuge, auf kleine Modelle zugeschnitten (knappe Ausgaben, Ausschnitte statt ganzer Dateien, strukturierte Suche), und Werkzeuge aus MCP-Servern. Die Schleife bekommt dafür ein Werkzeugregister mit geschlossener Menge von Quellen. Funktionen ohne Chat (Embeddings, Index, Zusammenfassungen) sind eigene Features, die den Adapter nutzen.
- **G9 · Name:** „Ollama“ in Auswahl und Badge, neutrales Symbol statt des Logos.

- **G10 · Speicherung:** Der Adapter hält den vollen Modellkontext (Nachrichten, Werkzeugaufrufe, ungekürzte Ergebnisse) in einer eigenen Datei je Gespräch unter den App-Daten (`ollama/<threadId>.json`). Der Port bleibt unverändert; Löschen der Session löscht die Datei.
- **G11 · Konto:** festes Konto „local“; ist der Server nicht erreichbar, `unavailable` mit Grund. Anmelden und Abmelden tun nichts.
- **G12 · MCP-Quellen:** erste Fassung nur Minimaps eigene Werkzeuge (Erweiterungen, Studio, Inbox-Mail) direkt im Prozess. Eigene MCP-Server aus den Einstellungen (je Ordner oder für alle, stdio und HTTP) über einen neuen MCP-Client in einem eigenen Ticket nach der Kernschleife. Kein Lesen von `.mcp.json`.
- **G13 · Freigabe fremder MCP-Werkzeuge:** jeder Aufruf fragt, „Für diese Session erlauben“ je Werkzeug. `readOnlyHint` des Servers zählt nicht.
- **G14 · Werkzeugformen:** `read_file(path, offset?, limit?)` mit 200 Zeilen und Zeilennummern, `list_dir(path)` eine Ebene mit `.gitignore`, `search(pattern, path?)` höchstens 50 Treffer mit Datei und Zeile, `edit_file(path, old, new)` mit genau einem Vorkommen von `old`, `write_file(path, content)` nur für neue Dateien. Fehler gehen als geschlossener Grund ans Modell zurück.
- **G15 · Dauer der Erlaubnis:** je Werkzeug bis zum Schließen der Session, nie gespeichert, als Wort sichtbar („Bearbeiten erlaubt“).
- **G16 · Unterbrechen:** beendet den Stream, offene Freigaben gelten als abgelehnt, bisheriger Text bleibt als „unterbrochen“. Ein begonnenes Werkzeug endet noch; Schreiben über temporäre Datei, nie halb.
- **G17 · Systemprompt:** kurzer eingebauter Prompt (Werkzeuge, Arbeitsordner, Sprache) plus `AGENTS.md` des Projekts, falls vorhanden; kein `CLAUDE.md`. In den Session-Details sichtbar.
- **G18 · Speicherschutz:** Bricht der Server während eines Laufs weg, wiederholt Minimap nichts und zeigt „Ollama abgestürzt (vermutlich zu wenig Speicher)“. `keep_alive` bleibt bei der Vorgabe; mehrere Ollama-Sessions sind erlaubt.
- **G19 · Fehlende Modelle:** Der Startdialog nennt „Keine Modelle“ oder „Kein Modell mit Werkzeugen“ als Wort mit kopierbarem `ollama pull qwen3:1.7b`. Kein Laden aus der App in der ersten Fassung.
- **G20 · Denken:** Schalter „Denken“ im Startdialog für Modelle mit `thinking`, aus als Vorgabe; Denkschritte eingeklappt im Chat.
- **G21 · Verbrauch:** Tokens je Lauf (Prompt, Ausgabe) und Füllung des Kontexts; Kosten als „lokal“ ohne Preis. In den Summen je Ticket zählen Tokens, kein Betrag.
- **G22 · Fortsetzen und Modell:** Sessions lassen sich nach einem Neustart aus dem eigenen Kontext fortsetzen. Das Modell ist je Session fest; ein anderes Modell heißt neue Session, später über die Übergabe zwischen Anbietern.
- **G23 · Einstellungen:** Eintrag unter Einstellungen → Anbieter mit Zustand als Wort und Version, Port, Standardmodell und Kontextgröße je Modell. Port und Kontext nur „Für alle Ordner“, das Standardmodell auch „Für diesen Ordner“.
- **G24 · Tests:** Ein Ollama-Fake unter `tests/fakes/` spielt bereinigte Aufzeichnungen aus `fixtures/ollama/` ab, für Unit-, Konformitäts- und E2E-Tests. Echtes Ollama nur in einer manuellen oder nächtlichen Prüfung.
- **G25 · Plattformen:** macOS und Windows werden in Ticket 01 erforscht, bevor Ticket 04 gebaut wird. Abnahme nur nach Prüfung auf allen drei Systemen.
- **G26 · Ticketschnitt:** siehe [Tickets](#tickets). 03 vor 08; 05 und 07 können sofort beginnen.
- **G27 · Schrittgrenze:** Ein Lauf endet nach 25 Werkzeugaufrufen mit dem Wort „Schrittgrenze erreicht“; eine neue Nachricht setzt fort. Später in den Einstellungen änderbar (Ebene M aus laufgrenzen, Draft-PR #115).
- **G28 · Bezug zum Agent Harness (Draft-PR #115):** Ollama ist dort Ebene M und die Ausnahme zu Leitidee 1 (ADR 0029). Das Werkzeugregister gilt nur für die eigene Schleife und nimmt die offene Frage aus agentenwerkzeuge/03 (ein Register für alle Server) nicht vorweg. Für fremde Werkzeuge gilt dessen Regel: Das wirksame Recht ist die Schnittmenge aus Werkzeug und Session, nie mehr, als die Session schon darf.

## Clickdummy

Abgenommen am 19. Dezember 2026 in Runde 1: [Clickdummy und Hash-Links](prototype/ollama/README.md). Die dort unter „Abweichungen zur App“ genannten Punkte lösen die Tickets 04, 06 und 07.

## Tickets

[issues/](issues/)
