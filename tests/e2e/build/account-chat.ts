import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { AppParts } from '../../../src/main/app/app-parts'
import { SIGNED_OUT } from '../../fakes/claude-login'
import { fakeNativeProvider } from '../../fakes/native-agent-provider'
import { fixtureRoot } from '../../fakes/platform'

/**
 * Der Chat von Claude je Konto (`MINIMAP_E2E_KONTEN=1`, mehrere-konten/08): Jede Antwort nennt den Ordner des Kontos.
 * Angemeldet ist es wie bei der Ersatz-CLI, solange `SIGNED_OUT` nicht in seinem Ordner liegt.
 */
export const accountChat: NonNullable<AppParts['native']['claude']> = (_owners, _environment, turns) => {
  const folder = turns?.account?.folder ?? join(fixtureRoot, 'claude')
  const provider = fakeNativeProvider('complete', turns?.account?.id ?? 'claude', (_input, finish) =>
    finish('Antwort aus ' + basename(folder))
  )
  return {
    ...provider,
    async connection() {
      if (existsSync(join(folder, SIGNED_OUT)))
        return { state: 'sign-in-required', subscription: false, reason: 'signed-out' }
      return provider.connection()
    },
    dispose() {}
  }
}
