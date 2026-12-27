import { closeProvidedStages } from '../composables/use-studio-tabs'
import { STUDIO_PAGE } from '../frame/studio-layout'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, shallowReactive, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { StudioWriteResult } from '../../../shared/contract/studio'
import type { LaunchRequest, StudioLaunch } from '../sessions/dialog-preset'
import { receivesStudioFeedback } from '../../../shared/studio/session-target'
import { sessionByAnyId } from '../../../shared/session'
import { areaOfSource, clickdummyAt, clickdummyName, type Clickdummy } from '../../../shared/studio/clickdummy'
import { STUDIO_ID_RANDOM_BYTES, studioId } from '../../../shared/studio/ids'
import { emptyStudio, type StudioEntry, type StudioSnapshot } from '../../../shared/studio/model'
import { CLICKDUMMY_TEMPLATE_ID, clickdummyPrompt } from '../../../shared/workflow/builtin-templates'
import { designSystemPreviewPath, MAX_PROTOTYPE_NAME } from '../../../shared/studio/prototype-file'
import { fileSourceRoot } from '../../../shared/studio/source-root'
import { devUrlSource, type DevUrlReason, type PrototypeSource } from '../../../shared/studio/source'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { currentLanguage, m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { sessionPresetFor } from '../studio/studio-rows'
import { useBrowserTabsStore } from './browser-tabs'
import { useDialogsStore } from './dialogs'
import { useDrawerStore } from './drawer'
import { useEnvironmentStore } from './environment'
import { useNewSessionStore } from './new-session'
import { NOTICE_TTL, useNoticesStore } from './notices'
import { useSessionsStore } from './sessions'
import { useSidebarStore } from './sidebar'
import { useViewStore } from './view'
import { useWorkflowTemplatesStore } from './workflow-templates'

type Assignment = StudioLaunch & { session: SessionId }
type Editable = Extract<StudioEntry, { kind: 'editable' }>

/** Der Dialog des Reiters, den gerade einer zeigt. */
type StudioDialog = { kind: 'dev-url'; id: string } | { kind: 'assign'; id: string }

/** Die Musterseite eines Designsystems als Quelle seiner Datei (D9). */
const previewOf = (designSystem: string): PrototypeSource => ({
  kind: 'file',
  path: designSystemPreviewPath(designSystem)
})

/** Eine neue ID je Absicht (Dialog, Zeile), nicht je Klick (S7). */
const newId = (): string => studioId('pr', Date.now(), crypto.getRandomValues(new Uint8Array(STUDIO_ID_RANDOM_BYTES)))

/** Der Name aus einem Dateipfad: der Dateiname ohne Endung, gekürzt. */
function nameOfFile(path: string): string {
  const clickdummy = clickdummyAt(path)
  if (clickdummy) return clickdummyName(clickdummy)
  const base = path.split('/').at(-1) ?? path
  return (base.replace(/\.[^.]+$/, '') || base).slice(0, MAX_PROTOTYPE_NAME)
}

/**
 * Der Reiter „Studio“ (design-studio/08, Q7, Q8, Q17): die Prototypen der
 * Umgebung, der gewählte Prototyp und das Anlegen, Zuordnen und Entfernen.
 * Geschrieben wird nur im Hauptprozess; der neue Stand kommt über `studio.snapshot`.
 * `open` öffnet den Prototyp als Tab der Browser-Ansicht (design-studio/16).
 */
export const useStudioStore = defineStore('studio', () => {
  const snapshot = shallowRef<StudioSnapshot>(emptyStudio())
  /** Der gewählte Prototyp (`open`). */
  const selected = ref<string>()
  const dialog = ref<StudioDialog>()
  /** Je Clickdummy oder Datei die ID, mit der er angelegt wird: ein zweiter Klick bekommt `exists` (S7). */
  const pathIds = new Map<string, string>()
  const repairs = shallowReactive(new Map<string, Assignment>())
  const handled = new Set<string>()
  const linking = shallowReactive(new Set<string>())
  const prototypes = computed(() => snapshot.value.prototypes)
  const editable = computed(() => prototypes.value.filter((entry): entry is Editable => entry.kind === 'editable'))

  /** Bekommt der gewählte Prototyp seine Quelle (der Clickdummy seiner Session, Q8), öffnet er sich. */
  function apply(next: StudioSnapshot): void {
    if (next.revision <= snapshot.value.revision) return
    const id = selected.value
    const waiting = id !== undefined && editable.value.find((entry) => entry.id === id)?.source === null
    snapshot.value = next
    if (waiting && sourceOf(id)) open(id)
  }

  /**
   * Der Ordner, gegen den die Datei je Prototyp gilt (S12), wie die Liste der Sessions ihn kennt;
   * eine eben gestartete Session steht oft erst später mit ihrem Worktree darin.
   */
  const roots = computed(() => {
    const sessions = useSessionsStore().sessions ?? []
    return new Map(
      editable.value.map(({ id, session }) => {
        const found = session && sessionByAnyId(sessions, session)
        return [id, fileSourceRoot('', found || undefined).root]
      })
    )
  })

  // Ein Browser-Tab öffnet im Studio: die Reiter anderer Erweiterungen auf der Bühne zu (etwa das Interview der
  // Assistenten, erweiterungen/31), Seite auf (erweiterungen/30, 36). Die Gäste kennen das Studio nicht; dieser Store
  // meldet es an.
  useBrowserTabsStore().onStudioTab(async () => {
    closeProvidedStages()
    // Läuft das Studio nicht, öffnet keine Seite (erweiterungen/36).
    await useViewStore().navigatePluginPage(STUDIO_PAGE)
  })
  /** Gilt die Datei eines Prototyps woanders, laden seine Tabs neu, und das Studio liest neu (Quelle aus der Session). */
  watch(roots, (now, before) => {
    const moved = [...now].filter(([id, root]) => before.has(id) && before.get(id) !== root).map(([id]) => id)
    if (!moved.length) return
    const tabs = useBrowserTabsStore()
    for (const tab of tabs.tabs)
      if (tab.prototypeId && moved.includes(tab.prototypeId) && !tab.check && tab.source?.kind === 'file')
        tabs.sourceChanged(tab.id)
    api.studio.show().catch((error: unknown) => reportError('Studio zeigen', error))
  })

  function report(result: StudioWriteResult): boolean {
    if ('ok' in result) return true
    const words = m().studio
    const reasons: Partial<Record<string, string>> = words.reasons
    useNoticesStore().show({
      kind: 'window',
      tone: 'error',
      text: words.failed,
      detail: reasons[result.reason] ?? words.reasons.other,
      ttl: NOTICE_TTL.window
    })
    return false
  }

  function requestFailed(operation: string) {
    return (error: unknown): false => {
      reportError(`Studio: ${operation}`, error)
      return false
    }
  }

  /** Die Quelle eines Prototyps, wie der letzte Stand sie kennt. */
  function sourceOf(id: string): PrototypeSource | null {
    return editable.value.find((entry) => entry.id === id)?.source ?? null
  }

  /**
   * Wählt einen Prototyp und öffnet ihn im Studio (design-studio/16): Ein Tab mit
   * ihm wird aktiv, sonst entsteht einer. Ohne Quelle (die Datei entsteht erst
   * mit der Session) bleibt es bei der Wahl. Eine Dateiquelle gilt nach S12 gegen
   * den Arbeitsordner der Session; das löst das Laden der Datei auf (Ticket 11).
   */
  function open(id: string, source: PrototypeSource | null = sourceOf(id)): void {
    selected.value = id
    if (!source) return
    void activate(id, source)
  }

  async function activate(id: string, source: PrototypeSource, side: 'left' | 'right' = 'right'): Promise<boolean> {
    const tabs = useBrowserTabsStore()
    const result = await tabs.openTab(source, { prototypeId: id }).catch(requestFailed('Prototyp öffnen'))
    if (result === false || (result && 'reason' in result)) return false
    if (!useDrawerStore().narrow) {
      if (side === 'left') useSidebarStore().setCollapsed(false)
      else useDrawerStore().revealRight()
    }
    return true
  }

  /** Wählt den Bereich Studio im Ribbon dieser Umgebung (app-rahmen/65). */
  function chooseTab(): void {
    const environment = useEnvironmentStore().environment
    if (environment) useSidebarStore().setArea(environment.path, 'studio')
  }

  /** Öffnet einen Prototyp von außen (Explorer, Board); der Reiter „Studio“ steht dann bereit. */
  function reveal(id: string, source?: PrototypeSource | null): void {
    chooseTab()
    open(id, source)
  }

  /** Zählt die Bitten, die Liste des Reiters zu zeigen; `StudioPanel.vue` setzt dann den Fokus hinein. */
  const listRequests = ref(0)

  /** „Prototyp öffnen“ auf der leeren Studio-Seite: der Reiter „Studio“, aufgeklappt, mit dem Fokus in der Liste. */
  function showList(): void {
    chooseTab()
    const drawer = useDrawerStore()
    if (drawer.narrow) drawer.open = true
    else useSidebarStore().setCollapsed(false)
    listRequests.value += 1
  }

  /** Legt an; `exists` heißt: Die Datei mit dieser ID gibt es schon, auch das ist gut. */
  /** `designSystem`: die Wahl einer Fassung der Ideation (D19), `null` für „Keins“; ohne sie entscheidet der Hauptprozess (D11, D37). */
  function create(
    id: string,
    name: string,
    source: PrototypeSource | null,
    designSystem?: string | null
  ): Promise<boolean> {
    const input = { id, name, source, ...(designSystem !== undefined && { designSystem }) }
    return created(api.studio.create(input), 'Anlegen')
  }

  async function created(request: Promise<StudioWriteResult>, operation: string): Promise<boolean> {
    const result = await request.catch(requestFailed(operation))
    if (result === false) return false
    return ('reason' in result && result.reason === 'exists') || report(result)
  }

  /**
   * Nach dem Start: die Datei des Prototyps, oder für ein neues Designsystem
   * dessen leerer Ordner und Datei (design-systems/06); den Rest schreibt der Agent.
   */
  function createLaunched({ prototype, designSystem }: Assignment): Promise<boolean> {
    if (!designSystem) return create(prototype, m().studio.start.createName, null)
    const input = { id: designSystem.id, record: prototype, name: designSystem.name }
    return created(api.studioDesignSystems.create(input), 'Designsystem anlegen')
  }

  /** Öffnet einen Clickdummy, der noch kein Prototyp ist: Erst jetzt entsteht er (Q7). */
  async function openUnset(clickdummy: Clickdummy): Promise<void> {
    const id = pathIds.get(clickdummy.path) ?? newId()
    pathIds.set(clickdummy.path, id)
    const source: PrototypeSource = { kind: 'file', path: clickdummy.path }
    if (await create(id, clickdummyName(clickdummy), source)) open(id, source)
  }

  /** „Im Studio öffnen“ an einer HTML-Datei im Explorer: der Prototyp dazu, sonst ein neuer. */
  async function openFile(path: string, ideaName?: string, designSystem?: string | null): Promise<boolean> {
    const known = editable.value.find(({ source }) => source?.kind === 'file' && source.path === path)
    const id = known?.id ?? pathIds.get(path) ?? newId()
    pathIds.set(path, id)
    const source: PrototypeSource = { kind: 'file', path }
    const name = (ideaName ?? nameOfFile(path)).slice(0, MAX_PROTOTYPE_NAME)
    if (!known && !(await create(id, name, source, designSystem))) return false
    chooseTab()
    if (!(await activate(id, source, ideaName ? 'left' : 'right'))) return false
    const active = useBrowserTabsStore().active
    if (active?.source?.kind !== 'file' || active.source.path !== path || active.problem) return false
    selected.value = id
    return true
  }

  /**
   * Was „Im Studio öffnen“ am Ticket öffnet: der erste Prototyp des Bereichs (Feature-Ordner),
   * sonst sein erster Clickdummy, der noch nicht eingerichtet ist.
   */
  function studioOfArea(area: string): Editable | Clickdummy | undefined {
    return (
      editable.value.find(({ source }) => areaOfSource(source) === area) ??
      snapshot.value.unset.find((clickdummy) => clickdummy.area === area)
    )
  }

  /** „Im Studio öffnen“ am Ticket: zeigt den Reiter; ein Clickdummy wird dabei zum Prototyp. */
  async function openArea(area: string): Promise<void> {
    const found = studioOfArea(area)
    if (!found) return
    if ('id' in found) return reveal(found.id)
    chooseTab()
    await openUnset(found)
  }

  /** „Dev-URL hinzufügen …“: Der Dialog bekommt seine ID beim Öffnen (S7). */
  function showDevUrl(): void {
    dialog.value = { kind: 'dev-url', id: newId() }
  }

  /** Speichert die Dev-URL; der Grund, wenn sie abgewiesen ist. Gespeichert schließt der Dialog. */
  async function saveDevUrl(name: string, address: string): Promise<DevUrlReason | undefined> {
    const current = dialog.value
    if (current?.kind !== 'dev-url') return undefined
    const source = devUrlSource(address)
    if ('reason' in source) return source.reason
    if (await create(current.id, name.trim(), source)) {
      dialog.value = undefined
      open(current.id, source)
    }
    return undefined
  }

  /** „Prototyp erstellen …“: ein Prototyp ohne Quelle und „Neue Session“ für ihn (Q8). */
  /**
   * „Prototyp erstellen …“: „Neue Session“ mit der Vorlage „Clickdummy“. Die Datei des Prototyps
   * entsteht erst, wenn die Session läuft; Abbrechen oder ein gescheiterter Start hinterlassen nichts.
   */
  function createWithSession(): void {
    const id = newId()
    useNewSessionStore().openDialog({ ...clickdummyPreset(), prototype: id, createPrototype: true })
  }

  /**
   * Name und Prompt der Vorlage „Clickdummy“ am Einstieg `prototype`: die Datei-Vorlage mit dieser ID, sonst die
   * eingebaute; ihre Bausteine eingesetzt (cli-aufrufe/23).
   */
  function clickdummyPreset(): { name: string; prompt: string } {
    const templates = useWorkflowTemplatesStore()
    const own = templates.templatesOf('prototype').find(({ id }) => id === CLICKDUMMY_TEMPLATE_ID)
    return {
      name: m().studio.start.createName,
      prompt: templates.fillBlocksOf(own?.prompt ?? clickdummyPrompt(currentLanguage()))
    }
  }

  /** „Neue Session …“ mit vorbelegtem Startauftrag; nach dem Start ist sie dem Prototyp zugeordnet. */
  function newSessionFor(id: string): void {
    const entry = editable.value.find((one) => one.id === id)
    if (entry)
      useNewSessionStore().openDialog({
        ...sessionPresetFor(entry),
        prototype: id,
        expectedSession: entry.session ?? null
      })
  }

  /** Die bestätigte Session bleibt an genau einem Startauftrag, auch bei gleicher Eingabe. */
  function launched(session: SessionId, request: LaunchRequest | undefined): void {
    const intent = request?.studioLaunch
    if (!intent || handled.has(intent.id)) return
    handled.add(intent.id)
    void linkStarted({ ...intent, session })
  }

  function assignmentConflict({ session, prototype }: Assignment): void {
    const name = editable.value.find((entry) => entry.id === prototype)?.name ?? prototype
    useNoticesStore().show({
      kind: 'window',
      tone: 'error',
      text: m().studio.start.conflict(name, session),
      ttl: NOTICE_TTL.stays
    })
  }

  async function linkStarted(job: Assignment): Promise<void> {
    const { id, prototype, session } = job
    if (linking.has(id)) return
    linking.add(id)
    try {
      if (job.create && (await createLaunched(job))) {
        if (!handled.has(id)) return
        job.create = false
        open(prototype, job.designSystem ? previewOf(job.designSystem.id) : null)
      }
      const linked = !job.create && (await writeAssignment(prototype, session, job.expected))
      if (!handled.has(id)) return
      if (linked) {
        repairs.delete(id)
        if (linked === 'changed') assignmentConflict(job)
      } else {
        repairs.set(id, job)
        useNoticesStore().show({
          kind: 'window',
          tone: 'error',
          text: m().studio.start.pending,
          detail: useNoticesStore().notice?.detail,
          ttl: NOTICE_TTL.window
        })
      }
    } finally {
      linking.delete(id)
    }
  }

  function retryLink(id: string): Promise<void> | undefined {
    const repair = repairs.get(id)
    if (repair) return linkStarted(repair)
    return undefined
  }

  async function assign(id: string, session: SessionId | null): Promise<boolean> {
    if (session) {
      const target = sessionByAnyId([...(useSessionsStore().sessions ?? [])], session)
      if (!target || !receivesStudioFeedback(target)) return report({ reason: 'unsupported-session' })
    }
    return (await writeAssignment(id, session)) === true
  }

  async function writeAssignment(
    id: string,
    session: SessionId | null,
    expected?: SessionId | null
  ): Promise<boolean | 'changed'> {
    const result = await api.studio
      .assign({ id, session, ...(expected !== undefined && { expected }) })
      .catch(requestFailed('Session zuordnen'))
    if (!result) return false
    if ('reason' in result && result.reason === 'changed' && expected !== undefined) return 'changed'
    if (!report(result)) return false
    for (const [key, job] of repairs) if (job.prototype === id) repairs.delete(key)
    return true
  }

  function showAssign(id: string): void {
    dialog.value = { kind: 'assign', id }
  }

  async function remove(id: string): Promise<void> {
    const entry = editable.value.find((one) => one.id === id)
    if (!entry) return
    const words = m().studio.remove
    const confirmed = await useDialogsStore().confirm({
      title: words.title(entry.name),
      action: words.action,
      destructive: true
    })
    if (!confirmed) return
    const result = await api.studio.remove({ id, version: entry.version }).catch(requestFailed('Entfernen'))
    if (result !== false && report(result) && selected.value === id) selected.value = undefined
  }

  /** Hört auf den Hauptprozess, solange die Umgebung steht. */
  const follow = followOnce(() => {
    snapshot.value = emptyStudio()
    const stops = [
      api.studio.onSnapshot(apply),
      useNewSessionStore().onSessionLaunched(launched),
      () => {
        handled.clear()
        repairs.clear()
        linking.clear()
      },
      // „Im Studio öffnen“ im Menü einer HTML-Datei im Explorer.
      api.explorer.onStudioChosen((path) => void openFile(path))
    ]
    api.studio.show().catch((error: unknown) => reportError('Studio zeigen', error))
    return stops
  })

  return {
    snapshot,
    prototypes,
    sourceOf,
    selected,
    dialog,
    open,
    reveal,
    listRequests,
    showList,
    openUnset,
    openFile,
    studioOfArea,
    openArea,
    showDevUrl,
    saveDevUrl,
    createWithSession,
    newSessionFor,
    repairs,
    retryLink,
    linking,
    assign,
    showAssign,
    remove,
    follow
  }
})
