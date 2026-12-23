/** Lesen im laufenden Gespräch (native-agent-sessions/53): Anzeigepause neben der Unterbrechung, gebündelte Ansagen. */
export const nativeReading = {
  hold: 'Anzeige pausieren',
  resume: 'Anzeige fortsetzen',
  held: 'Anzeige pausiert',
  contributions: (count: number) => (count === 1 ? 'Neuer Beitrag' : `${count} neue Beiträge`)
}
