/**
 * Warum ein Kindprozess nicht lief, für die Adapter, die Befehle starten
 * (`git` in adapters/platform/git-launch.ts, die Vorbereitung eines
 * Worktrees in adapters/setup-shell/): Fehlt die Datei (`ENOENT`), `missing`,
 * sonst `failed`.
 */
export function spawnFailure(error: { code?: string | undefined }): 'missing' | 'failed' {
  return error.code === 'ENOENT' ? 'missing' : 'failed'
}
