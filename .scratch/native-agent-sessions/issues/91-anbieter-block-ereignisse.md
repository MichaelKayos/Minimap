# 91: Anbieter erzeugen Block-Ereignisse

**What to build:** Leite aus den Ausgaben von Claude, Codex und Ollama Block-Ereignisse (Code, Daten, Mathe, Diagramm, Medien) ab, damit der native Chat sie zeigt.

**Type:** task

**Blocked by:** 46, 48, 49

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Die Kriterien zu Block-Ereignissen in den Tickets 46, 48 und 49 bleiben offen. Kein Adapter unter `src/main` erzeugt `kind: 'block'` (`src/shared/sessions/native-session.ts`, Zeile 99); die Blöcke erscheinen nur in Tests.

## Was zu bauen ist

Je Anbieter ein reiner Übersetzer von der Ausgabe in Block-Ereignisse: Codeblöcke, Tabellen und Daten, Formeln, Diagramme und Medien. Unbekannte oder zu große Blöcke bleiben Text.

## Abnahmekriterien

- [ ] Claude-, Codex- und Ollama-Adapter erzeugen `kind: 'block'` aus ihren Ausgaben; je Blockart (Code, Daten, Mathe, Diagramm, Medien) gibt es einen Test mit einer aufgezeichneten Ausgabe.
- [ ] Ein Block, der mitten im Strom abbricht, wird beim Ende des Laufs als Text abgeschlossen; Test.
- [ ] Unbekannte Blockarten, ungültige Daten und Überschreitung der Größengrenze fallen auf Text zurück, ohne Fehler; Test.
- [ ] Block-Ereignisse kommen aus dem Journal bei einem Neustart unverändert zurück.
- [ ] Ein E2E-Test mit Fake-Anbieter zeigt mindestens einen Code- und einen Datenblock im nativen Chat.

## Comments
