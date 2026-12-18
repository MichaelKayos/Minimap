/**
 * Was unter „Programm“ der Anbieter nach Prüfen, Wählen oder Zurücksetzen steht
 * (`ProviderExecutable.vue`): der gefundene Pfad mit „Installiert“, sonst ein Wort für den
 * Grund. Abgebrochen oder ohne Pfad bleibt es leer.
 */
import type { InferOutput } from 'valibot'
import type { Messages } from '../../../shared/i18n'
import type { executableReply } from '../../../shared/provider-settings'

type Words = Pick<Messages['providerSettings'], 'installed' | 'incompatible' | 'missing'>

export function executableNote(reply: InferOutput<typeof executableReply>, words: Words): string {
  if ('value' in reply) return reply.value ? `${words.installed} · ${reply.value}` : ''
  if (reply.reason === 'canceled') return ''
  return reply.reason === 'incompatible' ? words.incompatible : words.missing
}
