import { isOccupied } from '../../../shared/sessions/native-reason'
import { isClaudeInstance } from '../../../shared/accounts/instance'
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { NativeDraft } from '../../../shared/contract/native'
import { isUnattended, type NativeProfile, type NativeReason } from '../../../shared/sessions/native-values'
import {
  askingProfile,
  permittedNativeProfiles,
  type NativeConnection,
  type NativeCapabilities
} from '../../../shared/sessions/native-provider'
import type { Session } from '../../../shared/session'
import { usePersonalTargetStore } from '../stores/personal-target'
import { useNativeStartStore } from '../stores/native-start'
import { useDialogsStore } from '../stores/dialogs'
import { useNativeChatStore } from '../stores/native-chat'
import { NO_WORKTREE } from '../sessions/worktree-choice'
import { api } from '../app/api'
import { useMessages } from './use-i18n'
import { templateProfile, type TemplateAgent } from '../../../shared/workflow/template-agent'
import type { GitInstallation } from '../../../shared/git/git-requirement'
import { startReasonWord } from '../sessions/native-start-reason'

/** Die Berechtigungen beim Start; `coding` ist die Freigabe samt Shell-Befehlen. */
export type StartProfile = NativeProfile | 'coding'

type Folder = { key: string; path: string; busy: boolean }

function supportsStart(data: NativeCapabilities, rule?: TemplateAgent) {
  if (!permittedNativeProfiles(data).includes('read-only') || !data.models.length) return false
  if (rule?.mode !== 'configured') return true
  const selected = data.models.find((item) => item.id === rule.model)
  if (!selected) return false
  return rule.effort === null || selected.efforts.includes(rule.effort)
}

function chosenFolder(folders: Folder[], initial: string | undefined, previous: string) {
  if (previous) return folders.find((item) => item.key === previous)
  if (!initial || initial === NO_WORKTREE) return folders[0]
  return folders.find((item) => item.path === initial)
}

/** Eine Anmeldung gehört zum Dialog. Der Auftrag gehört nach dem Start dem Hauptprozess. */
export function useNativeStart(initialFolder: string | undefined, provider: string, requirement?: TemplateAgent) {
  const config = requirement?.mode === 'configured' ? requirement : undefined
  const actions = useNativeStartStore()
  const personal = usePersonalTargetStore()
  const dialogs = useDialogsStore()
  const chat = useNativeChatStore()
  const t = useMessages()
  const words = computed(() => t.value.sessionDialogs.newSession.native)
  const claude = isClaudeInstance(provider)
  const connection = ref<NativeConnection['state']>()
  const models = ref<string[]>([])
  const profile = ref<StartProfile>('read-only')
  /** Was der Anbieter zuletzt meldete; danach richtet sich, welche Berechtigungen zur Wahl stehen. */
  const capabilities = shallowRef<NativeCapabilities>()
  const fileApproval = ref(false)
  const coding = ref(false)
  const requiresApproval = requirement && templateProfile(requirement) === 'approval'
  const model = ref('')
  /** Ohne Vorlage wählt der Dialog den Aufwand, etwa „Denken“ bei Ollama (ollama-integration/08). */
  const effort = ref<string | null>(null)
  const options = (): NativeDraft['options'] => ({
    model: model.value,
    effort: config?.effort ?? effort.value,
    profile: profile.value === 'coding' ? 'approval' : profile.value,
    ...(profile.value === 'coding' ? { shell: true as const } : {})
  })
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
  /** Der Zustand von Git, gefragt erst, wenn die Freigabe verweigert: Git fehlt oder ist zu alt (ollama-integration/08). */
  const git = ref<GitInstallation['state']>()
  async function askGit() {
    try {
      git.value = (await api.gitActions.requirement({ refresh: false })).installation.state
    } catch {
      git.value = undefined
    }
  }
  const explanation = (failure: NativeReason | undefined) => startReasonWord(failure, t.value, claude, git.value)
  const ownsLogin = ref(false)
  const authenticated = ref(false)
  const permitted = computed(() => {
    if (profile.value === 'coding') return coding.value
    if (profile.value === 'approval') return fileApproval.value
    if (requiresApproval) return false
    return !!capabilities.value && permittedNativeProfiles(capabilities.value).includes(profile.value)
  })
  const canStart = computed(
    () => !pending.value && connection.value === 'ready' && !!folder.value && !!model.value && permitted.value
  )
  const status = computed(() => {
    const labels = claude ? words.value.claude : words.value
    const detail = explanation(reason.value)
    if (detail) return detail
    const state = connection.value
    if (!state) return words.value.checking
    if (state === 'signing-in') return labels.signingIn
    if (state === 'sign-in-required') return labels.login
    return labels[state]
  })
  function updatePermissions(data: NativeCapabilities) {
    capabilities.value = data
    fileApproval.value =
      permittedNativeProfiles(data).includes('approval') && (!requirement || requiresApproval === true)
    coding.value = fileApproval.value && data.features['command-approval'] === 'confirmed'
  }
  function chooseModel(data: NativeCapabilities) {
    updatePermissions(data)
    if (!supportsStart(data, requirement) || (requiresApproval && !fileApproval.value)) {
      if (requirement) error.value = t.value.providerSettings.incompatibleTemplate
      else reason.value = 'unsupported'
      return false
    }
    // Eine Vorlage nennt ihr Recht selbst; sonst gilt „Erst fragen“, soweit der Anbieter es kann.
    if (!requirement && !accepted.value) profile.value = coding.value ? 'coding' : askingProfile(data).profile
    models.value = data.models.map((item) => item.id)
    const wanted = config?.model ?? model.value
    model.value = models.value.includes(wanted) ? wanted : (models.value[0] ?? '')
    return !!model.value
  }
  function chooseFolder(items: Folder[]) {
    folders.value = items
    const selected =
      personal.failed && !initialFolder && !folder.value
        ? undefined
        : chosenFolder(items, initialFolder ?? personal.preferred, folder.value)
    folder.value = selected?.key ?? ''
    return items.length > 0
  }
  async function loadChoices(current: number) {
    if (!initialFolder && !personal.preferred) await personal.refresh()
    const [available, locations] = await Promise.all([api.native.capabilities(provider), api.native.folders()])
    if (current !== generation) return
    connection.value = 'unavailable'
    if ('reason' in available) {
      report(available.reason)
      return
    }
    if ('reason' in locations) {
      report(locations.reason)
      return
    }
    if (chooseModel(available.value) && chooseFolder(locations.value)) connection.value = 'ready'
  }

  async function check(method: 'connection' | 'signIn' | 'cancelSignIn' = 'connection') {
    const current = ++generation
    error.value = ''
    reason.value = undefined
    if (!accepted.value) profile.value = 'read-only'
    ownsLogin.value = method === 'signIn'
    connection.value = method === 'signIn' ? 'signing-in' : undefined
    try {
      const answer = await actions.connect(method, provider)
      if (current !== generation) return
      ownsLogin.value = false
      authenticated.value = answer.state === 'ready'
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

  function applyDisconnect(result: NativeConnection) {
    const labels = t.value.nativeChat.nativeManagement
    if (result.state === 'ready' || (result.reason !== 'signed-out' && result.reason !== 'offline')) {
      error.value = result.state !== 'ready' && result.reason === 'busy' ? labels.running : labels.failed
      return
    }
    opened = undefined
    authenticated.value = false
    connection.value = result.state
    reason.value = result.reason
    error.value = result.reason === 'signed-out' ? '' : labels.revokeFailed
  }
  async function disconnect() {
    if (locked.value || claude) return
    const labels = t.value.nativeChat.nativeManagement
    const current = ++generation
    pending.value = true
    try {
      if (
        !(await dialogs.confirm({
          title: labels.disconnect,
          body: labels.disconnectHint,
          action: labels.disconnect,
          destructive: true
        })) ||
        current !== generation
      )
        return
      const result = await actions.disconnect(provider)
      if (current !== generation) return
      applyDisconnect(result)
    } catch {
      error.value = labels.failed
      connection.value = 'unavailable'
    } finally {
      pending.value = false
    }
  }
  function report(failure: NativeReason) {
    if (failure === 'permission-required') void askGit()
    if (['revoked', 'expired', 'not-entitled', 'signed-out', 'wrong-account'].includes(failure)) {
      opened = undefined
      authenticated.value = false
      reason.value = failure
      connection.value = 'sign-in-required'
    } else if (connection.value !== 'ready' || failure === 'missing-folder') {
      reason.value = failure
      connection.value = 'unavailable'
    } else error.value = explanation(failure) ?? words.value.startFailed
  }
  async function send(item: Opened, prompt: string) {
    item.commandId ??= crypto.randomUUID()
    const result = await actions.start(item.id, item.commandId, prompt, options())
    if ('reason' in result) {
      if (result.reason !== 'unclear') delete item.commandId
      // Nur hier heißt `busy` der Ordner: Beim Verbinden meint derselbe Grund eine laufende Anmeldung.
      if (isOccupied(result.reason)) error.value = words.value.folderBusy
      else report(result.reason)
      return false
    }
    return true
  }
  async function openFolder(key: string) {
    opened = undefined
    const chosen = folders.value.find((item) => item.key === key)
    if (!chosen) return
    const destination = await personal.destination(chosen.path)
    if (destination === null || key !== folder.value) return
    const reply = await actions.open(key, provider)
    if ('reason' in reply) {
      report(reply.reason)
      return undefined
    }
    if (destination && !(await personal.attach(reply.value.snapshot.sessionId, destination))) return
    return { folder: key, id: reply.value.snapshot.sessionId }
  }
  /** Ohne Einzelfreigabe gilt ein Profil nur für diesen Auftrag, nie für den nächsten Entwurf. */
  function nextOptions(): NativeDraft['options'] {
    const used = options()
    return isUnattended(used.profile) ? { ...used, profile: 'read-only' } : used
  }
  /** Auch ohne ersten Auftrag gilt die Wahl im Dialog; dann steht sie noch nirgends auf der Platte (remote-control/546). */
  function rememberChoice(sessionId: SessionId, isChoiceUnsaved: boolean) {
    const { profile, shell } = options()
    const access = { profile, ...(shell && { shell }) }
    Object.assign(chat.draftFor(sessionId), { options: nextOptions(), access, isChoiceUnsaved })
  }
  async function prepare(name: string, prompt: string) {
    const key = folder.value
    if (opened?.folder !== key) opened = await openFolder(key)
    if (!opened) return
    const sessionId = opened.id
    if (!accepted.value) {
      if (name && 'reason' in (await actions.rename(sessionId, name))) return undefined
      if (prompt && !(await send(opened, prompt))) return undefined
      rememberChoice(sessionId, !prompt)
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

  /** Was sich an der Verbindung tun lässt: anmelden, die Anmeldung abbrechen oder erneut prüfen. */
  const accessAction = computed(() => {
    if (!claude && connection.value === 'sign-in-required')
      return { method: 'signIn' as const, label: words.value.signIn }
    if (ownsLogin.value) return { method: 'cancelSignIn' as const, label: words.value.cancel }
    if (connection.value && connection.value !== 'ready')
      return { method: 'connection' as const, label: words.value.retry }
    return undefined
  })

  // KeepAlive bewahrt die Auswahl je Ziel. Ein inaktives Ziel darf keine Anmeldung weiterführen.
  let inactive = false
  function leave() {
    generation++
    inactive = true
    if (!ownsLogin.value) return
    ownsLogin.value = false
    void actions.connect('cancelSignIn', provider).catch(() => undefined)
  }
  onMounted(() => void check())
  onDeactivated(leave)
  onBeforeUnmount(leave)
  onActivated(() => {
    if (inactive && !accepted.value) {
      if (!opened) model.value = ''
      void check()
    }
    inactive = false
  })
  return {
    words,
    claude,
    authenticated,
    accessAction,
    capabilities,
    connection,
    models,
    model,
    effort,
    coding,
    fileApproval,
    profile,
    folders,
    folder,
    status,
    locked,
    accepted,
    error,
    check,
    disconnect,
    start,
    canStart
  }
}
