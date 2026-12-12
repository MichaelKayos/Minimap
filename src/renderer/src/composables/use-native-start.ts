import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import { useMessages } from './use-i18n'

type Folder = { key: string; path: string; busy: boolean }
const provider = 'codex'

/** Eine Anmeldung gehört zum Dialog. Der Auftrag gehört nach dem Start dem Hauptprozess. */
export function useNativeStart(initialFolder: string | undefined) {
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
  let opened: Session['id'] | undefined
  const canStart = computed(() => !pending.value && connection.value === 'ready' && !!folder.value && !!model.value)
  const status = computed(() => {
    const labels = words.value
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
      default:
        return labels.checking
    }
  })
  async function check(method: 'connection' | 'signIn' | 'cancelSignIn' = 'connection') {
    const current = ++generation
    error.value = ''
    connection.value = method === 'signIn' ? 'signing-in' : undefined
    try {
      const answer = await api.native[method](provider)
      if (current !== generation) return
      if (answer.state !== 'ready') {
        connection.value = answer.state
        return
      }
      const [available, locations] = await Promise.all([api.native.capabilities(provider), api.native.folders()])
      if (current !== generation) return
      if ('reason' in available || 'reason' in locations || !available.value.profiles.includes('read-only')) {
        connection.value = 'unavailable'
        return
      }
      models.value = available.value.models.map((item) => item.id)
      folders.value = locations.value
      if (!models.value.includes(model.value)) model.value = models.value[0] ?? ''
      const selected = folders.value.find((item) => item.key === folder.value || item.path === initialFolder)
      folder.value = selected?.key ?? folders.value[0]?.key ?? ''
      connection.value = folder.value && model.value ? 'ready' : 'unavailable'
    } catch {
      if (generation === current) connection.value = 'unavailable'
    }
  }

  async function prepare(name: string, prompt: string) {
    if (!opened) {
      const reply = await api.native.open({ providerId: provider, folder: folder.value })
      if ('reason' in reply) return undefined
      opened = reply.value.snapshot.sessionId
    }
    const sessionId = opened
    if (name && 'reason' in (await api.native.rename({ sessionId, name }))) return undefined
    if (prompt) {
      const reply = await api.native.start({
        sessionId,
        commandId: crypto.randomUUID(),
        prompt,
        references: [],
        options: { model: model.value, profile: 'read-only', effort: null }
      })
      if ('reason' in reply) return undefined
    }
    const list = await api.native.overview()
    return list.sessions.find((item) => item.id === sessionId)
  }

  async function start(name: string, prompt: string): Promise<Session | undefined> {
    if (!canStart.value) return
    pending.value = true
    error.value = ''
    try {
      const item = await prepare(name.trim(), prompt.trim())
      if (!item) error.value = words.value.startFailed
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
    if (connection.value === 'signing-in') void api.native.cancelSignIn(provider)
  })
  return { words, connection, models, model, folders, folder, status, pending, error, check, start, canStart }
}
