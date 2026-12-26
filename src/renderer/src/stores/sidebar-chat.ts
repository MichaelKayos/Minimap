import { defineStore } from 'pinia'
import { parse } from 'valibot'
import { computed, ref, shallowRef, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId, type Session } from '../../../shared/session'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { isCallRefusal, type CallRefusal } from '../../../shared/cli-calls/types'
import {
  nativeSessionId,
  providerId as providerSchema,
  type NativeReason
} from '../../../shared/sessions/native-values'
import { defaultAccountOf } from '../../../shared/accounts/instance'
import { targets } from '../../../shared/provider-settings'
import { api } from '../app/api'
import type { ReferenceCatalog } from '../composables/use-native-references'
import { firstOptions, nextOptions } from '../sessions/native-options'
import { canPrepare } from '../sessions/native-queue'
import { draftTarget, rootFolder } from '../sessions/sidebar-chat'
import { usePersonalTargetStore } from './personal-target'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import { useEnvironmentStore } from './environment'
import { useNativeChatStore } from './native-chat'
import { useProviderSettingsStore } from './provider-settings'
import { useRightSidebarStore } from './right-sidebar'
import { useSessionsStore } from './sessions'

/** So lange wartet der Start darauf, dass die neue Session in der Liste steht. */
const LIST_WAIT_MS = 10_000

type Opened = { provider: string; id: SessionId }
/** Ein Grund aus `CallRefusal`: Die CLI startet so nicht, und der Composer nennt ihn (cli-aufrufe/53). */
type SidebarChatProblem = 'unavailable' | 'denied' | 'start-failed' | CallRefusal
function refusedAs(reason: NativeReason): SidebarChatProblem {
  if (isCallRefusal(reason)) return reason
  return reason === 'permission-required' ? 'denied' : 'unavailable'
}

const draftKey = () => parse(nativeSessionId, crypto.randomUUID())

/**
 * Der Composer einer Agenten-Session in der leeren rechten Seitenleiste. Der Entwurf liegt unter
 * einer eigenen ID, bis „Senden“ die Session öffnet: Erst dann entsteht sie, ihr Chat übernimmt den
 * Entwurf und sendet ihn (`handOver`). Scheitert ein Schritt, bleibt der Entwurf hier stehen; ein
 * erneutes Senden nimmt die schon geöffnete Session, statt eine zweite leere anzulegen.
 */
export const useSidebarChatStore = defineStore('sidebarChat', () => {
  const chat = useNativeChatStore()
  const providers = useProviderSettingsStore()
  const sessions = useSessionsStore()
  const environment = useEnvironmentStore()
  const draftId = ref(draftKey())
  const capabilities = shallowRef<NativeCapabilities>()
  const problem = ref<SidebarChatProblem>()
  const checking = ref(false)
  const starting = ref(false)
  let opened: Opened | undefined
  let generation = 0

  const target = computed(() => draftTarget(providers.preferred, providers.current?.disabled ?? []))
  /** Claude Code startet im Standardkonto des Ordners (mehrere-konten/08). */
  const provider = computed(() => {
    const { instanceId } = target.value
    const claude = instanceId === targets.claudeChat.instanceId
    return claude && providers.current ? defaultAccountOf(providers.current) : instanceId
  })
  /** Für das Optionsmenü, das den Anbieter als Marke kennt. */
  const providerId = computed(() => parse(providerSchema, provider.value))
  const draft = computed(() => chat.draftFor(draftId.value))
  const canSend = computed(() => !starting.value && !!capabilities.value && canPrepare(draft.value, capabilities.value))
  const catalog = computed<ReferenceCatalog>(() => {
    const id = provider.value
    return { files: () => api.native.folderFiles(id), skills: () => api.native.folderSkills(id) }
  })

  function applyCapabilities(result: Awaited<ReturnType<typeof api.native.capabilities>>) {
    const { options: chosen } = draft.value
    const known = 'value' in result ? result.value : undefined
    const options = known && (chosen ? nextOptions(known, chosen) : firstOptions(known))
    if (!options) {
      capabilities.value = undefined
      // Die Regeln des Ordners erlauben keinen Agenten: ein anderes Wort als ein fehlendes Claude Code.
      problem.value = 'reason' in result ? refusedAs(result.reason) : 'unavailable'
      return
    }
    capabilities.value = known
    draft.value.options = options
  }
  async function prepare(): Promise<void> {
    const current = ++generation
    checking.value = true
    problem.value = undefined
    try {
      if (!providers.current) await providers.load().catch(() => undefined)
      const instance = await providers.startInstance(target.value.instanceId)
      if (current !== generation) return
      if (!instance) return void applyCapabilities({ reason: 'unavailable' })
      const result = await api.native.capabilities(instance)
      if (current !== generation) return
      applyCapabilities(result)
    } catch {
      if (current === generation) problem.value = 'unavailable'
    } finally {
      if (current === generation) checking.value = false
    }
  }

  async function targetFolder(path?: string) {
    const folders = await api.native.folders()
    if ('reason' in folders) return
    return path
      ? folders.value.find((item) => sameFolder(item.path, path, pathPlatformFor(api.host.id)))
      : rootFolder(folders.value, environment.environment?.path)
  }
  async function open(id: string): Promise<SessionId | undefined> {
    if (opened?.provider === id) return opened.id
    const personal = usePersonalTargetStore()
    const choice = await personal.destination()
    if (choice === null) return
    const folder = await targetFolder(choice?.path)
    if (!folder) return undefined
    const reply = await api.native.open({ providerId: id, folder: folder.key })
    if ('reason' in reply) {
      if (isCallRefusal(reply.reason)) problem.value = reply.reason
      return undefined
    }
    if (choice && !(await personal.attach(reply.value.snapshot.sessionId, choice))) return
    opened = { provider: id, id: reply.value.snapshot.sessionId }
    return opened.id
  }

  function listed(id: SessionId): Promise<Session | undefined> {
    const find = () => (sessions.sessions ? sessionByAnyId(sessions.sessions, id) : undefined)
    const found = find()
    if (found) return Promise.resolve(found)
    return new Promise((resolve) => {
      const timer = setTimeout(() => finish(undefined), LIST_WAIT_MS)
      const stop = watch(
        () => sessions.sessions,
        () => {
          const session = find()
          if (session) finish(session)
        }
      )
      function finish(session: Session | undefined) {
        clearTimeout(timer)
        stop()
        resolve(session)
      }
    })
  }

  /** Öffnet die Session im Ordner der Umgebung, übergibt ihr den Entwurf und zeigt sie in der Leiste. */
  async function send(): Promise<void> {
    if (!canSend.value) return
    const chosen = target.value
    starting.value = true
    problem.value = undefined
    try {
      const id = await providers.startInstance(chosen.instanceId)
      const sessionId = id && (await open(id))
      if (!sessionId) return void (problem.value ??= 'start-failed')
      // Codex kennt einen Skill erst, nachdem die Session ihren Katalog gelesen hat.
      if (draft.value.references.some((item) => item.kind === 'skill')) await api.native.skills(sessionId)
      const session = await listed(sessionId)
      if (!session) return void (problem.value = 'start-failed')
      chat.handOver(draftId.value, sessionId)
      draftId.value = draftKey()
      opened = undefined
      void providers.remember(chosen)
      const sidebar = useRightSidebarStore()
      await sidebar.showSession(session)
      // Zeigt die Leiste sie nicht, sendet ihr Chat den Auftrag auch später nicht von selbst.
      if (sidebar.sessionId !== sessionId) chat.takeSendOnOpen(sessionId)
      void prepare()
    } catch {
      problem.value = 'start-failed'
    } finally {
      starting.value = false
    }
  }

  return { draftId, provider, providerId, capabilities, problem, checking, starting, canSend, catalog, prepare, send }
})
