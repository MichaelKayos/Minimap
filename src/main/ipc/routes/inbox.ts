import { inbox } from '../../../shared/contract/inbox'
import type { Sessions } from '../../sessions'
import {
  answerInboxQuestion,
  createInboxThreadWriter,
  emptyDeliverySnapshot,
  emptyInboxSnapshot,
  readEditableInboxProfile,
  saveInboxProfile,
  type AutopilotQuestions,
  type InboxDelivery,
  type InboxReadModel,
  type InboxThreadWriter
} from '../../agent-inbox'
import { safeParse } from 'valibot'
import { chatDraftSchema } from '../../../shared/agent-inbox/chat-writes'
import { isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { DeliveryCommandResult } from '../../../shared/agent-inbox/delivery'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/window-scope'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Page } from '../../ports/page'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

export function routeInbox(
  router: AppRouter,
  model: InboxReadModel,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  delivery?: InboxDelivery,
  files?: EnvironmentFiles,
  appData?: AppData,
  writer: InboxThreadWriter | undefined = files && createInboxThreadWriter(files),
  readHistory?: Sessions['sessionHistory'],
  autopilot?: AutopilotQuestions
) {
  const rootOf = (sender: Page) => registry.environmentOf(sender)?.path
  const subscriptions = new WindowPart<ReturnType<InboxReadModel['subscribe']>>()
  const deliverySubscriptions = new WindowPart<Disposable>()
  const unavailable: DeliveryCommandResult = { reason: 'unavailable' }

  function followDelivery(sender: Page) {
    const environment = registry.environmentOf(sender)
    if (!environment || !delivery) return undefined
    deliverySubscriptions.of(scopeOf(sender), () =>
      delivery.subscribe(environment.path, (snapshot) => publish(sender, inbox.deliveriesChanged, snapshot))
    )
    return environment.path
  }

  return router.area(inbox, {
    openProfile: ({ id }, sender) => {
      const root = rootOf(sender)
      return files && root ? readEditableInboxProfile(files, root, id) : { reason: 'failed' }
    },
    saveProfile: (input, sender) => {
      const root = rootOf(sender)
      return files && root ? saveInboxProfile(files, root, input) : { reason: 'failed' }
    },
    list: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return emptyInboxSnapshot
      const subscription = subscriptions.of(scopeOf(sender), () =>
        model.subscribe(environment.path, (snapshot) => publish(sender, inbox.changed, snapshot))
      )
      followDelivery(sender)
      return subscription.read()
    },
    deliveries: (_input, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.read(root) : emptyDeliverySnapshot
    },
    transcript: async (id, sender) => {
      const root = followDelivery(sender)
      if (!root || !readHistory || !(await delivery?.ownsSession(root, id))) return { reason: 'missing' as const }
      if (sender.isDestroyed() || rootOf(sender) !== root) return { reason: 'missing' as const }
      try {
        return { ok: true as const, history: await readHistory(id) }
      } catch {
        return { reason: 'unavailable' as const }
      }
    },
    deliveryProvider: (_input, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.probeProvider() : { authStatus: 'unknown' as const }
    },
    controlDelivery: (command, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.control(root, command) : unavailable
    },
    configureDelivery: ({ settings }, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.configure(root, settings) : unavailable
    },
    pauseThread: ({ threadId, paused }, sender) => {
      const root = followDelivery(sender)
      return root && delivery ? delivery.pauseThread(root, threadId, paused) : unavailable
    },
    createChat: (input, sender) => {
      const root = rootOf(sender)
      return root && writer ? writer.create(root, input) : { reason: 'unavailable' as const }
    },
    sendMessage: (input, sender) => {
      const root = rootOf(sender)
      return root && writer ? writer.send(root, input) : { reason: 'unavailable' as const }
    },
    changeChat: (input, sender) => {
      const root = rootOf(sender)
      return root && writer ? writer.change(root, input) : { reason: 'unavailable' as const }
    },
    ignoreOffered: (_input, sender) => {
      const root = rootOf(sender)
      return root && writer ? writer.ignoreOffered(root) : false
    },
    ignoreChats: (_input, sender) => {
      const root = rootOf(sender)
      return root && writer ? writer.ignore(root) : { reason: 'unavailable' as const }
    },
    chatDraft: ({ threadId }, sender) => {
      const root = rootOf(sender)
      if (!root || !appData) return null
      try {
        const drafts = appData.read(APP_FILES.inboxDrafts)
        const parsed = safeParse(
          chatDraftSchema,
          isRecord(drafts) ? drafts[JSON.stringify([root, threadId])] : undefined
        )
        return parsed.success ? parsed.output : null
      } catch {
        return null
      }
    },
    answerQuestion: async (input, sender) => {
      const root = rootOf(sender)
      if (!root || !writer) return { reason: 'unavailable' as const }
      const subscription = subscriptions.of(scopeOf(sender), () =>
        model.subscribe(root, (snapshot) => publish(sender, inbox.changed, snapshot))
      )
      return answerInboxQuestion(writer, root, await subscription.read(), input, autopilot)
    },
    saveChatDraft: ({ threadId, draft }, sender) => {
      const root = rootOf(sender)
      if (!root || !appData) return { reason: 'unavailable' as const }
      try {
        appData.setKey(APP_FILES.inboxDrafts, JSON.stringify([root, threadId]), draft ?? undefined)
        return { ok: true as const }
      } catch {
        return { reason: 'failed' as const }
      }
    }
  })
}
