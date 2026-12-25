# 82: Quiz verliert Antworten zu Kennungen wie „constructor“

**What to build:** Heißt in einem Quiz eine Lücke, eine Vorgabe oder eine Aufgabe `constructor` oder `prototype`, verschwindet die Antwort des Nutzers ohne Meldung. Eine richtig ausgefüllte Lücke zählt nach der Abgabe als falsch.

**Type:** bug

**Status:** needs-triage

## Was passiert

Heißt in einem Quiz eine Lücke, eine Vorgabe oder eine Aufgabe `constructor` oder `prototype`, verschwindet die Antwort des Nutzers ohne Meldung. Eine richtig ausgefüllte Lücke zählt nach der Abgabe als falsch.

Der Agent vergibt die Kennungen, der Nutzer sieht sie nicht. In einem Quiz über JavaScript liegen solche Namen nahe.

Ursache: `v.record` von Valibot überspringt die Schlüssel `__proto__`, `prototype` und `constructor` still. `quizValueSchema` in `src/shared/interactions/quiz-run.ts` verliert so den Eintrag einer Lücke oder Zuordnung schon auf dem Weg vom Fenster. Das Schema der Antworten in `src/shared/interactions/quiz-attempt.ts` verliert die ganze Antwort zu einer so benannten Aufgabe, wenn der gespeicherte Versuch wieder gelesen wird. `localIdSchema` lässt diese Kennungen beim Anlegen des Quiz zu (`__proto__` nicht, es beginnt mit `_`). Grilling und Compose weisen sie schon ab.

## Was passieren sollte

Was der Nutzer antwortet, geht nie still verloren. Ein neues Quiz mit einer Kennung, die sich nicht als Schlüssel speichern lässt, weist Minimap beim Anlegen ab und nennt dem Agenten das Feld. Schon gespeicherte Quizze bleiben lesbar und lösbar.

## Schritte zum Nachstellen

1. Ein Quiz mit einem Lückentext anlegen, dessen Lücken `constructor` (richtig: `x`) und `b` (richtig: `y`) heißen.
2. Im Selbsttest beide Lücken richtig ausfüllen und abgeben.
3. Gespeichert ist nur `b`, die Aufgabe gilt als falsch und bringt 0 Punkte.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (vor dem Fix rot) und ist nach dem Fix grün; die Schritte oben zeigen ihn nicht mehr.
  - Prüfung: standard · Test vom Schema der Aktion bis zur Bewertung · manual
- [ ] Für jede Kennung in einem Quiz, die später Schlüssel einer Antwort wird (Aufgaben, Vorgaben, Lücken), gilt beim Anlegen und bei einer neuen Fassung: Entweder kommt jede Antwort dazu unverändert durch Aktion, Speichern, Lesen und Bewertung, oder das Quiz wird mit dem Pfad zum Feld abgewiesen.
  - Prüfung: review · Test über alle Aufgabenarten mit jedem Namen aus `Object.prototype`, dazu `prototype` und eine gewöhnliche Kennung · manual
- [ ] Ein schon gespeichertes Quiz mit einer solchen Kennung öffnet sich weiter, und eine Antwort dazu zählt richtig oder wird mit einer sichtbaren Meldung abgelehnt.
  - Prüfung: review · Test mit einem gespeicherten Quiz und einem laufenden Versuch von `main` · manual
- [ ] Die Beschreibung der Werkzeuge für Agenten nennt die Regel für Kennungen.
  - Prüfung: standard · Inhalt verglichen · manual

## Comments

25.12.2026 · Aus dem Review des Umbaus der Zielarchitektur, dort Befund QUIZ-1 (P1). Der Fehler steckt schon in `main` (nachgestellt auf `b26e44f0d`) und bekommt nach Entscheidung E279 ein eigenes Ticket. Im Umbau (PR #369) ist die Behebung unter dieser Kennung vorgesehen und stand am 25.12.2026 dort noch auf „offen“; vor eigener Arbeit dort nachsehen, damit sie nicht doppelt entsteht. Die Freigabe des Tickets bleibt beim Nutzer.

25.12.2026 · Selbst nachgestellt mit `quizActionSchema`, `applyQuizAction` und `quizAttemptSchema`: Aus `{constructor: "x", b: "y"}` wird `{b: "y"}`, die Aufgabe gilt als falsch. Eine Wahr-Falsch-Aufgabe namens `constructor` verliert ihre Antwort beim Lesen des gespeicherten Versuchs. `toString` geht nicht verloren.
