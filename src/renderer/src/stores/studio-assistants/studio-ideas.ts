import { useIdeaDraftStore } from '../idea-draft'
import { defineStore } from 'pinia'
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import type { IdeaFailure, IdeaRequest, IdeaVersion } from '../../../../shared/contract/ideation'
import type { ApiOf } from '../../../../shared/contract/define'
import type { ideation } from '../../../../shared/contract/ideation'
import { api } from '../../app/api'
import { m } from '../../composables/use-i18n'
import {
  ideaDesignOptions,
  ideaDesignProblem,
  preselectedDesignSystem
} from '../../studio-assistants/idea-design-system'
import { useBrowserTabsStore } from '../browser-tabs'
import { useEnvironmentStore } from '../environment'
import { useStudioStore } from '../studio'
import { useStudioDesignSystemsStore } from '../studio-design-systems'

export const proposeModel: ApiOf<typeof ideation>['proposals'] = (input) => api.ideation.proposals(input)

type Reason = IdeaFailure['reason']
type Research = { id: string; status: 'running' | 'done' | 'failed' | 'cancelled'; insights: string[] }
type Row = { version: IdeaVersion; root: string; number: number; from?: number }

function historyRows(versions: IdeaVersion[]): Row[] {
  const rows = new Map<string, Row>()
  const groups = new Map<string, Row[]>()
  for (const version of versions) {
    const parent = version.parent ? rows.get(version.parent) : undefined
    const root = parent?.root ?? version.id
    const group = groups.get(root) ?? []
    const number = group.length + 1
    groups.set(root, group)
    const row = { version, number, root, ...(parent && { from: parent.number }) }
    rows.set(version.id, row)
    group.push(row)
  }
  return [...groups.values()].reverse().flat()
}

function failed(): IdeaFailure {
  return { reason: 'failed' }
}

export const useStudioIdeasStore = defineStore('studio-ideas', () => {
  const studio = useStudioStore()
  const tabs = useBrowserTabsStore()
  const env = useEnvironmentStore()
  const visible = ref(false)
  const versions = shallowRef<IdeaVersion[]>([])
  const rows = computed(() => historyRows(versions.value))
  const selection = shallowRef<Row>()
  const selected = computed(() => selection.value?.version.id)
  const listed = computed(() => rows.value.find((row) => row.version.id === selected.value))
  const current = computed(() => listed.value ?? selection.value)
  const drafts = reactive(new Map<string, string>())
  const draft = computed({
    get: () => drafts.get(selected.value ?? '') ?? '',
    set: (text: string) => drafts.set(selected.value ?? '', text)
  })
  const currentDraft = useIdeaDraftStore()
  watch(draft, (text) => currentDraft.set(env.environment?.path, text), { flush: 'sync' })
  const includeResearch = ref(false)
  const designSystems = useStudioDesignSystemsStore()
  /** Die Wahl „Designsystem“ (D19); `undefined`: die Vorbelegung, `null`: „Keins“. */
  const chosenDesign = ref<string | null>()
  const designOptions = computed(() => ideaDesignOptions(designSystems.snapshot))
  const designSystem = computed<string | null>({
    get: () =>
      chosenDesign.value === undefined
        ? preselectedDesignSystem(designSystems.snapshot, current.value?.version)
        : chosenDesign.value,
    set: (value) => void (chosenDesign.value = value)
  })
  const designProblem = computed(() => ideaDesignProblem(designSystems.snapshot, designSystem.value))
  const studies = reactive(new Map<string, Research>())
  const research = computed(() => studies.get(current.value?.root ?? ''))
  const error = ref<Reason>()
  const historyError = ref<Reason>()
  const pending = ref(false)
  const job = ref<string>()
  let turn = 0
  let listing = 0

  const path = computed(() => {
    const source = tabs.active?.source
    return source?.kind === 'file' ? source.path : undefined
  })
  const feedbackTarget = computed(() => {
    const row = listed.value
    if (!row || pending.value || tabs.active?.problem || path.value !== row.version.path) return
    return {
      id: row.version.id,
      idea: row.version.idea,
      number: row.number,
      environment: env.environment?.path,
      tab: tabs.active
    }
  })
  function confirmVersion(versions: IdeaVersion[], id: string) {
    return versions.some((row) => row.id === id && row.path === path.value)
  }
  async function appendFeedback(
    target: NonNullable<typeof feedbackTarget.value>,
    text: string,
    valid: () => boolean = () => true
  ) {
    const value = [draft.value, text].filter(Boolean).join('\n')
    if (!text.trim() || value.length > 4000 || feedbackTarget.value !== target) return false
    const before = draft.value
    const result = await api.ideation.history().catch(failed)
    if ('reason' in result || !confirmVersion(result.versions, target.id)) return false
    if (!valid() || feedbackTarget.value !== target || draft.value !== before) return false
    draft.value = value
    visible.value = true
    return true
  }
  let initialPath: string | undefined
  function followTab(): void {
    const match = versions.value.find((item) => item.path === path.value)
    if (match && !pending.value) select(match.id)
  }
  watch(path, followTab)

  function select(id?: string): void {
    selection.value = rows.value.find((row) => row.version.id === id)
    error.value = undefined
    chosenDesign.value = undefined
  }
  async function show(): Promise<void> {
    visible.value = true
    const request = ++listing
    const result = await api.ideation.history().catch(failed)
    if (request !== listing) return
    historyError.value = 'reason' in result ? result.reason : undefined
    if ('reason' in result) return
    versions.value = result.versions.toReversed()
    if (selected.value) {
      if (!listed.value) {
        error.value = 'missing'
        return
      }
      selection.value = listed.value
      if (error.value === 'missing') error.value = undefined
    }
    if (!draft.value) followTab()
  }

  async function open(row: Row): Promise<void> {
    if (pending.value) return
    initialPath = path.value
    pending.value = true
    await activate(row, turn)
  }

  async function activate(row: Row, ticket: number): Promise<boolean> {
    const { version, number } = row
    const name = m().studioAssistants.ideas.prototype(number, version.idea)
    // Die Fassung ist mit ihrem Designsystem verknüpft (D19); ältere ohne Angabe mit keinem (wie `preselectedDesignSystem`).
    const opened = await studio.openFile(version.path, name, version.designSystem ?? null)
    if (ticket !== turn) return false
    pending.value = false
    if (opened) select(version.id)
    else if (path.value !== initialPath && !tabs.active?.problem) followTab()
    return opened
  }

  function stopPending(reason: Reason): void {
    pending.value = false
    if (path.value !== initialPath) followTab()
    error.value = reason
  }

  async function study(state: Research): Promise<void> {
    const result = await api.ideation.research({ id: state.id }).catch(failed)
    if (state.status !== 'running') return
    if ('reason' in result) state.status = result.reason === 'cancelled' ? 'cancelled' : 'failed'
    else {
      state.insights = result.insights
      state.status = 'done'
    }
  }

  function stop(id: string): void {
    void api.ideation.cancel({ id }).catch(failed)
  }

  function cancel(): void {
    ++turn
    if (job.value) {
      stop(job.value)
      if (research.value?.id === job.value && research.value.status === 'running') research.value.status = 'cancelled'
    }
    job.value = undefined
    stopPending('cancelled')
  }

  function stopResearch(): void {
    if (research.value?.status !== 'running') return
    stop(research.value.id)
    research.value.status = 'cancelled'
  }

  function requestFor(text: string): IdeaRequest {
    const parent = current.value?.version
    const chosen = { designSystem: designSystem.value }
    return parent
      ? { idea: parent.idea, parent: parent.id, feedback: text, research: false, ...chosen }
      : { idea: text, research: includeResearch.value, ...chosen }
  }

  async function accept(version: IdeaVersion): Promise<void> {
    ++listing
    if (!version.parent && research.value) {
      studies.set(version.id, research.value)
      studies.delete('')
    }
    versions.value = [...versions.value, version]
    const row = rows.value.find((item) => item.version.id === version.id)
    if (row && (await activate(row, turn))) drafts.delete(version.parent ?? '')
  }

  async function submit(): Promise<void> {
    const text = current.value ? draft.value : draft.value.trim()
    if (pending.value || !text.trim() || text.length > 4000 || designProblem.value) return
    if (selected.value && !listed.value) return
    initialPath = path.value
    const request = requestFor(text)
    const ticket = ++turn
    pending.value = true
    error.value = undefined
    const start = await api.ideation.start(request).catch(failed)
    if (ticket !== turn) {
      if ('id' in start) stop(start.id)
      return
    }
    if ('reason' in start) {
      stopPending(start.reason)
      return
    }
    job.value = start.id
    const result = api.ideation.generate(start).catch(failed)
    if (!request.parent) {
      stopResearch()
      studies.delete('')
    }
    if (request.research) {
      const state = reactive<Research>({ id: start.id, status: 'running', insights: [] })
      studies.set('', state)
      void study(state)
    }
    const outcome = await result
    if (ticket !== turn) return
    job.value = undefined
    if ('reason' in outcome) stopPending(outcome.reason)
    else await accept(outcome)
  }

  watch(
    () => env.environment?.path ?? env.environment,
    () => {
      ++listing
      cancel()
      for (const state of studies.values()) if (state.status === 'running') stop(state.id)
      studies.clear()
      drafts.clear()
      currentDraft.set(undefined, '')
      versions.value = []
      visible.value = false
      includeResearch.value = false
      historyError.value = undefined
      select()
    },
    { flush: 'sync' }
  )

  return {
    feedbackTarget,
    appendFeedback,
    visible,
    rows,
    current,
    draft,
    includeResearch,
    designOptions,
    designSystem,
    designProblem,
    research,
    pending,
    job,
    error,
    historyError,
    show,
    open,
    select,
    submit,
    cancel,
    stopResearch
  }
})
