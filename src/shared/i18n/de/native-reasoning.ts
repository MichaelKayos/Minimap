/** Überlegung des Modells im nativen Chat (native-agent-sessions/56): Stand als Wort, danach die Dauer. */
export const nativeReasoning = {
  running: 'überlegt',
  done: (duration: string) => 'Überlegt · ' + duration,
  interrupted: (duration: string) => 'Überlegung unterbrochen · ' + duration
}
