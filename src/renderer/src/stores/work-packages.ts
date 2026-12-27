import { requestClient } from '../pull-requests/client'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { LINK_LIMITS, validRef } from '../../../shared/work-contexts/links'
import type { PullRequest } from '../../../shared/pull-requests'
import { usePluginStates } from '../composables/use-plugin-states'
import { useWorktreesStore } from './worktrees'
import { usePullRequestsStore } from './pull-requests'
import { api } from '../app/api'
import { useWorkContextAssignmentsStore } from './work-context-assignments'
import { useWorkContextLifecycleStore } from './work-context-lifecycle'
import { useWorkContextsStore } from './work-contexts'

interface PendingPackage {
  title: string
  paths: string[]
  id: string
  checkout: string
  source?: { branch: string; base: string }
  operationId: string
  assigned: boolean
}

/** Ein Paket ist ein Arbeitsstand mit einer eigenen Arbeitskopie und festen Ticketverweisen.
 * Bei Teilfehlern setzt der nächste Versuch am letzten bestätigten Schritt an. */
export const useWorkPackagesStore = defineStore('work-packages', () => {
  const assignments = useWorkContextAssignmentsStore()
  const contexts = useWorkContextsStore()
  const lifecycle = useWorkContextLifecycleStore()
  const pending = ref<PendingPackage>()
  const savedId = ref('')
  const trees = useWorktreesStore()
  const prs = usePullRequestsStore()
  const { running } = usePluginStates()
  const enabled = computed(() => running.value.has('pull-requests'))
  const draftFailed = ref(false)
  const savedPr = ref<PullRequest>()
  const packagesPr = (id: string) => prs.items.filter((p) => p.contextId === id && p.local && !p.merged && !p.closed)
  function primary(id: string) {
    const choices = assignments
      .of(id)
      .slice()
      .sort((a, b) => a.created - b.created)
    const first = choices[0]
    return first?.status === 'present' && first.created !== choices[1]?.created ? first.path : undefined
  }
  function draftOf(id: string) {
    const path = primary(id)
    return path ? packagesPr(id).find((p) => p.worktree === path) : undefined
  }
  async function loadDrafts() {
    if (!enabled.value) return false
    await Promise.all([assignments.load(), prs.load()])
    return !prs.problem && !prs.loading && !!prs.snapshot
  }
  async function extend(p: PullRequest, paths: string[]) {
    const tickets = [...new Set([...p.tickets, ...paths])]
    if (tickets.length === p.tickets.length) return p
    if (
      !(await prs.change({
        kind: 'edit',
        id: p.id,
        title: p.title,
        description: p.description,
        tickets,
        copyPackageTickets: tickets.filter((path) => !p.tickets.includes(path))
      }))
    )
      return
    return prs.items.find((item) => item.id === p.id)
  }
  function legacySource(checkout: string) {
    const tree = trees.worktrees.find((t) => t.path === checkout)
    if (tree?.branch && tree.base) return { branch: tree.branch, base: tree.base }
    return
  }
  async function ensureDraft(job: PendingPackage, tickets: string[]) {
    if (!(await loadDrafts())) return
    const checkout = job.checkout || primary(job.id)
    if (!checkout) return
    const existing = packagesPr(job.id).find((p) => p.worktree === checkout)
    if (existing) return extend(existing, tickets)
    if (packagesPr(job.id).some((pr) => !pr.worktree)) return
    const source = job.source ?? legacySource(checkout)
    if (!source) return
    const result = await requestClient(api).create({
      contextId: job.id,
      title: job.title,
      description: '',
      copyPackageTickets: tickets,
      tickets,
      reuse: true,
      ...source
    })
    if ('reason' in result) return
    await prs.load()
    return result.value
  }
  const busy = ref(false)
  const incomplete = ref('')
  const targets = computed(() =>
    contexts.contexts.filter((row) => row.purpose === 'package' && row.state === 'active' && !row.damaged)
  )
  async function load() {
    return !!(await contexts.load())
  }

  async function prepare(job: PendingPackage) {
    if (!job.checkout) {
      const result = await api.newSession.packageWorktree({ title: job.title })
      if (!result.ok) {
        incomplete.value = result.incomplete ?? ''
        return false
      }
      job.checkout = result.path
      job.source = { branch: result.branch, base: result.base }
    }
    if (!job.id) {
      const context = await contexts.add(job.title, [], undefined, job.operationId)
      if (!context) return false
      job.id = context.id
    }
    job.assigned = await assignments.assign(job.id, job.checkout)
    return job.assigned
  }

  async function attach(job: PendingPackage) {
    const links = await lifecycle.loadLinks(job.id)
    if (!links) return false
    const known = new Set(links.filter((link) => link.kind === 'ticket').map((link) => link.ref))
    const missing = job.paths.filter((path) => !known.has(path))
    if (missing.length + links.length > LINK_LIMITS.links) return false
    for (const path of missing) {
      const result = await api.workContexts.link({ id: job.id, link: { kind: 'ticket', ref: path } })
      if ('reason' in result) return false
    }
    await Promise.all([lifecycle.loadLinks(job.id), contexts.load()])
    if (!enabled.value) return true
    if (!known.size && !missing.length) return false
    draftFailed.value = true
    savedPr.value = await ensureDraft(job, [...known, ...missing])
    draftFailed.value = !savedPr.value
    return !!savedPr.value
  }

  function validTickets(paths: string[], target: string) {
    if (!paths.length) return !!target && enabled.value
    return (
      paths.length <= LINK_LIMITS.links &&
      paths.every((path) => validRef('ticket', path) && path.length <= LINK_LIMITS.ref)
    )
  }
  async function plan(title: string, target: string, selected: string[]): Promise<PendingPackage | undefined> {
    const paths = [...new Set(selected)]
    if (!validTickets(paths, target)) return
    if (!(await load())) return
    const current = targets.value.find((row) => row.id === target)
    if (target && !current) return
    return {
      operationId: crypto.randomUUID(),
      title: current?.title ?? title,
      paths,
      id: target,
      checkout: '',
      assigned: !!target
    }
  }
  async function save(title: string, target: string, selected: string[]) {
    if (busy.value || incomplete.value) return false
    busy.value = true
    try {
      pending.value ??= await plan(title, target, selected)
      const job = pending.value
      if (!job) return false
      if (!job.assigned && !(await prepare(job))) return false
      if (!(await attach(job))) return false
      savedId.value = job.id
      pending.value = undefined
      return true
    } catch {
      return false
    } finally {
      busy.value = false
    }
  }

  function reset() {
    if (busy.value) return
    pending.value = undefined
    incomplete.value = ''
    savedPr.value = undefined
    draftFailed.value = false
  }
  return {
    savedId,
    savedPr,
    enabled,
    draftOf,
    draftFailed,
    loadDrafts,
    load,
    targets,
    pending,
    busy,
    incomplete,
    save,
    reset
  }
})
