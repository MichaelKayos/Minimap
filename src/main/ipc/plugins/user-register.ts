/**
 * Das Register der Nutzer-Erweiterungen im Hauptprozess (erweiterungen/19, Frage 4): dieselbe Regel wie im Fenster
 * (`registerPlugins`, erweiterungen/25), über die eine Funktion hier. Der Host startet nur die eingetragenen
 * (`extension-host.ts`); wer nicht eingetragen ist, steht mit Grund (`name-conflict`, `invalid-manifest`) in
 * `user-extensions.list`, im Ereignis `extension.disabled` und in `extension_status`. Menü und Kürzel im Hauptprozess
 * (erweiterungen/28) rufen dieselbe Funktion, statt ein zweites Register zu bauen.
 *
 * Je Instanz (`<id>` der Nutzerdaten, `<id>.<scope>` eines Ordners) gegen den Kern: Zwei Nutzer-Erweiterungen
 * kollidieren nie (ihre Namen sind `<id>.<name>`), dieselbe `id` in den Nutzerdaten und einem Ordner aber schon in
 * einem gemeinsamen Durchlauf. Der Vorrang zwischen ihnen (Q16) ist Sache des Laders.
 */
import type { ExtensionManifest } from '../../../shared/extension-api/manifest'
import { corePlugins } from '../../../shared/plugins'
import type { Plugin } from '../../../shared/plugins/define'
import { manifestToPlugin } from '../../../shared/plugins/manifest-to-plugin'
import { registerPlugins } from '../../../shared/plugins/register'

/** Eine Instanz einer Nutzer-Erweiterung: ihr Schlüssel beim Lader und ihr Manifest. */
interface Instance {
  readonly key: string
  readonly manifest: ExtensionManifest
}

/** Warum eine Instanz nicht eingetragen ist. */
type UnregisteredReason = 'invalid-manifest' | 'name-conflict'

interface UserRegister {
  /** Der Kern und danach die eingetragenen Instanzen, in der Folge der Eingabe (Nutzerdaten → Ordner, Q16). */
  readonly plugins: readonly Plugin[]
  /** Je nicht eingetragener Instanz (`key`) ihr Grund. */
  readonly failed: ReadonlyMap<string, UnregisteredReason>
}

const unregistered = (reason: string): reason is UnregisteredReason =>
  reason === 'invalid-manifest' || reason === 'name-conflict'

/** Trägt die Instanzen gegen den Kern ein; wirft nie. */
export function registerUserExtensions(instances: readonly Instance[]): UserRegister {
  const plugins: Plugin[] = [...corePlugins]
  const failed = new Map<string, UnregisteredReason>()
  for (const { key, manifest } of instances) {
    const register = registerPlugins(corePlugins, [manifestToPlugin(manifest)])
    const reason = register.failed.get(manifest.id)
    if (reason !== undefined && unregistered(reason)) failed.set(key, reason)
    else plugins.push(...register.plugins.slice(corePlugins.length))
  }
  return { plugins, failed }
}
