import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { NativeReason } from '../../../shared/sessions/native-values'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import type { Session } from '../../../shared/session'
import { useNativeStartStore } from '../stores/native-start'
import { NO_WORKTREE } from '../sessions/worktree-choice'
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
  const accepted = ref(false)
  const locked = computed(() => pending.value || accepted.value)
  const error = ref('')
  let generation = 0
  type Opened = { folder: string; id: Session['id']; commandId?: string }
  let opened: Opened | undefined
  const reason = ref<NativeReason>()
  function explanation(reason: NativeReason | undefined) {
    const labels = words.value
    if (reason === 'missing-folder') return labels.folderUnavailable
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
      connection.value = 'unavailable'
      if ('reason' in available) report(available.reason)
      else if ('reason' in locations) report(locations.reason)
      return
    }
    models.value = available.value.models.map((item) => item.id)
    folders.value = locations.value
    if (!models.value.includes(model.value)) model.value = models.value[0] ?? ''
    folder.value = selectedFolder()?.key ?? ''
    connection.value = folders.value.length && model.value ? 'ready' : 'unavailable'
  }
  function selectedFolder() {
    if (folder.value) return folders.value.find((item) => item.key === folder.value)
    if (!initialFolder || initialFolder === NO_WORKTREE) return folders.value[0]
    return folders.value.find((item) => item.path === initialFolder)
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

  function report(failure: NativeReason) {
    if (['revoked', 'expired', 'not-entitled', 'signed-out', 'wrong-account'].includes(failure)) {
      opened = undefined
      reason.value = failure
      connection.value = 'sign-in-required'
    } else if (connection.value !== 'ready' || failure === 'missing-folder') {
      reason.value = failure
      connection.value = 'unavailable'
    } else error.value = explanation(failure) ?? words.value.startFailed
  }
  async function send(item: Opened, prompt: string) {
    item.commandId ??= crypto.randomUUID()
    const result = await actions.start(item.id, item.commandId, prompt, model.value)
    if ('reason' in result) {
      if (result.reason !== 'unclear') delete item.commandId
      report(result.reason)
      return false
    }
    return true
  }
  async function prepare(name: string, prompt: string) {
    const key = folder.value
    if (opened?.folder !== key) {
      opened = undefined
      const reply = await actions.open(key)
      if ('reason' in reply) {
        report(reply.reason)
        return undefined
      }
      opened = { folder: key, id: reply.value.snapshot.sessionId }
    }
    const sessionId = opened.id
    if (!accepted.value) {
      if (name && 'reason' in (await actions.rename(sessionId, name))) return undefined
      if (prompt && !(await send(opened, prompt))) return undefined
      accepted.value = true
    }
    const list = await api.native.overview()
    return list.sessions.find((item) => item.id === sessionId)
  }

  const startFailure = computed(() => (accepted.value ? words.value.overviewFailed : words.value.startFailed))
  async function start(name: string, prompt: string): Promise<Session | undefined> {
    if (!canStart.value) return
    pending.value = true
    error.value = ''
    try {
      const item = await prepare(name.trim(), prompt.trim())
      if (!item && !error.value && connection.value === 'ready') error.value = startFailure.value
      return item
    } catch {
      error.value = startFailure.value
      return undefined
    } finally {
      pending.value = false
    }
  }

  onMounted(() => void check())
  onBeforeUnmount(() => {
    generation++
    if (ownsLogin.value) void actions.connect('cancelSignIn').catch(() => undefined)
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
    locked,
    accepted,
    error,
    check,
    start,
    canStart
  }
}
