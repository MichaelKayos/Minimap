/**
 * Der Ablauf hinter „In neuem Chat fortsetzen“ aus einer Session, die man nur liest (remote-control/07): welche Teile
 * es gibt, wohin der neue Chat kommt und mit welchen Berechtigungen er startet. Anlegen, Anmeldung, Freigabe und
 * Ordnerbelegung gehen über dieselben Wege wie „Neue Session“ (`useNativeStart`, `useChatWorktree`). An die Vorlage
 * geht nichts: Sie wird nur gelesen. Scheitert ein Schritt, bleibt der Entwurf stehen, mit dem Grund in `alert`.
 */
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import type { WorktreeForm } from '../../../shared/new-session'
import { pathPlatformFor, sameFolder } from '../../../shared/path-containment'
import type { Session } from '../../../shared/session'
import { permittedNativeProfiles } from '../../../shared/sessions/native-provider'
import { handoverMaterial, type HandoverParts } from '../../../shared/sessions/session-handover'
import { api } from '../app/api'
import { confirmsProfile, permissionItems } from '../sessions/native-options'
import { readingPlace } from '../sessions/reading'
import { NEW_WORKTREE, NO_WORKTREE, worktreeRequest } from '../sessions/worktree-choice'
import { useRightSidebarStore } from '../stores/right-sidebar'
import { useChatWorktree } from './use-chat-worktree'
import { useFullConfirmation } from './use-full-confirmation'
import { useMessages } from './use-i18n'
import { useNativeStart, type StartProfile } from './use-native-start'

export function useSessionHandover(session: Session, provider: string, done: () => void) {
  const t = useMessages()
  const words = computed(() => t.value.nativeContinuation.fromSession)
  const dialogs = computed(() => t.value.sessionDialogs.newSession)
  const sidebar = useRightSidebarStore()
  const platform = pathPlatformFor(api.host.id)
  const chat = useNativeStart(NO_WORKTREE, provider)

  const draft = reactive<{ prompt: string; folder: string; parts: HandoverParts }>({
    prompt: '',
    // Lebt die Vorlage noch oder ist das unbekannt, bekommt der neue Chat einen eigenen Ordner.
    folder: readingPlace(session) === 'ended' ? NO_WORKTREE : NEW_WORKTREE,
    parts: { ask: true, latest: true, files: false }
  })
  const busy = ref(false)
  const failure = ref('')

  /** Welche Teile der Verlauf hergibt; ohne Verlauf keiner, dann geht es nur mit eigenem Auftrag. */
  const available = shallowRef<HandoverParts>({ ask: false, latest: false, files: false })
  const chosenParts = (): HandoverParts => ({
    ask: draft.parts.ask && available.value.ask,
    latest: draft.parts.latest && available.value.latest,
    files: draft.parts.files && available.value.files
  })

  const accessItems = computed(() => {
    const data = chat.capabilities.value
    if (!data) return []
    const items = permissionItems({
      profiles: permittedNativeProfiles(data),
      approval: chat.fileApproval.value,
      commands: chat.coding.value,
      planAvailable: false,
      planReserved: false,
      claude: chat.claude
    })
    return items.flatMap(({ key, ...item }) =>
      item.disabled ? [] : [{ ...item, key: (key === 'shell' ? 'coding' : key) as StartProfile }]
    )
  })
  const wantedAccess = ref<StartProfile>()
  /** Die Wahl, solange der Anbieter sie zulässt; ohne Wahl „Erst fragen“, sonst das nächste, das er kann. */
  const access = computed<StartProfile>({
    get: () => {
      const offered = (wanted?: StartProfile) => accessItems.value.find(({ key }) => key === wanted)?.key
      if (wantedAccess.value) return offered(wantedAccess.value) ?? 'read-only'
      return offered('coding') ?? offered('approval') ?? 'read-only'
    },
    set: (value) => (wantedAccess.value = value)
  })
  const accessDetail = computed(() => accessItems.value.find(({ key }) => key === access.value)?.detail)

  const form = shallowRef<WorktreeForm>()
  const preparing = ref(false)
  /** Der fertige Worktree dieses Dialogs; ein neuer Versuch startet darin, statt noch einen anzulegen. */
  const prepared = ref('')
  const worktree = useChatWorktree(
    {
      names: () => form.value?.names,
      request: () => worktreeRequest(NEW_WORKTREE, form.value, form.value?.base ?? '', {}),
      provider: () => provider
    },
    preparing,
    (path) => (prepared.value = path)
  )
  const inWorktree = computed(() => draft.folder === NEW_WORKTREE)
  const folderItems = computed(() => {
    const main = chat.folders.value[0]
    const missing = form.value?.unavailable
    const created = dialogs.value.worktree.new
    return [
      {
        key: NO_WORKTREE,
        label: main?.busy ? `${words.value.mainFolder} · ${chat.words.value.busy}` : words.value.mainFolder
      },
      { key: NEW_WORKTREE, label: missing ? `${created} · ${dialogs.value.worktree.unavailable[missing]}` : created }
    ]
  })
  const canCreate = computed(
    () => !!worktree.path.value || (!!form.value?.names && !!form.value.base && !worktree.incomplete.value)
  )
  /** Der angelegte Worktree wartet auf seine Vorbereitung: zulassen, wiederholen oder ohne sie starten. */
  const unprepared = computed(() => inWorktree.value && !!worktree.path.value && !prepared.value)

  const locked = computed(() => busy.value || chat.accepted.value)
  const ready = computed(
    () =>
      !busy.value &&
      !!draft.prompt.trim() &&
      chat.connection.value === 'ready' &&
      !!chat.model.value &&
      (inWorktree.value ? canCreate.value : chat.folders.value.length > 0)
  )
  const alert = computed(() => failure.value || (inWorktree.value && worktree.error.value) || chat.error.value)
  const startLabel = computed(() => {
    if (busy.value) return words.value.starting
    if (chat.accepted.value) return chat.words.value.openSession
    if (!unprepared.value) return words.value.start
    return worktree.approved.value ? dialogs.value.chatWorktree.approve : dialogs.value.chatWorktree.prepare
  })

  /** Der Schlüssel des Ordners, in dem der Chat beginnt; `undefined`, wenn der Worktree noch nicht so weit ist. */
  async function folderKey(): Promise<string | undefined> {
    if (!inWorktree.value) return chat.folders.value[0]?.key
    if (!prepared.value) await worktree.prepare()
    if (!prepared.value) return undefined
    const find = () => chat.folders.value.find(({ path }) => sameFolder(path, prepared.value, platform))?.key
    // Der neue Ordner steht erst nach erneutem Lesen zur Wahl.
    if (!find()) await chat.check()
    const key = find()
    if (!key && chat.connection.value === 'ready') failure.value = chat.words.value.folderUnavailable
    return key
  }

  async function start(): Promise<void> {
    // Vor dem Worktree: Ist der Verlauf nicht lesbar, bleibt auch kein Ordner zurück.
    const message = await api.sessions.handover({
      sessionId: session.id,
      prompt: draft.prompt,
      parts: chosenParts()
    })
    if ('reason' in message) {
      failure.value = words.value.reasons[message.reason]
      return
    }
    const key = await folderKey()
    if (!key) return
    chat.folder.value = key
    chat.profile.value = access.value
    const opened = await chat.start('', message.value)
    if (!opened) return
    await sidebar.showSession(opened)
    done()
  }
  async function run(): Promise<void> {
    busy.value = true
    failure.value = ''
    try {
      await start()
    } catch {
      failure.value = chat.words.value.startFailed
    } finally {
      busy.value = false
    }
  }
  const full = useFullConfirmation((_: true) => run())
  /** Startet; „Ohne Rückfragen“ erst nach der Bestätigung an Ort und Stelle. Während des Starts geschieht nichts. */
  function submit(): Promise<void> | undefined {
    if (!ready.value || full.pending.value) return undefined
    return full.ask(confirmsProfile(access.value) || undefined) ? undefined : run()
  }
  /** „Ohne Vorbereitung verwenden“: Der Nutzer lässt die Befehle weg und startet trotzdem. */
  function skipSetup(): Promise<void> | undefined {
    prepared.value = worktree.path.value
    return submit()
  }

  onMounted(() => {
    void api.sessions
      .history(session.id)
      .then((history) => {
        const { ask, latest, files } = handoverMaterial(history)
        available.value = { ask: !!ask, latest: !!latest, files: files.length > 0 }
      })
      .catch(() => undefined)
    void api.newSession
      .worktreeForm({})
      .then((found) => (form.value = found))
      .catch(() => (failure.value = t.value.providerSettings.worktreeUnavailable))
  })

  return {
    chat,
    draft,
    available,
    access,
    accessItems,
    accessDetail,
    folderItems,
    worktree,
    preparing,
    unprepared,
    busy,
    locked,
    ready,
    alert,
    startLabel,
    full,
    submit,
    skipSetup
  }
}
