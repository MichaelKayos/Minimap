/** The model's reasoning in the native chat (native-agent-sessions/56): state as a word, then the duration. */
export const nativeReasoning = {
  running: 'thinking',
  done: (duration: string) => 'Thought · ' + duration,
  interrupted: (duration: string) => 'Thinking interrupted · ' + duration
}
