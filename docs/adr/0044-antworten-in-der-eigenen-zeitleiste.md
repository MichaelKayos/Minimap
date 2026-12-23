# Antworten in der eigenen Zeitleiste statt in TanStack AI

Entschieden am 20. Dezember 2026 mit Ticket [native-agent-sessions/57](../../.scratch/native-agent-sessions/issues/57-teilemodell-ohne-tanstack.md), nach der [Recherche zu AI Elements Vue und vue-llm](../../.scratch/native-agent-sessions/research/2026-12-20-ai-elements-vue-und-vue-llm.md) (Empfehlung 3). Löst die Wahl von `@tanstack/ai-vue` als Anzeigeclient aus Ticket [native-agent-sessions/06](../../.scratch/native-agent-sessions/issues/06-nativen-chat-im-session-feld-anzeigen.md) ab. Ergänzt [ADR 0019](0019-ein-vertrag-fuer-agent-provider.md).

**Anlass.** Ticket 06 hat `useChat` aus `@tanstack/ai-vue` als Client der Anzeige gewählt: Validierte Minimap-Ereignisse gingen über eine eigene Verbindung in den Client, der die Nachrichten hielt. Im Lauf der Zeit ist alles andere in die eigene Zeitleiste gewandert (`NativeRow`, `createTimeline`): Werkzeuge, Inhaltsblöcke, Freigaben, Überlegungen und Läufe. `useChat` hängte zuletzt nur noch Textfragmente an und reichte einen Fehler weiter, der nie gesetzt wurde. So gab es zwei Quellen für eine Antwort: die Zeile in der Zeitleiste und daneben ihren Text in `texts`, asynchron aus dem Client gelesen. Ob eine Antwort noch läuft, leitete der Verlauf aus der Stellung der Zeile ab. Für die Anbieterseite hatte ADR 0019 TanStack AI schon verworfen; Doku und ESLint nannten trotzdem einen Adapter `src/main/adapters/tanstack-ai/`, den es nie gab.

**Entscheidung.**

- Eine Antwort ist eine Zeile der eigenen Zeitleiste und trägt ihren Text und ihren Zustand `streaming | done` selbst. Das Modell dazu steht als Valibot-Schema in `src/shared/sessions/native-answer.ts`, wie die Teile einer Nachricht im AI SDK (`UIMessage.parts`) und in vue-llm (`types.ts`), aber mit eigenen Typen.
- Ein Textfragment ersetzt die offene Antwortzeile durch eine neue mit längerem Text; jedes andere Ereignis, das die Antwort beendet, setzt sie auf `done`. Zeilen werden ersetzt, nie verändert, damit die Anzeigepause ihren Stand behält.
- `@tanstack/ai` und `@tanstack/ai-vue` entfallen als Abhängigkeit. Eine ESLint-Regel hält TanStack AI aus dem ganzen Code.

**Warum.**

- Eine Wahrheit statt zwei: Suche, Abzweigung, Übergabe, Lesepunkt, Folgen ans Ende und das Speichern der Antwort lesen dieselbe Zeile, die der Verlauf zeigt. Der Text kommt im selben Schritt wie das Ereignis, nicht eine Mikroaufgabe später.
- `useChat` leistete nichts, was die Zeitleiste nicht schon kann. Sein Modell (Nachrichten mit Rollen, Werkzeugaufrufe im Client) passt nicht zu Läufen, deren Zustand der Hauptprozess bestimmt.
- Eine Abhängigkeit weniger, samt ihrer Transitiven (`@ag-ui/core`, `partial-json`, `fast-json-patch` und andere).

**Verworfen.**

- **`useChat` behalten und nur den Text daraus lesen:** hält die zweite Quelle und den asynchronen Abstand zwischen Zeile und Text.
- **AI Elements Vue oder vue-llm übernehmen:** brächte eine dritte Schicht für den Chatzustand mit eigenem Typmodell, Tailwind und festen englischen Texten (siehe Recherche).

**Folgen.**

- `useNativeStream` liefert nur noch `rows`, `reset` und `append`; `texts` entfällt in allen Komponenten und Modulen des nativen Chats.
- Der Verlauf setzt eine Antwort als laufend, solange ihre Zeile `streaming` ist und die Session nicht frei ist.
- Wer TanStack AI wieder einführen will, braucht ein neues ADR.
