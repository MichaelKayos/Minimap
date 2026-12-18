import { inbox, type InboxTranscriptResult } from '../../../shared/contract/inbox'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { Sessions } from '../../sessions'
import {
  postFromInbox,
  createInboxSearch,
  type InboxAccess,
  type InboxBackground,
  diagnoseInbox,
  archiveInactive,
  answerInboxQuestion,
  createInboxThreadWriter,
  emptyDeliverySnapshot,
  emptyInboxSnapshot,
  previewInboxProfile,
  saveInboxProfile,
  type AutopilotQuestions,
  type InboxCoordinator,
  type InboxDelivery,
  type InboxReadModel,
  type InboxThreadWriter
} from '../../agent-inbox'
import { readAgentProfile } from '../../agent-profiles'
import { safeParse } from 'valibot'
import { chatDraftSchema, type ChatDraft, type IgnoreChatResult } from '../../../shared/agent-inbox/chat-writes'
import { isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { DeliveryCommandResult } from '../../../shared/agent-inbox/delivery'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { inboxViewRoutes } from './inbox-view'
import { createReviewThreads } from '../../workflow'
import type { AppRouter } from '../sender'

function draftKey(root: AbsolutePath, threadId: string): string {
  return JSON.stringify([root, threadId])
}

function readDraft(data: AppData, key: string): ChatDraft | null {
  try {
    const drafts = data.read(APP_FILES.inboxDrafts)
    const parsed = safeParse(chatDraftSchema, isRecord(drafts) ? drafts[key] : undefined)
    return parsed.success ? parsed.output : null
  } catch {
    return null
  }
}

function writeDraft(data: AppData, key: string, draft: ChatDraft | null): IgnoreChatResult {
  try {
    data.setKey(APP_FILES.inboxDrafts, key, draft ?? undefined)
    return { ok: true }
  } catch {
    return { reason: 'failed' }
  }
}

export function routeInbox(
  router: AppRouter,
  model: InboxReadModel,
  registry: Pick<WindowRegistry, 'environmentOf'> & Partial<Pick<WindowRegistry, 'environmentPages'>>,
  scopeOf: ScopeOf,
  delivery?: InboxDelivery,
  files?: EnvironmentFiles,
  appData?: AppData,
  writer: InboxThreadWriter | undefined = files && createInboxThreadWriter(files),
  readHistory?: Sessions['sessionHistory'],
  autopilot?: AutopilotQuestions,
  coordinator?: InboxCoordinator,
  access?: InboxAccess,
  background?: InboxBackground
) {
  async function rootOf(sender: Connection) {
    const context = registry.environmentOf(sender)?.path
    if (!context || !coordinator) return context
    const root = await coordinator.writable(context)
    return !sender.isClosed() && registry.environmentOf(sender)?.path === context ? root : undefined
  }
  async function historyRoot(sender: Connection) {
    const context = registry.environmentOf(sender)?.path
    if (!context || !coordinator) return context
    const found = await coordinator.resolve(context)
    if (sender.isClosed() || registry.environmentOf(sender)?.path !== context) return
    // Ein verwaistes Fenster darf die eigene Historie lesen, nie dort neu anlegen.
    return 'value' in found ? found.value.root : context
  }
  const search = createInboxSearch()
  const deferrals = new WindowPart<ReturnType<InboxReadModel['reminders']['watch']>>()
  const subscriptions = new WindowPart<ReturnType<InboxReadModel['subscribe']>>()
  const deliverySubscriptions = new WindowPart<Disposable>()
  const unavailable: DeliveryCommandResult = { reason: 'unavailable' }

  async function followDelivery(sender: Connection) {
    const root = await rootOf(sender)
    if (!root || !delivery) return undefined
    deliverySubscriptions.of(scopeOf(sender), () =>
      delivery.subscribe(root, (snapshot) => publish(sender, inbox.deliveriesChanged, snapshot))
    )
    return root
  }

  async function sameEnvironment(sender: Connection, root: AbsolutePath) {
    return !sender.isClosed() && (await rootOf(sender)) === root
  }

  async function ownsTranscript(root: AbsolutePath | undefined, id: SessionId): Promise<boolean> {
    return root !== undefined && Boolean(await delivery?.ownsSession(root, id))
  }

  async function readTranscript(
    sender: Connection,
    root: AbsolutePath | undefined,
    id: SessionId,
    historyOf: Sessions['sessionHistory']
  ): Promise<InboxTranscriptResult> {
    if (!root || !(await sameEnvironment(sender, root))) return { reason: 'missing' }
    try {
      return { ok: true, history: await historyOf(id) }
    } catch {
      return { reason: 'unavailable' }
    }
  }

  async function post(input: Parameters<typeof postFromInbox>[1], sender: Connection) {
    const context = registry.environmentOf(sender)?.path
    const root = await rootOf(sender)
    if (!context || !root || !writer) return { reason: 'unavailable' } as const
    const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
    return postFromInbox({ context, snapshot: model.current(root), writer, coordinator, live, appData }, input)
  }
  const views = inboxViewRoutes(rootOf, registry, appData)
  return router.area(inbox, {
    ...views,
    ...createReviewThreads(registry, appData, coordinator, post),
    async reviewRoles({ decision }, sender) {
      const context = registry.environmentOf(sender)?.path
      const failed = { reason: 'unavailable' } as const
      if (!context || !files || !coordinator || !access) return failed
      const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
      const result = await coordinator.run(context, ({ root, id }) =>
        access.roles.review(files, root, id, live, decision)
      )
      if ('reason' in result) return result.reason === 'changed' ? { reason: 'changed' as const } : failed
      return result
    },
    async background({ enabled }, sender) {
      const context = registry.environmentOf(sender)?.path
      if (!context || !background || !coordinator) return 'unavailable' as const
      return background.change(
        coordinator,
        context,
        () => !sender.isClosed() && registry.environmentOf(sender)?.path === context,
        enabled
      )
    },
    deferrals: async (_input, sender) => {
      const root = await historyRoot(sender)
      if (!root) return { revision: 0, entries: {} }
      return deferrals
        .of(scopeOf(sender), () =>
          model.reminders.watch(root, (state) => publish(sender, inbox.deferralsChanged, state))
        )
        .read()
    },
    defer: async (command, sender) => {
      const root = await rootOf(sender)
      const snapshot = root && model.current(root)
      return root && snapshot ? model.reminders.change(root, snapshot, command) : false
    },
    diagnose: async (action, sender) => {
      const context = registry.environmentOf(sender)?.path
      if (!context || !files || !coordinator || !access || !delivery) return { reason: 'unavailable' as const }
      const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
      return diagnoseInbox(context, action, { files, coordinator, access, delivery, model, search, live })
    },
    search: async ({ query }, sender) => {
      const root = await historyRoot(sender)
      const snapshot = root && model.current(root)
      if (!root || !snapshot) return []
      const rows = await delivery?.read(root)
      const seen = query.includes('is:') ? new Set((await views.viewMemory(undefined, sender)).seen) : undefined
      const results = await search(snapshot, query, rows?.deliveries ?? [], seen, model.reminders.read(root))
      return root === (await historyRoot(sender)) ? results : []
    },
    migrate: async (command, sender) => {
      const root = await rootOf(sender)
      return root && files && delivery ? delivery.migrate(root, files, command) : { reason: 'unavailable' as const }
    },
    openProfile: async ({ id }, sender) => {
      const root = await rootOf(sender)
      return files && root ? readAgentProfile(files, root, id) : { reason: 'failed' }
    },
    previewProfile: async (input, sender) => {
      const root = await rootOf(sender)
      if (!files || !root) return { reason: 'failed' as const }
      const result = await previewInboxProfile(files, root, input)
      return (await sameEnvironment(sender, root)) ? result : { reason: 'failed' as const }
    },
    saveProfile: async (input, sender) => {
      const root = await rootOf(sender)
      return files && root ? saveInboxProfile(files, root, input) : { reason: 'failed' }
    },
    list: async (_input, sender) => {
      const root = await historyRoot(sender)
      if (!root) return emptyInboxSnapshot
      const subscription = subscriptions.of(scopeOf(sender), () =>
        model.subscribe(root, (snapshot) => publish(sender, inbox.changed, snapshot))
      )
      await followDelivery(sender)
      return subscription.read()
    },
    deliveries: async (_input, sender) => {
      const root = await followDelivery(sender)
      return root && delivery ? delivery.read(root) : emptyDeliverySnapshot
    },
    transcript: async (id, sender): Promise<InboxTranscriptResult> => {
      const root = await followDelivery(sender)
      if (!readHistory || !(await ownsTranscript(root, id))) return { reason: 'missing' }
      return readTranscript(sender, root, id, readHistory)
    },
    deliveryProvider: async (_input, sender) => {
      const root = await followDelivery(sender)
      return root && delivery ? delivery.probeProvider() : { authStatus: 'unknown' as const }
    },
    controlDelivery: async (command, sender) => {
      const root = await followDelivery(sender)
      return root && delivery ? delivery.control(root, command) : unavailable
    },
    configureDelivery: async ({ settings }, sender) => {
      const root = await followDelivery(sender)
      return root && delivery ? delivery.configure(root, settings) : unavailable
    },
    manageChain: async (command, sender) => {
      const root = await followDelivery(sender)
      return root && delivery ? delivery.manage(root, command) : unavailable
    },
    pauseThread: async ({ threadId, paused }, sender) => {
      const root = await followDelivery(sender)
      return root && delivery ? delivery.pauseThread(root, threadId, paused) : unavailable
    },
    createChat: post,
    sendMessage: post,
    archiveInactive: async (visible, sender) => {
      const context = registry.environmentOf(sender)?.path
      if (!context || !appData || !files || !coordinator || !writer || !delivery) return 0
      return archiveInactive({
        visible,
        context,
        data: appData,
        coordinator,
        writer,
        delivery,
        files,
        current: model.current,
        live: () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
      })
    },
    changeChat: async (input, sender) => {
      const root = await rootOf(sender)
      return root && writer ? writer.change(root, input) : { reason: 'unavailable' as const }
    },
    ignoreOffered: async (_input, sender) => {
      const root = await rootOf(sender)
      return root && writer ? writer.ignoreOffered(root) : false
    },
    ignoreChats: async (_input, sender) => {
      const root = await rootOf(sender)
      return root && writer ? writer.ignore(root) : { reason: 'unavailable' as const }
    },
    chatDraft: async ({ threadId }, sender) => {
      const root = await rootOf(sender)
      return root && appData ? readDraft(appData, draftKey(root, threadId)) : null
    },
    answerQuestion: async (input, sender) => {
      const context = registry.environmentOf(sender)?.path
      const root = await rootOf(sender)
      if (!context || !root || !writer) return { reason: 'unavailable' as const }
      const subscription = subscriptions.of(scopeOf(sender), () =>
        model.subscribe(root, (snapshot) => publish(sender, inbox.changed, snapshot))
      )
      const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
      const status = await delivery?.read(root)
      const snapshot = await subscription.read()
      // Auch bei V1 kann das Fenster während des letzten Lesens gewechselt haben.
      if (!(await sameEnvironment(sender, root)) || !live()) return { reason: 'unavailable' as const }
      return answerInboxQuestion(writer, root, snapshot, input, autopilot, {
        coordinator,
        context,
        deliveries: status?.deliveries ?? [],
        live
      })
    },
    saveChatDraft: async ({ threadId, draft }, sender) => {
      const root = await rootOf(sender)
      return root && appData ? writeDraft(appData, draftKey(root, threadId), draft) : { reason: 'unavailable' as const }
    }
  })
}
