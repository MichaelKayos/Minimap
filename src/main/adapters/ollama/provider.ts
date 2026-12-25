/**
 * Anbieter „Ollama“ (ADR 0029): nativer Chat (G1) und Agenten-Turns der Inbox (agent-inbox/61, `agent-turns.ts`), festes Konto „local“ (G11). Dieses Modul liefert Verbindung,
 * Verfügbarkeit, Modelle und Fähigkeiten; die Gespräche mit der eigenen Schleife stehen in `sessions.ts`
 * (ollama-integration/06). Ohne `chat` (nur Probe) lehnen Öffnen und Start mit `unsupported` ab, und `capabilities`
 * bestätigt keinen Weg.
 */
import * as v from 'valibot'
import type { SessionId } from '../../../shared/brands'
import { targets } from '../../../shared/provider-settings'
import type { NativeCapabilities, NativeConnection } from '../../../shared/sessions/native-provider'
import { accountId, providerId, type NativeReason } from '../../../shared/sessions/native-values'
import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import type { OllamaAvailability } from '../../../shared/sessions/ollama'
import type { NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import type { OllamaApi, OllamaReason } from '../../ports/ollama-api'
import type { ProviderInstance } from '../../ports/provider-instance'
import { ollamaTurns, type OllamaTurnsDeps } from './agent-turns'
import { readModels } from './models'
import type { ConversationDeps } from './conversation'
import { ollamaSessions } from './sessions'
import { OLLAMA_PROFILES, offeredProfiles } from '../../../shared/cli-calls/profiles'

const id = v.parse(providerId, targets.ollama.instanceId)
const local = v.parse(accountId, 'local')

const reasons: Record<OllamaReason, NativeReason> = {
  'server-unreachable': 'offline',
  'server-gone': 'connection-lost',
  timeout: 'timeout',
  canceled: 'canceled',
  'model-missing': 'missing',
  'signed-out': 'signed-out',
  'rate-limited': 'rate-limited',
  rejected: 'failed',
  'invalid-reply': 'invalid-result'
}

/** Der Grund der Ollama-API als Grund einer nativen Session. */
export function nativeReasonOf(reason: OllamaReason): NativeReason {
  return reasons[reason]
}

/** Erst HTTP, dann die Installation (Befund §6). Antwortet ein fremder Dienst, gilt Ollama als nicht bereit. */
async function ollamaAvailability(
  api: Pick<OllamaApi, 'version'>,
  installed: () => Promise<boolean>,
  signal?: AbortSignal
): Promise<OllamaAvailability> {
  const version = await api.version(signal)
  if ('value' in version) return { state: 'ready', version: version.value }
  return (await installed()) ? { state: 'not-running' } : { state: 'not-installed' }
}

function connectionOf(availability: OllamaAvailability): NativeConnection {
  if (availability.state === 'ready') return { state: 'ready', subscription: true, accountId: local }
  if (availability.state === 'not-installed') return { state: 'missing', subscription: false, reason: 'not-installed' }
  return { state: 'unavailable', subscription: false, reason: 'offline' }
}

/**
 * Was die Fähigkeiten bestätigen (G2, G3): Stream, Unterbrechen und Fortsetzen; Werkzeuge nur im Arbeitsordner
 * (G4, im Prozess statt Sandbox, ohne Shell), Dateiänderungen nur mit Einzelfreigabe. Befehle gibt es nicht.
 */
const features: NativeCapabilities['features'] = {
  stream: 'confirmed',
  interrupt: 'confirmed',
  resume: 'confirmed',
  sandbox: 'confirmed',
  'file-approval': 'confirmed',
  diff: 'confirmed',
  output: 'confirmed',
  'command-approval': 'unsupported',
  'workspace-write': 'unsupported',
  bypass: 'unsupported',
  steer: 'unsupported',
  skills: 'unsupported',
  attachments: 'unsupported'
}

interface OllamaDeps {
  api: OllamaApi
  /** Ob Ollama an einem bekannten Ort liegt; nur gefragt, wenn der Server nicht antwortet. */
  installed: () => Promise<boolean>
  /** Kontextdateien, `AGENTS.md`, Werkzeuge und `num_ctx` für die Gespräche; ohne nur die Probe. */
  chat?: Omit<ConversationDeps, 'api' | 'mail'> | undefined
  /** Verläufe und Werkzeuge der Agenten-Turns (agent-inbox/61); ohne sie nimmt Ollama keine Aufträge der Inbox. */
  turns?: Omit<OllamaTurnsDeps, 'api'> | undefined
}

export function ollamaProvider({ api, installed, chat, turns }: OllamaDeps) {
  const availability = (signal?: AbortSignal) => ollamaAvailability(api, installed, signal)
  const models = (signal?: AbortSignal) => readModels(api, signal)
  // Anmelden und Abmelden tun nichts und liefern nur den Zustand (G11).
  const connection = async () => connectionOf(await availability())
  const unsupported = async () => ({ reason: 'unsupported' }) as const
  async function capabilities(): Promise<NativeReply<NativeCapabilities>> {
    const state = await availability()
    if (state.state !== 'ready') return { reason: state.state === 'not-installed' ? 'not-installed' : 'offline' }
    const found = await models()
    if ('reason' in found) return { reason: nativeReasonOf(found.reason) }
    if (!chat) {
      const listed = found.value.map((model) => ({ id: model.name, efforts: [], defaultEffort: null }))
      return { value: { version: state.version, models: listed, profiles: [], features: {} } }
    }
    // „Denken“ (G20) als Aufwand `high`, nur bei Modellen, die mit und ohne können; aus ist die Vorgabe.
    const listed = found.value.map((model) => ({
      id: model.name,
      efforts: model.thinking && !model.thinksAlways ? ['high'] : [],
      defaultEffort: null
    }))
    return { value: { version: state.version, models: listed, profiles: offeredProfiles(OLLAMA_PROFILES), features } }
  }
  const sessions = chat && ollamaSessions({ api, ...chat }, id)
  const native: NativeAgentProvider = {
    id,
    connection,
    signIn: connection,
    cancelSignIn: connection,
    signOut: connection,
    capabilities,
    ...(sessions
      ? sessions.ports
      : {
          open: unsupported,
          resume: unsupported,
          start: unsupported,
          interrupt: unsupported,
          answer: unsupported,
          close: unsupported
        })
  }
  // Eine Anmeldung gibt es nicht (G11): Der Server antwortet oder nicht.
  const authStatus = async (): Promise<ProviderAuthStatus> =>
    (await availability()).state === 'ready' ? 'signed-in' : 'unavailable'
  const instance: ProviderInstance = {
    instanceId: id,
    native,
    ...(turns && { authStatus, turns: ollamaTurns({ api, ...turns }) })
  }
  return {
    instance,
    availability,
    models,
    prompt: (sessionId: SessionId) => sessions?.prompt(sessionId),
    dispose: () => sessions?.dispose() ?? Promise.resolve()
  }
}
