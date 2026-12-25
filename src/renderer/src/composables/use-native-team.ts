import { computed, ref, shallowRef, onMounted, onScopeDispose, watch } from 'vue'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { TeamLaunch, TeamEvidence } from '../../../shared/sessions/native-team'
import { teamPrompt } from '../../../shared/sessions/native-team'
import { permittedNativeProfiles, type NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { ChangeQuery } from '../../../shared/sessions/native-changes'
import { isProjectStop } from '../../../shared/cli-calls/types'
import { MAX_PROMPT } from '../../../shared/contract/values'
import { api } from '../app/api'
import { useNativeReviews } from '../stores/native-reviews'
import { useMessages } from './use-i18n'
import { useAgentDefaults } from './use-agent-defaults'

type Inputs = {
  snapshot: NativeSnapshot
  disabled: boolean
  review?: ChangeQuery | undefined
  cwd?: string | undefined
}
type Place = { key: string; path: string; busy: boolean }
export function useNativeTeam(props: Inputs, notify: () => void, sending: (busy: boolean) => void) {
  const reviews = useNativeReviews()
  const words = useMessages()
  const t = computed(() => words.value.nativeTeam)
  const agent = ref('')
  const providers = ref<string[]>([])
  const folder = ref('')
  const places = ref<Place[]>([])
  const data = shallowRef<NativeCapabilities>()
  const account = ref('')
  const model = ref('')
  const access = ref<'read-only' | 'approval' | 'shell'>('read-only')
  const evidence = shallowRef<TeamEvidence>()
  const selected = ref<string[]>([])
  const goal = ref(props.review ? t.value.intro : '')
  const preview = ref(false)
  const busy = ref(false)
  const checking = ref(false)
  const error = ref<string>()
  let id = crypto.randomUUID()
  let generation = 0
  const approved = computed(
    () => !props.review && data.value && permittedNativeProfiles(data.value).includes('approval')
  )
  const commands = computed(() => approved.value && data.value?.features['command-approval'] === 'confirmed')
  const items = computed(() =>
    selected.value.flatMap((key) => evidence.value?.items.filter((item) => item.key === key) ?? [])
  )
  /** Die gewählte Vorgabe der Rollenwahl (`agent-directory` oder der Kern, erweiterungen/26); `''` ohne Rolle. */
  const role = ref('')
  const agentDefaults = useAgentDefaults()
  const assignment = computed(() => {
    const task = goal.value.trim()
    const chosen = agentDefaults.find(role.value)
    if (!chosen || props.review) return task
    return chosen.title + ' · ' + task + '\n\n' + chosen.instructions
  })
  const text = computed(() => teamPrompt(assignment.value, items.value))
  const tooLong = computed(
    () => assignment.value.length > 4096 || text.value.length > MAX_PROMPT || items.value.length > 30
  )
  const target = computed(() => places.value.find((item) => item.key === folder.value))
  const writing = computed(() => access.value !== 'read-only')
  const conflict = computed(() => writing.value && target.value?.busy)
  const ready = computed(
    () =>
      !!(
        data.value &&
        model.value &&
        account.value &&
        target.value &&
        goal.value.trim() &&
        !tooLong.value &&
        !conflict.value &&
        !props.disabled &&
        !busy.value &&
        (!props.review || items.value.length)
      )
  )
  async function inspect() {
    try {
      const [available, folders] = await Promise.all([api.providers.targets(), api.native.folders()])
      if ('reason' in folders) {
        error.value = t.value.error
        return
      }
      places.value = folders.value
      folder.value = places.value.find((item) => item.path === props.cwd)?.key ?? places.value[0]?.key ?? ''
      const targets = available.filter((item) => item.kind === 'native').map((item) => String(item.instanceId))
      providers.value = targets
      const other = targets.find((value) => value !== props.snapshot.providerId)
      agent.value =
        (props.review && other) || targets.find((value) => value === props.snapshot.providerId) || targets[0] || ''
      if (!agent.value) error.value = t.value.emptyProvider
    } catch {
      error.value = t.value.error
    }
  }
  async function loadProof() {
    if (!props.review) return
    const response = await api.native.teamEvidence({ ...props.review }).catch(() => undefined)
    if (response && 'value' in response) evidence.value = response.value
    else error.value = t.value.error
  }
  async function discover(provider: string) {
    const current = ++generation
    model.value = ''
    account.value = ''
    access.value = 'read-only'
    data.value = undefined
    checking.value = true
    error.value = undefined
    try {
      const link = await api.native.connection(provider)
      if (current !== generation || link.state !== 'ready') return
      const result = await api.native.capabilities(provider)
      if (current !== generation || 'reason' in result || !permittedNativeProfiles(result.value).includes('read-only'))
        return
      account.value = link.accountId
      data.value = result.value
      model.value = result.value.models[0]?.id ?? ''
    } catch {
      /* Die Anzeige unterscheidet leere und ungeprüfte Angebote. */
    } finally {
      if (current === generation) checking.value = false
    }
  }
  watch(agent, discover)
  onMounted(() => {
    void inspect()
    void loadProof()
  })
  onScopeDispose(() => generation++)
  function problem(reason: string) {
    if (isProjectStop(reason)) return words.value.failures.refusals[reason]
    if (reason === 'invalid-input') return t.value.stale
    if (reason === 'busy' || reason === 'missing-folder') return t.value.conflict
    if (reason === 'wrong-account' || reason === 'permission-required' || reason === 'signed-out')
      return t.value.credentials
    return t.value.failed
  }
  async function launch() {
    if (!ready.value || !preview.value) return
    const options = {
      model: model.value,
      profile: writing.value ? ('approval' as const) : ('read-only' as const),
      effort: null,
      ...(access.value === 'shell' ? { shell: true as const } : {})
    }
    const choice = props.review ? { evidence: { query: { ...props.review }, keys: [...selected.value] } } : {}
    const kind: TeamLaunch['kind'] = props.review ? 'review' : 'task'
    busy.value = true
    sending(true)
    error.value = undefined
    try {
      const reply = await reviews.launch({
        sessionId: props.snapshot.sessionId,
        id,
        kind,
        goal: assignment.value,
        confirmed: true,
        providerId: agent.value,
        accountId: account.value,
        options,
        folder: folder.value,
        ...choice
      })
      if ('reason' in reply) {
        error.value = problem(reply.reason)
        preview.value = false
        id = crypto.randomUUID()
        notify()
        return
      }
      id = crypto.randomUUID()
      preview.value = false
      goal.value = props.review ? t.value.intro : ''
      role.value = ''
      access.value = 'read-only'
      selected.value = []
      notify()
    } catch {
      error.value = t.value.failed
    } finally {
      busy.value = false
      sending(false)
    }
  }
  return {
    agent,
    account,
    providers,
    places,
    folder,
    data,
    model,
    access,
    evidence,
    selected,
    goal,
    role,
    preview,
    busy,
    checking,
    error,
    approved,
    commands,
    text,
    tooLong,
    target,
    conflict,
    ready,
    launch
  }
}
