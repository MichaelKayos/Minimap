import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { NativeReason } from '../../../shared/sessions/native-values'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import type { Session } from '../../../shared/session'
import { useNativeStartStore } from '../stores/native-start'
import { api } from '../app/api'
import { useMessages } from './use-i18n'

type Folder = { key: string; path: string; busy: boolean }
const provider = 'codex'

/** Eine Anmeldung gehört zum Dialog. Der Auftrag gehört nach dem Start dem Hauptprozess. */
export function useNativeStart(initialFolder: string | undefined) {
  const actions = useNativeStartStore()
  const t = useMessages()
  const words = computed(() => t.value.sessionDialogs.newSession.native)
  const connection = ref<NativeConnection['state']>()
  const models = ref<string[]>([])
  const model = ref('')
  const folders = ref<Folder[]>([])
  const folder = ref('')
  const pending = ref(false)
  const error = ref('')
  let generation = 0
  type Opened = { folder: string; id: Session['id']; commandId?: string; accepted?: boolean }
  let opened: Opened | undefined
  const reason = ref<NativeReason>()
  function explanation(reason: NativeReason | undefined) {
    const labels = words.value
    if (reason === 'not-entitled') return labels.noAccess
    if (reason === 'rate-limited') return labels.quota
    if (reason === 'expired') return labels.expired
    if (reason === 'revoked') return labels.revoked
    if (reason === 'unclear') return t.value.nativeChat.lost
  }
  const ownsLogin = ref(false)
  const canStart = computed(() => !pending.value && connection.value === 'ready' && !!folder.value && !!model.value)
  const status = computed(() => {
    const labels = words.value
    const detail = explanation(reason.value)
    if (detail) return detail
    switch (connection.value) {
      case 'signing-in':
        return labels.signingIn
      case 'sign-in-required':
        return labels.login
      case 'missing':
        return labels.missing
      case 'incompatible':
        return labels.incompatible
      case 'unavailable':
        return labels.unavailable
      case 'ready':
        return labels.ready
      case undefined:
        return labels.checking
    }
  })
  async function loadChoices(current: number) {
    const [available, locations] = await Promise.all([api.native.capabilities(provider), api.native.folders()])
    if (current !== generation) return
    if ('reason' in available || 'reason' in locations || !available.value.profiles.includes('read-only')) {
      if ('reason' in available) reason.value = available.reason
      connection.value = 'unavailable'
      return
    }
    models.value = available.value.models.map((item) => item.id)
    folders.value = locations.value
    if (!models.value.includes(model.value)) model.value = models.value[0] ?? ''
    const selected = folders.value.find((item) => item.key === folder.value || item.path === initialFolder)
    folder.value = selected?.key ?? folders.value[0]?.key ?? ''
    connection.value = folder.value && model.value ? 'ready' : 'unavailable'
  }

  async function check(method: 'connection' | 'signIn' | 'cancelSignIn' = 'connection') {
    const current = ++generation
    error.value = ''
    reason.value = undefined
    ownsLogin.value = method === 'signIn'
    connection.value = method === 'signIn' ? 'signing-in' : undefined
    try {
      const answer = await actions.connect(method)
      if (current !== generation) return
      ownsLogin.value = false
      if (answer.state !== 'ready') {
        reason.value = answer.reason
        connection.value = answer.state
        return
      }
      await loadChoices(current)
    } catch {
      if (generation === current) {
        ownsLogin.value = false
        connection.value = 'unavailable'
      }
    }
  }

  async function send(item: Opened, prompt: string) {
    item.commandId ??= crypto.randomUUID()
    const result = await actions.start(item.id, item.commandId, prompt, model.value)
    if ('reason' in result) {
      if (result.reason !== 'unclear') delete item.commandId
      error.value = explanation(result.reason) ?? words.value.startFailed
      return false
    }
    item.accepted = true
    return true
  }
  async function prepare(name: string, prompt: string) {
    const key = folder.value
    if (opened?.folder !== key) {
      opened = undefined
      const reply = await actions.open(key)
      if ('reason' in reply) return undefined
      opened = { folder: key, id: reply.value.snapshot.sessionId }
    }
    const sessionId = opened.id
    if (name && 'reason' in (await actions.rename(sessionId, name))) return undefined
    if (prompt && !opened.accepted && !(await send(opened, prompt))) return undefined
    const list = await api.native.overview()
    return list.sessions.find((item) => item.id === sessionId)
  }

  async function start(name: string, prompt: string): Promise<Session | undefined> {
    if (!canStart.value) return
    pending.value = true
    error.value = ''
    try {
      const item = await prepare(name.trim(), prompt.trim())
      if (!item && !error.value) error.value = words.value.startFailed
      return item
    } catch {
      error.value = words.value.startFailed
      return undefined
    } finally {
      pending.value = false
    }
  }

  onMounted(() => void check())
  onBeforeUnmount(() => {
    generation++
    if (ownsLogin.value) void actions.connect('cancelSignIn')
  })
  return {
    words,
    ownsLogin,
    connection,
    models,
    model,
    folders,
    folder,
    status,
    pending,
    error,
    check,
    start,
    canStart
  }
}
