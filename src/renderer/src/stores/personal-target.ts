import { requestClient } from '../pull-requests/client'
import { isRequestsPage } from '../pull-requests/page'
import { computed, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { sameFolder, pathPlatformFor } from '../../../shared/path-containment'
import type { PersonalTarget, PrReason } from '../../../shared/pull-requests'
import { api } from '../app/api'
import { usePluginStates } from '../composables/use-plugin-states'
import { m } from '../composables/use-i18n'
import { useEnvironmentStore } from './environment'
import { useStartTargetsStore } from './start-targets'
import { useViewStore } from './view'
import { useWorkContextAssignmentsStore } from './work-context-assignments'
import { useWorkContextSessionsStore } from './work-context-sessions'
import { useWorkContextsStore } from './work-contexts'
import { usePullRequestsStore } from './pull-requests'

import { readableFailure } from '../errors/readable-error'
import type { Failure } from '../../../shared/failure'
import type { StartSessionResult } from '../../../shared/session'
import { useDialogsStore } from './dialogs'
import { useNoticesStore } from './notices'

export interface Destination {
  path: string
  contextId?: string | undefined
  prId?: string | undefined
}
type Choice = Destination | undefined | null

/** undefined behält den bisherigen Start (ohne Git). null blockiert ihn, insbesondere bei verlorener Kopie. */
export const usePersonalTargetStore = defineStore('personal-target', () => {
  const environment = useEnvironmentStore()
  const { running } = usePluginStates()
  const root = computed(() => environment.environment?.path)
  const enabled = computed(() => !!root.value && running.value.has('pull-requests'))
  const current = shallowRef<PersonalTarget>()
  const unavailable = shallowRef('')
  const failed = shallowRef(false)
  const reason = shallowRef<PrReason>()
  /** Warum es die Kopie nicht gibt, in Worten. */
  const problem = computed(() => {
    const { problems, unavailable: other } = m().workContexts.personal
    return problems[reason.value as keyof typeof problems] ?? other
  })
  const platform = pathPlatformFor(api.host.id)
  watch(
    [root, enabled],
    () => {
      failed.value = false
      useStartTargetsStore().remember()
      current.value = undefined
      unavailable.value = ''
      pending = undefined
    },
    { flush: 'sync' }
  )
  let pending: { root: string; request: Promise<Choice> } | undefined
  const isPersonal = (path: string) =>
    !!current.value?.pr.worktree && sameFolder(path, current.value.pr.worktree, platform)

  function setTarget(value: PersonalTarget): Choice {
    const { pr } = value
    if (!pr.worktree || !pr.contextId || pr.closed || pr.merged) {
      failed.value = true
      reason.value = pr.closed || pr.merged ? 'blocked' : 'missing'
      return null
    }
    const first = current.value?.pr.id !== pr.id
    current.value = value
    failed.value = false
    useStartTargetsStore().remember(pr.worktree)
    if (first) {
      const contexts = useWorkContextsStore()
      if (contexts.loaded) void contexts.load().catch(() => undefined)
      void useWorkContextAssignmentsStore().load()
    }
    return { path: pr.worktree, contextId: pr.contextId, prId: pr.id }
  }
  async function load(at: string): Promise<Choice> {
    try {
      const reply = await requestClient(api).personal()
      if (root.value !== at || !enabled.value) return null
      unavailable.value = ''
      reason.value = undefined
      if ('value' in reply) return setTarget(reply.value)
      reason.value = reply.reason
      if (reply.reason === 'unsupported') {
        unavailable.value = at
        current.value = undefined
        useStartTargetsStore().remember()
        failed.value = false
        return undefined
      }
    } catch {
      if (root.value === at) reason.value = undefined
      // Ein Fehler beim Ermitteln der Kopie ist keine Freigabe für den Hauptordner.
    }
    if (root.value === at) failed.value = true
    return null
  }
  function refresh() {
    const at = root.value
    if (!enabled.value || !at) return Promise.resolve(undefined)
    if (pending?.root === at) return pending.request
    const request = load(at).finally(() => {
      if (pending?.request === request) pending = undefined
    })
    pending = { root: at, request }
    return request
  }

  function chosenContext() {
    const view = useViewStore().view
    if (view.kind === 'workContext') return view.id
    if (isRequestsPage(view.kind)) return usePullRequestsStore().selected?.contextId ?? undefined
    return undefined
  }
  function contextPath(id: string): Destination | undefined {
    const prs = usePullRequestsStore()
    const selected = isRequestsPage(useViewStore().view.kind)
      ? prs.selected?.id
      : useStartTargetsStore().selected.get(id)
    const linked = prs.items.filter((p) => p.contextId === id && !p.closed && !p.merged && p.worktree)
    const pr = linked.find((p) => p.id === selected) ?? linked[0]
    if (pr?.worktree) return { path: pr.worktree, contextId: id, prId: pr.id }
    const assigned = useWorkContextAssignmentsStore()
      .of(id)
      .find((row) => row.status === 'present')
    if (assigned) return { path: assigned.path, contextId: id }
    return undefined
  }
  const preferred = computed(() => {
    if (!enabled.value) return
    const selection = useStartTargetsStore()
    if (selection.preview) return selection.preview
    const id = chosenContext()
    return id ? contextPath(id)?.path : (selection.explicit ?? current.value?.pr.worktree ?? undefined)
  })

  /** Was die letzte Ablehnung sagte; ohne sie brach der Nutzer ab. */
  let refusal: string | undefined
  function warning(text = problem.value) {
    refusal = text
    useNoticesStore().showNotice(m().workContexts.personal.title, text)
    return null
  }
  async function checked(at: string): Promise<Choice> {
    const target = await refresh()
    if (target === null) return warning()
    if (!target) return undefined
    if (!current.value || root.value !== at || !enabled.value) return null
    return confirmSync(current.value, target, at)
  }
  async function confirmSync(value: PersonalTarget, target: Destination, at: string) {
    const { sync, pr } = value
    if (sync === 'busy') return warning(m().workContexts.personal.busy)
    if (sync === 'current' || sync === 'advanced') return target
    const labels = m().workContexts.personal
    const confirmed = await useDialogsStore().confirm({
      title: pr.branch ?? labels.title,
      body: labels[sync],
      action: labels.continueHere,
      preferCancel: true
    })
    return confirmed && root.value === at && current.value?.pr.id === pr.id ? target : null
  }
  function explicitChoice(path: string, contextId?: string, id?: string) {
    const context = contextId ? contextPath(contextId) : undefined
    return context && sameFolder(context.path, path, platform) ? context : { path, contextId: id }
  }
  async function forContext(at: string, id: string): Promise<Choice> {
    const result = contextPath(id)
    if (id === current.value?.pr.contextId && (!result || isPersonal(result.path))) return checked(at)
    if (result) return result
    const check = await refresh()
    if (check === undefined) return undefined
    if (check?.contextId === id) return checked(at)
    return warning()
  }
  /** Eine bestehende Auswahl hat Vorrang. Ein fehlgeschlagener Abgleich wechselt nie in den Hauptordner. */
  async function destination(path?: string, id?: string): Promise<Choice> {
    const at = root.value
    if (!at || !enabled.value) return undefined
    const contextId = id ?? chosenContext()
    if (contextId && !path) return forContext(at, contextId)
    const selection = useStartTargetsStore()
    return forPath(at, path ?? selection.preview ?? selection.explicit, contextId, id)
  }
  async function forPath(at: string, explicit?: string, contextId?: string, id?: string): Promise<Choice> {
    if (explicit && !isPersonal(explicit)) return explicitChoice(explicit, contextId, id)
    const result = await checked(at)
    if (!explicit || !result) return explicit ? null : result
    return sameFolder(result.path, explicit, platform) ? result : warning()
  }
  async function attach(session: string, target: Destination) {
    if (!target.contextId) return true
    const contexts = useWorkContextSessionsStore()
    if (!(await contexts.choose(session, target.contextId)) || contexts.blocks(session)) return false
    return !target.prId || linkSession(session, target)
  }
  async function linkSession(session: string, target: Destination) {
    const prs = usePullRequestsStore()
    await prs.load()
    if (prs.problem) return false
    const pr = prs.items.find((item) => item.id === target.prId)
    if (!pr || pr.closed || pr.merged || pr.worktree !== target.path || pr.contextId !== target.contextId) return false
    return pr.sessions?.includes(session) || prs.change({ kind: 'link-session', id: pr.id, session })
  }
  function shell(start: (worktree?: { worktree: string }) => void) {
    if (!enabled.value || unavailable.value === root.value) return start()
    void destination().then((choice) => {
      if (choice === null) return
      if (!choice || choice.path === root.value) start()
      else start({ worktree: choice.path })
    })
  }
  type Input = Parameters<typeof api.newSession.start>[0]
  function terminalChoice(request: Input['request']) {
    if (!managed.value || request?.folder || request?.worktree?.kind === 'new') return undefined
    return destination(request?.worktree?.path)
  }
  function place(input: Input, choice: Destination | undefined) {
    if (!choice || input.request?.worktree || choice.path === root.value) return
    input.request = {
      folder: '',
      name: '',
      prompt: '',
      remember: false,
      ...input.request,
      worktree: { kind: 'existing', path: choice.path }
    }
  }
  function notStarted(valid: boolean): Failure {
    if (valid && refusal !== undefined) return { kind: 'checkout-unavailable', message: refusal }
    return { kind: 'worktree-cancelled', message: m().start.steps.cancelled.worktree }
  }
  async function startTerminal(input: Input, valid: () => boolean): Promise<StartSessionResult> {
    refusal = undefined
    const choose = terminalChoice(input.request)
    const choice = choose ? await choose : undefined
    if (choice === null || (choose && !valid())) return { ok: false, failure: notStarted(valid()) }
    place(input, choice)
    const result = await api.newSession
      .start(input)
      .catch((error: unknown) => ({ ok: false as const, failure: readableFailure(error) }))
    if (result.ok && choice?.contextId)
      void attach(result.sessionId, choice)
        .then((linked) => {
          if (!linked) warning()
        })
        .catch(() => warning())
    return result
  }
  const managed = computed(() => enabled.value && unavailable.value !== root.value)
  return {
    startTerminal,
    projectRoot: root,
    enabled,
    managed,
    current,
    failed,
    problem,
    preferred,
    refresh,
    destination,
    attach,
    isPersonal,
    shell
  }
})
