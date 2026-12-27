/** Der abgesicherte Modus, wie ihn der Schalter in `cli-calls.json` schreibt: `safe-mode` auf allen seinen Wegen (Q29). */
import { CLAUDE_SAFE_MODE_PATHS } from '@src/shared/cli-calls/safe-mode'
import type { PathOverrides, StoredOverrides } from '@src/shared/cli-calls/types'

export const CLAUDE_SAFE_MODE: PathOverrides = { entries: { 'safe-mode': 'present' } }
export const safeStored: StoredOverrides = (path) => (CLAUDE_SAFE_MODE_PATHS.includes(path) ? CLAUDE_SAFE_MODE : {})
