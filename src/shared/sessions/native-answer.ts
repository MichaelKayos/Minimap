import * as v from 'valibot'

/**
 * Eine Antwort des Agenten im nativen Chat (native-agent-sessions/57, ADR 0044): ihr Text und ob der Lauf noch an ihr
 * schreibt. Die Zeile der Zeitleiste trägt beides selbst; daneben gibt es keinen zweiten Stand.
 */
export const nativeAnswer = v.object({ text: v.string(), state: v.picklist(['streaming', 'done']) })
