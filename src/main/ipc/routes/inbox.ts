import type { ReviewProfile } from '../../ports/review-profile'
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
  startUnheard,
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
import type { InboxProfile } from '../../ports/inbox-profile'
import type { DeliveryCommandResult } from '../../../shared/agent-inbox/delivery'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { inboxViewRoutes } from './inbox-view'
import { createReviewThreads } from '../../workflow'
import { inboxReviewRoutes, inboxReviewThreads } from './inbox-review'
import { reviewReader } from './review-reader'
import type { AppRouter } from '../sender'

export function routeInbox(
  router: AppRouter,
  model: InboxReadModel,
  registry: Pick<WindowRegistry, 'environmentOf'> & Partial<Pick<WindowRegistry, 'environmentPages'>>,
  scopeOf: ScopeOf,
  delivery?: InboxDelivery,
  files?: EnvironmentFiles,
  inboxProfile?: InboxProfile,
  writer: InboxThreadWriter | undefined = files && createInboxThreadWriter(files),
  readHistory?: Sessions['sessionHistory'],
  autopilot?: AutopilotQuestions,
  coordinator?: InboxCoordinator,
  access?: InboxAccess,
  background?: InboxBackground,
  reviewProfile?: ReviewProfile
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
  const failures = new WindowPart<ReturnType<AutopilotQuestions['failures']['watch']>>()
  const subscriptions = new WindowPart<ReturnType<InboxReadModel['subscribe']>>()
  /** Je Fenster das Abo der Zustellung, mit dem Ordner des Fensters und seinem Stamm von damals. */
  const deliverySubscriptions = new WindowPart<Disposable & { context: AbsolutePath | undefined; root: AbsolutePath }>()
  /** Je Fenster das Abo der Zustellung, das noch auf seinen Stamm wartet, etwa während eines Commits (AGENT-35). */
  const awaitedDeliveries = new WindowPart<Disposable>()
  const unavailable: DeliveryCommandResult = { reason: 'unavailable' }

  async function followDelivery(sender: Connection) {
    const root = await rootOf(sender)
    if (!delivery) return undefined
    if (!root) return void awaitDelivery(sender, delivery)
    subscribeDelivery(sender, delivery, root)
    return root
  }

  function subscribeDelivery(sender: Connection, delivery: InboxDelivery, root: AbsolutePath) {
    deliverySubscriptions.of(scopeOf(sender), () => {
      const entry = delivery.subscribe(root, (snapshot) => publish(sender, inbox.deliveriesChanged, snapshot))
      return { dispose: () => entry.dispose(), context: registry.environmentOf(sender)?.path, root }
    })
  }

  /**
   * Der Stamm für einen Stopp: Er gilt ab dem Klick, darum genügt der Ordner, den dieses Fenster schon verfolgt. Die
   * Prüfung in `rootOf` scheitert während eines Commits, und bis dahin käme eine Antwort noch als „vorher fertig“ an.
   */
  async function stopRoot(sender: Connection) {
    const followed = deliverySubscriptions.find(scopeOf(sender))
    if (followed && followed.context === registry.environmentOf(sender)?.path) return followed.root
    return followDelivery(sender)
  }

  /** Das Fenster bekam gerade keinen Stamm: Steht er fest, bekommt es den Stand der Zustellung, ohne zu fragen. */
  function awaitDelivery(sender: Connection, delivery: InboxDelivery) {
    const context = registry.environmentOf(sender)?.path
    if (!context || !coordinator || sender.isClosed()) return
    awaitedDeliveries.of(scopeOf(sender), () =>
      delivery.follow(coordinator, context, ({ root }) => {
        if (sender.isClosed() || registry.environmentOf(sender)?.path !== context) return
        subscribeDelivery(sender, delivery, root)
        void delivery.read(root).then((snapshot) => publish(sender, inbox.deliveriesChanged, snapshot))
      })
    )
  }

  /**
   * Der Notstopp fragt nicht erst nach dem Stamm: Der steht während eines Commits nicht fest, und Git kann dauern
   * (AGENT-34). Einen Ordner, den dieses Fenster noch nicht verfolgt, nimmt ein zweiter Griff dazu; wartet sein Abo
   * noch, merkt ihn sich die Zustellung (agent-inbox/67).
   */
  async function stopAll(sender: Connection): Promise<DeliveryCommandResult> {
    if (!delivery || !registry.environmentOf(sender)) return unavailable
    const stopped = delivery.emergency()
    const scope = scopeOf(sender)
    if (deliverySubscriptions.find(scope) || awaitedDeliveries.find(scope)) return stopped
    await followDelivery(sender)
    return delivery.emergency()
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
      const read = await historyOf(id)
      return { ok: true, history: 'value' in read ? read.value : [] }
    } catch {
      return { reason: 'unavailable' }
    }
  }

  /** Der Leser dieses Fensters; alle Fenster und die Zustellung eines Stamms teilen sich dahinter einen. */
  const readerOf = (sender: Connection, root: AbsolutePath) =>
    subscriptions.of(scopeOf(sender), () =>
      model.subscribe(root, (snapshot) => publish(sender, inbox.changed, snapshot))
    )

  /** Der Nutzer schrieb diese Nachricht gerade: Der Leser sucht sie selbst und hält sie nie für Bestand. */
  function written(sender: Connection, root: AbsolutePath, id: string): void {
    if (!sender.isClosed()) void readerOf(sender, root).read(id)
  }

  async function post(input: Parameters<typeof postFromInbox>[1], sender: Connection) {
    const context = registry.environmentOf(sender)?.path
    const root = await rootOf(sender)
    if (!context || !root || !writer) return { reason: 'unavailable' } as const
    const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
    const posted = (id: string) => written(sender, root, id)
    const snapshot = model.current(root)
    return postFromInbox({ context, snapshot, writer, coordinator, live, inboxProfile, posted }, input)
  }
  const views = inboxViewRoutes(rootOf, registry, inboxProfile)
  // Dieselbe Umsetzung, die die Inbox dem Workflow anbietet (erweiterungen/27).
  const threads = inboxReviewThreads({ coordinator, model, data: reviewProfile })
  const conversations = createReviewThreads(reviewProfile, threads)
  return router.area(inbox, {
    ...views,
    reviewThreads: (_input, sender) => conversations.reviewThreads(reviewReader(registry, sender)),
    reviewThread: (query, sender) => conversations.reviewThread(query, reviewReader(registry, sender)),
    ...inboxReviewRoutes(registry, reviewProfile, threads, post),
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
    questionFailures: async (_input, sender) => {
      const root = await historyRoot(sender)
      if (!root || !autopilot) return {}
      return failures
        .of(scopeOf(sender), () =>
          autopilot.failures.watch(root, (state) => publish(sender, inbox.questionFailuresChanged, state))
        )
        .read()
    },
    defer: async (command, sender) => {
      const root = await rootOf(sender)
      const snapshot = root && model.current(root)
      if (!root || !snapshot) return false
      return model.reminders.change(root, snapshot, command, await delivery?.read(root))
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
      const subscription = readerOf(sender, root)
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
    controlDelivery: async (command, sender) => {
      const root = await (command.action === 'stop' ? stopRoot : followDelivery)(sender)
      if (!root || !delivery) return unavailable
      return (await startUnheard(delivery, root, model.current(root), command)) ?? delivery.control(root, command)
    },
    configureDelivery: async ({ settings }, sender) => {
      const root = await followDelivery(sender)
      return root && delivery ? delivery.configure(root, settings) : unavailable
    },
    manageChain: async (command, sender) => {
      if (command.action === 'emergency') return stopAll(sender)
      const root = await (command.action === 'end' ? stopRoot : followDelivery)(sender)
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
      if (!context || !inboxProfile || !files || !coordinator || !writer || !delivery) return 0
      return archiveInactive({
        visible,
        context,
        data: inboxProfile,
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
      return root && inboxProfile ? inboxProfile.draft(root, threadId) : null
    },
    answerQuestion: async (input, sender) => {
      const context = registry.environmentOf(sender)?.path
      const root = await rootOf(sender)
      if (!context || !root || !writer) return { reason: 'unavailable' as const }
      const subscription = readerOf(sender, root)
      const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
      const status = await delivery?.read(root)
      const snapshot = await subscription.read()
      // Auch bei V1 kann das Fenster während des letzten Lesens gewechselt haben.
      if (!(await sameEnvironment(sender, root)) || !live()) return { reason: 'unavailable' as const }
      const answered = await answerInboxQuestion(writer, root, snapshot, input, autopilot, {
        coordinator,
        context,
        deliveries: status?.deliveries ?? [],
        live
      })
      if ('ok' in answered) written(sender, root, answered.id)
      return answered
    },
    saveChatDraft: async ({ threadId, draft }, sender) => {
      const root = await rootOf(sender)
      if (!root || !inboxProfile) return { reason: 'unavailable' as const }
      return inboxProfile.saveDraft(root, threadId, draft) ? { ok: true as const } : { reason: 'failed' as const }
    }
  })
}
