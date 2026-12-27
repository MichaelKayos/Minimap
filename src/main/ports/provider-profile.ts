import type { InferOutput } from 'valibot'
import type { FoundChoice } from '../../shared/accounts/project-choice'
import type { AbsolutePath } from '../../shared/brands'
import type { ProviderTarget } from '../../shared/sessions/provider-target'
import type { EnvironmentPolicy } from '../../shared/sessions/provider-policy'
import type { globalPreferences, ProviderPreferences, SavePreferences } from '../../shared/provider-settings'

type Defaults = InferOutput<typeof globalPreferences>
type Saved = { reason: 'storage' } | undefined
export interface ProviderProfile {
  defaults(fallback: () => ProviderTarget): Defaults | undefined
  load(root: AbsolutePath, fallback: () => ProviderTarget): ProviderPreferences | undefined
  save(root: AbsolutePath, input: SavePreferences): Saved
  remember(root: AbsolutePath, target: ProviderTarget): Saved
  /** Ein nicht lesbarer Bestand sperrt alle Ordner, eine defekte Regel nur ihren Bereich. */
  rules(): [string, EnvironmentPolicy | undefined][] | undefined
  /**
   * Die Konten, die an allen genannten Orten gelten (mehrere-konten/18, 21); wie `rules`: unlesbar sperrt alles, ein
   * defekter Eintrag sein Projekt.
   */
  accountChoice(paths: readonly string[]): FoundChoice
}
