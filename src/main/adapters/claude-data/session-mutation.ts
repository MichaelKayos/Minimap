/**
 * Ruft das SDK mit `dir` auf (es sucht dann nur im Projektordner, den es aus
 * `dir` ableitet). Fehlt die Session dort, etwa weil sie verlegt wurde und ihr
 * `cwd` nicht mehr zum Ordnernamen passt, folgt genau ein zweiter Aufruf ohne
 * `dir`: Das SDK durchsucht dann alle Projektordner. Andere Fehler gehen
 * unverändert weiter.
 */
export async function inProjectDirOrAnywhere(
  sessionId: string,
  dir: string,
  call: (options: { dir?: string }) => Promise<void>
): Promise<void> {
  try {
    await call({ dir })
  } catch (error) {
    if (!notFoundInProjectDir(error, sessionId, dir)) throw error
    await call({})
  }
}

/**
 * Der Fehler, mit dem das SDK (0.3.332) meldet, dass die Session nicht im
 * Projektordner zu `dir` liegt: `renameSession` wirft ein `Error`,
 * `archiveSession` einen `TelemetrySafeError`, beide mit genau diesem Text.
 */
function notFoundInProjectDir(error: unknown, sessionId: string, dir: string): boolean {
  return error instanceof Error && error.message === `Session ${sessionId} not found in project directory for ${dir}`
}
