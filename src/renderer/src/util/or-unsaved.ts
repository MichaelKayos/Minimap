const unsaved = { reason: 'unsaved' } as const

/**
 * Speichern über die Verbindung, nie eine Ausnahme (cli-aufrufe/50): Bricht `write` ab, ist die Antwort `unsaved`,
 * wie bei einer Datei, die sich nicht schreiben lässt. Ein Grund aus dem Hauptprozess bleibt, wie er ist.
 */
export async function orUnsaved<Reply>(write: () => Promise<Reply>): Promise<Reply | typeof unsaved> {
  try {
    return await write()
  } catch {
    return unsaved
  }
}
