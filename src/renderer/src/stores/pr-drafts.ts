import { prPrompts, savedRevision, type PrPrompt } from './pr-prompt'
import { requestClient } from '../pull-requests/client'
import { useStartTargetsStore } from './start-targets'
import { defineStore } from 'pinia'
import { reactive } from 'vue'
import { api } from '../app/api'
import { useWorkContextsStore } from './work-contexts'
import { useWorkContextSessionsStore } from './work-context-sessions'
import { useNativeChatStore } from './native-chat'
import { useRightSidebarStore } from './right-sidebar'
import { canApprove, nextOptions, selectModel } from '../sessions/native-options'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import type { PrDamage, PullRequest, PrCreate, PrInspection } from '../../../shared/pull-requests'
import type { SessionId } from '../../../shared/brands'
import type { NewLink } from '../../../shared/work-contexts/links'
import { useProviderSettingsStore } from './provider-settings'
import { usePullRequestsStore } from './pull-requests'
import { useWorkContextLifecycleStore } from './work-context-lifecycle'
import { targets } from '../../../shared/provider-settings'

function assignedContext(input: Submission, draft: PrDraft) {
  return input.pr?.contextId ?? input.contextId ?? draft.context
}
interface Submission {
  pr?: PullRequest | undefined
  contextId?: string | undefined
  fields: Omit<PrCreate, 'contextId'>
  planningPath?: string | undefined
  review?: { path: string; head: string; base: string; diff?: string } | undefined
}
function canSubmit(draft: PrDraft, input: Submission) {
  if (draft.busy || draft.submitted || !draft.prompt.trim()) return false
  if (!draft.created || sameMetadata(draft.created, input.fields)) return true
  draft.error = 'conflict'
  return false
}
function sameMetadata(pr: PullRequest, fields: Submission['fields']) {
  return (
    pr.title === fields.title &&
    pr.description === fields.description &&
    pr.base === fields.base &&
    pr.branch === fields.branch &&
    JSON.stringify(pr.tickets) === JSON.stringify(fields.tickets)
  )
}
function sameReview(review: NonNullable<Submission['review']>, inspection: PrInspection) {
  return (
    !!review.head &&
    review.head === inspection.head &&
    review.base === inspection.base &&
    (review.diff === undefined || review.diff === inspection.diff)
  )
}
function reviewPrompt(prompt: string, review: NonNullable<Submission['review']>) {
  return [prompt.trim(), review.head + ' → ' + review.base, review.diff].filter(Boolean).join('\n\n')
}
interface PrDraft extends PrPrompt {
  links: NewLink[]
  reuse?: string | undefined
  title: string
  description: string
  branch: string
  base: string
  tickets: string
  model?: string | undefined
  approval?: boolean | undefined
  provider: string
  /** Das Konto der schon geöffneten Session: Sie bleibt darin, auch wenn das Standardkonto wechselt. */
  instance?: string
  /** Neben dieser beschädigten Akte entstand kein Pull Request (E298); `error` ist dann `create`. */
  damage?: PrDamage | undefined
  context?: string
  created?: PullRequest
  session?: SessionId
  submitted?: boolean
}

/** Teilerfolge bleiben im Fenster am jeweiligen Entwurf. Eine unklare Sendung wird nie wiederholt. */
export const usePrDraftsStore = defineStore('pr-drafts', () => {
  const drafts = reactive(new Map<string, PrDraft>())
  const selected = useStartTargetsStore().selected
  function get(key: string, provider = targets.claudeChat.instanceId) {
    if (!drafts.has(key))
      drafts.set(key, {
        composer: key,
        links: [],
        prompt: '',
        title: '',
        description: '',
        branch: '',
        base: '',
        tickets: '',
        provider,
        busy: false
      })
    return drafts.get(key)!
  }
  const { restorePrompt, savePrompt, warnUnclear } = prPrompts()
  const timers = new WeakMap<PrDraft, ReturnType<typeof setTimeout>>()
  function autosave(draft: PrDraft) {
    clearTimeout(timers.get(draft))
    timers.set(
      draft,
      setTimeout(() => persist(draft), 450)
    )
  }
  function persist(draft: PrDraft) {
    if (draft.busy || draft.submitted || drafts.get(draft.composer) !== draft) return
    void savePrompt(draft).then((ok) => {
      if (!ok && !draft.busy) draft.error ??= 'session'
    })
  }
  async function active(id: string) {
    const context = await api.workContexts.read({ id })
    return 'value' in context && (context.value.state ?? 'active') === 'active'
  }
  async function matches(pr: PullRequest) {
    const listed = await requestClient(api).list()
    if (!('value' in listed)) return false
    return listed.value.items.some(
      (item) =>
        item.id === pr.id &&
        item.base === pr.base &&
        item.branch === pr.branch &&
        item.worktree === pr.worktree &&
        item.contextId === pr.contextId &&
        !item.closed &&
        !item.merged
    )
  }
  async function linkAll(draft: PrDraft, id: string) {
    while (draft.links.length) {
      if (!(await useWorkContextLifecycleStore().link(id, { ...draft.links[0]! }))) return false
      draft.links.shift()
    }
    return true
  }
  async function prepareContext(draft: PrDraft, context: string | undefined, title: string) {
    const id = context ?? draft.context ?? (await useWorkContextsStore().add(title, [], 'feature'))?.id
    if (!id) {
      draft.error = 'context'
      return
    }
    draft.context = id
    if (!(await linkAll(draft, id))) {
      draft.error = 'context'
      return
    }
    return id
  }
  async function create(draft: PrDraft, context: string | undefined, fields: Omit<PrCreate, 'contextId'>) {
    const id = await prepareContext(draft, context, fields.title)
    if (!id) return
    const result = await requestClient(api).create({ ...fields, contextId: id })
    if ('reason' in result) {
      draft.error = result.reason === 'conflict' ? 'conflict' : 'create'
      draft.damage = result.damage
      return
    }
    // Auch nach geändertem Prompt bleiben die ursprünglichen Titel- und Branchvorschläge fest.
    draft.title = result.value.title
    draft.base = result.value.base ?? fields.base
    draft.branch = result.value.branch ?? fields.branch
    draft.description = result.value.description
    draft.tickets = result.value.tickets.join(', ')
    draft.created = result.value
    return draft.created
  }
  async function open(draft: PrDraft, path: string, providerId: string) {
    const folders = await api.native.folders()
    if ('reason' in folders) return
    const folder = folders.value.find((item) => sameFolder(item.path, path, pathPlatformFor(api.host.id)))
    if (!folder || (folder.busy && draft.approval)) return
    if (draft.session) return draft.session
    const reply = await api.native.open({
      folder: folder.key,
      providerId,
      composer: draft.composer,
      revision: savedRevision(draft)
    })
    if ('reason' in reply) {
      if (reply.reason === 'busy' && savedRevision(draft)) draft.error = 'preparedBusy'
      return
    }
    draft.session = reply.value.snapshot.sessionId
    draft.instance = providerId
    return draft.session
  }
  async function associate(pr: PullRequest, session: string) {
    const store = usePullRequestsStore()
    await store.load()
    const known = store.items.find((p) => p.id === pr.id)
    if (
      store.problem ||
      known?.contextId !== pr.contextId ||
      known.worktree !== pr.worktree ||
      known.merged ||
      known.closed
    )
      return false
    return known.sessions?.includes(session) || store.change({ kind: 'link-session', id: pr.id, session })
  }
  async function chatOptions(draft: PrDraft, instance: string) {
    const capabilities = await api.native.capabilities(instance)
    if (!('value' in capabilities)) return
    const options = nextOptions(capabilities.value)
    if (!options) return
    if (draft.model) {
      const model = capabilities.value.models.find((item) => item.id === draft.model)
      if (!model) return
      options.model = model.id
      options.effort = selectModel(model, null).effort
    }
    if (draft.approval) {
      if (!canApprove(capabilities.value)) return
      options.profile = 'approval'
    }
    return options
  }
  async function sessionAt(sessionId: SessionId, path: string) {
    const session = (await api.native.overview()).sessions.find((item) => item.id === sessionId)
    return session && sameFolder(session.cwd, path, pathPlatformFor(api.host.id)) ? session : undefined
  }
  async function linkedSession(sessionId: SessionId, contextId: string, path: string, pr?: PullRequest) {
    const links = useWorkContextSessionsStore()
    if (!(await links.choose(sessionId, contextId))) return undefined
    const chosen = links.chosenTarget(sessionId, contextId)
    const session = await sessionAt(sessionId, path)
    if (!chosen || !session) return undefined
    await links.waitForPreview(contextId)
    if (!chosen()) return undefined
    if (pr) {
      if (!(await associate(pr, sessionId))) return undefined
      // Auch während der Zuordnung am PR kann die Liste die Rechte neu abfragen.
      await links.waitForPreview(contextId)
    }
    return { session, chosen }
  }
  async function release(draft: PrDraft, sessionId: SessionId, pr?: PullRequest) {
    const removed = await api.native.composerDraft({ composer: draft.composer, cancel: sessionId })
    if ('reason' in removed) return
    draft.submitted = false
    delete draft.session
    const links = useWorkContextSessionsStore()
    await links.detach(sessionId)
    if (pr) await usePullRequestsStore().change({ kind: 'unlink-session', id: pr.id, sessions: [sessionId] })
  }
  async function start(
    draft: PrDraft,
    contextId: string,
    path: string,
    pr?: PullRequest,
    review?: Submission['review']
  ) {
    const instance = draft.instance ?? (await useProviderSettingsStore().startInstance(draft.provider))
    if (!instance) return false
    const options = await chatOptions(draft, instance)
    if (!options) return false
    if (review && options.profile !== 'read-only') return false
    const sessionId = await open(draft, path, instance)
    if (!sessionId) return false
    const linked = await linkedSession(sessionId, contextId, path, pr)
    if (!linked?.chosen()) {
      draft.submitted = false
      await release(draft, sessionId, pr)
      return false
    }
    const { session } = linked
    draft.submitted = true
    const reply = await useNativeChatStore().start({
      sessionId,
      commandId: crypto.randomUUID(),
      prompt: review ? reviewPrompt(draft.prompt, review) : draft.prompt.trim(),
      references: [],
      options
    })
    if ('reason' in reply) {
      if (['unclear', 'connection-lost', 'invalid-result', 'timeout'].includes(reply.reason)) {
        await useRightSidebarStore().showSession(session)
        return false
      }
      await release(draft, sessionId, pr)
      if (draft.submitted) await useRightSidebarStore().showSession(session)
      return false
    }
    await useRightSidebarStore().showSession(session)
    return true
  }
  async function reviewTarget(pr: PullRequest | undefined, review: NonNullable<Submission['review']>) {
    if (!pr?.contextId || pr.worktree || !pr.platform || !review.path) return
    if (!(await matches(pr))) return
    const inspected = await requestClient(api).inspect({ id: pr.id })
    if ('reason' in inspected || !sameReview(review, inspected.value)) return
    return { id: pr.contextId, path: review.path, pr }
  }
  async function target(draft: PrDraft, input: Submission) {
    const id = assignedContext(input, draft)
    if (id && !(await active(id))) return
    if (input.review) return reviewTarget(input.pr, input.review)
    if (input.planningPath && input.contextId) return { id: input.contextId, path: input.planningPath, pr: undefined }
    return currentTarget(draft, input)
  }
  async function currentTarget(draft: PrDraft, input: Submission) {
    const existing = input.pr ?? draft.created
    if (existing && !(await matches(existing))) return
    const pr = existing ?? (await create(draft, input.contextId, input.fields))
    return destination(pr)
  }
  function destination(pr?: PullRequest) {
    if (!pr?.contextId || !pr.worktree || pr.closed || pr.merged) return
    return { id: pr.contextId, path: pr.worktree, pr }
  }
  function finish(key: string, draft: PrDraft) {
    const revision = savedRevision(draft)
    if (revision) void api.native.composerDraft({ composer: draft.composer, clear: revision }).catch(() => undefined)
    drafts.delete(key)
  }
  async function submit(key: string, input: Submission) {
    const draft = get(key)
    if (!canSubmit(draft, input)) return
    if (draft.unclearPrompt?.trim() === draft.prompt.trim()) {
      warnUnclear(draft, draft.prompt)
      return
    }
    draft.busy = true
    draft.error = undefined
    draft.damage = undefined
    try {
      const saved = await savePrompt(draft, true)
      if (saved !== true) {
        draft.error ??= saved || 'session'
        return
      }
      const resolved = await target(draft, input)
      if (!resolved) {
        draft.error ??= 'checkout'
        return
      }
      const { id, path, pr } = resolved
      if (!(await start(draft, id, path, pr, input.review))) {
        draft.error ??= draft.submitted ? 'unknown' : 'session'
        return
      }
      if (pr) selected.set(id, pr.id)
      finish(key, draft)
      return { id, pr }
    } catch {
      draft.error = draft.submitted ? 'unknown' : 'session'
      return
    } finally {
      draft.busy = false
    }
  }
  return { get, submit, selected, restorePrompt, autosave }
})
