/**
 * Eine Probe-Nutzer-Erweiterung aus einem Manifest (erweiterungen/25), nur in Tests: Nutzer-Erweiterungen entstehen
 * allein aus `extension.json` über `manifestToPlugin`, nie über `definePlugin`. Ein ungültiges Manifest wirft hier,
 * denn eine Probe muss gültig sein.
 */
import { readManifest } from '@src/shared/extension-api/manifest'
import { manifestToPlugin, type UserPlugin } from '@src/shared/plugins/manifest-to-plugin'

export function userProbe(json: unknown): UserPlugin {
  const read = readManifest(json)
  if ('reason' in read) throw new Error(`user-probe:${read.issues.join(',')}`)
  return manifestToPlugin(read.manifest)
}

/** Ein kleinstes gültiges Manifest mit `id`; `extra` ergänzt Beiträge, Einstellungen, `uses` und Texte. */
export const probeManifest = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  messages: { en: {} },
  ...extra
})
