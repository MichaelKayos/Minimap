// Ob der Nachtlauf etwas zu prüfen hat (testarchitektur/105): nur, wenn der Stand von `main` noch keinen grünen Nachtlauf hat.
// Ein roter oder abgebrochener Lauf zählt nicht als erledigt; er läuft in der nächsten Nacht wieder.

/**
 * @param {string} event Auslöser des Laufs (`github.event_name`); nur ein geplanter Lauf darf ausfallen
 * @param {string} sha der Stand, den der Lauf prüfen würde
 * @param {readonly { head_sha?: unknown, event?: unknown, conclusion?: unknown }[]} runs frühere Läufe des Workflows
 */
export function nightlyNeeded(event, sha, runs) {
  if (event !== 'schedule') return true
  return !runs.some((run) => run.event === 'schedule' && run.conclusion === 'success' && run.head_sha === sha)
}
