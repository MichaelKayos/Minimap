import { samePath, type PathPlatform } from '../../shared/path-containment'
import type { AbsolutePath } from '../../shared/brands'

/** Wo die Sandboxes eines Profils liegen und wie es in ihren Markierungen heißt. */
export interface SandboxPlace {
  root: AbsolutePath
  profile: string
}

/**
 * Das Standardprofil nimmt den Ordner des Systems, jedes andere (`--user-data-dir`, Entwicklung, E2E) einen eigenen in
 * seinem Nutzerdatenordner. Die Kennung ist kurz und stabil und verrät den Pfad nicht.
 */
export function sandboxPlace(
  appFiles: { file(...parts: string[]): AbsolutePath },
  standard: { userData: AbsolutePath; sandboxes: AbsolutePath },
  platform: PathPlatform,
  sha256OfText: (text: string) => string
): SandboxPlace {
  const userData = appFiles.file()
  const isStandard = samePath(standard.userData, userData, platform)
  // Windows unterscheidet Groß und Klein nicht: derselbe Ordner, dieselbe Kennung.
  const folded = platform === 'win32' ? userData.toLowerCase() : userData
  return {
    root: isStandard ? standard.sandboxes : appFiles.file('Sandboxes'),
    profile: sha256OfText(folded).slice(0, 16)
  }
}
