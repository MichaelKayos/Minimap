import type { ProviderInstance } from '@src/main/ports/provider-instance'
import type { TerminalOptions } from '@src/shared/sessions/provider-offer'
import type { AbsolutePath } from '@src/shared/brands'

/** Lokale CLI ohne Anmeldung, Hintergrundauftrag oder Verlauf. */
export function directProvider(available: boolean, model?: string) {
  const models = model ? [{ id: model, efforts: ['low'], defaultEffort: 'low' }] : []
  return {
    instanceId: 'local',
    terminal: {
      strategy: 'direct',
      async availability() {
        return available ? { value: { models } } : { reason: 'unavailable' }
      },
      async launch(_cwd: AbsolutePath, options: TerminalOptions) {
        if (!available) return { reason: 'unavailable' }
        if (options.model && options.model !== model) return { reason: 'invalid' }
        if (options.effort && (!options.model || options.effort !== 'low')) return { reason: 'invalid' }
        const args = options.model ? ['--model', options.model] : []
        if (options.effort) args.push('--effort', options.effort)
        return { value: { file: 'local-cli', args, env: {}, startMarker: null } }
      }
    }
  } satisfies ProviderInstance
}
