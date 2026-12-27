/**
 * Ob „Projekt einrichten …“ in einem Ordner laufen darf: Wurzel und Ordner freigegeben und, mit einer
 * Instanz, diese als native Instanz registriert und für die Vorschau erlaubt. Aus `all.ts` gezogen.
 */
import type { ProviderPolicy, ProviderRegistry } from '../../providers'

export function setupPolicy(parts: { providers: ProviderRegistry; policy: ProviderPolicy }) {
  const trusted = (root: string, folder: string) => parts.policy.setup(root) && parts.policy.setup(folder)
  const registered = (id: string) => !!parts.providers.resolve(id)?.native
  return (root: string, folder: string, instanceId?: string) => {
    if (!trusted(root, folder)) return false
    if (instanceId === undefined) return true
    if (!registered(instanceId)) return false
    return parts.policy.allows(root, { instanceId, kind: 'native', preview: true }, folder)
  }
}
