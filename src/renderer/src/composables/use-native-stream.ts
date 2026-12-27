import { shallowReactive } from 'vue'
import type { InferOutput } from 'valibot'
import type { conversation } from '../../../shared/contract/native'
import type { NativeEvent } from '../../../shared/sessions/native-session'

import { createTimeline, type NativeRow } from '../sessions/native-timeline'
import { createAnswerPlacement } from '../sessions/native-answer-timeline'

/**
 * Die Zeitleiste einer nativen Session aus ihren Ereignissen, live (`append`) und aus dem Journal (`reset`). Sie ist
 * die einzige Quelle des Verlaufs: Eine Antwort trägt ihren Text und ihren Zustand in der Zeile (ADR 0044).
 */
export function useNativeStream() {
  const rows = shallowReactive<NativeRow[]>([])
  const timeline = createTimeline(rows)
  const answers = createAnswerPlacement(rows)
  function append(event: NativeEvent) {
    // Kontext und Tokens stehen unter dem Eingabefeld (ollama-integration/08); die Tokens hält `use-native-conversation`.
    if (event.kind === 'context-usage' || event.kind === 'usage') return
    if (event.kind === 'text-delta') {
      // Schließt eine laufende Überlegung; den Text schreibt die Antwort.
      timeline.activity(event)
      answers.write('a' + event.sequence, event.text)
      return
    }
    // Wie beim Wiederöffnen: Nur ein neuer Block beendet die laufende Antwort, eine neue Fassung nicht.
    if (event.kind === 'block') {
      const before = rows.length
      timeline.activity(event)
      if (rows.length > before) answers.end()
      return
    }
    answers.end()
    timeline.activity(event)
  }

  function reset(history: InferOutput<typeof conversation>['history']) {
    rows.length = 0
    timeline.reset()
    answers.reset()
    for (const turn of history) {
      answers.end()
      timeline.reset()
      const start = turn.events.find((event) => event.kind === 'started')
      const id = 'u' + turn.commandId
      rows.push({ id, kind: 'user', text: turn.prompt, references: turn.references ?? [], cwd: start?.config.cwd })
      for (const event of turn.events) {
        timeline.activity(event)
        if (event.kind === 'text-delta') answers.write('a' + event.sequence, event.text)
        // Eine Antwort endet, sobald hinter ihr eine Zeile steht; die letzte bleibt offen, bis der Lauf sie beendet.
        else if (!answers.last()) answers.end()
      }
    }
  }
  return { rows, reset, append }
}
