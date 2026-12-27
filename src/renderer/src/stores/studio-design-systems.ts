import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type {
  ChooseFileResult,
  CreateDesignSystemResult,
  DeleteDesignSystemReason,
  SetDefaultResult
} from '../../../shared/contract/studio-design-systems'
import { emptyDesignSystems, type DesignSystemsSnapshot } from '../../../shared/studio/design-systems-model'
import { STUDIO_ID_RANDOM_BYTES, studioId } from '../../../shared/studio/ids'
import { designSystemPreviewPath } from '../../../shared/studio/prototype-file'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'
import { deletePlan } from '../studio/design-system-delete'
import { designSystemRequest, designSystemStartName, type DesignSystemStartKind } from '../studio/design-system-start'
import { useEnvironmentStore } from './environment'
import { useNewSessionStore } from './new-session'
import { NOTICE_TTL, useNoticesStore } from './notices'
import { useSettingsStore } from './settings'
import { useStudioStore } from './studio'

/** Wie ein neues Designsystem entsteht, aus dem Plus des Abschnitts (D4, D13). */
type DesignSystemAddKind = DesignSystemStartKind | 'import'

/**
 * Ein Dialog, um den der Abschnitt „Designsysteme“ gebeten hat (design-systems/05).
 * Importieren, Einrichten und Duplizieren zeigt `StudioDesignSystemDialog.vue`
 * (design-systems/06), Löschen `StudioDesignSystemDeleteDialog.vue` (design-systems/12). „Aus Beschreibung“ und „Aus dem
 * Projekt ableiten“ öffnen gleich „Neue Session“.
 */
export type DesignSystemDialogRequest =
  | { kind: 'add'; from: DesignSystemAddKind }
  | { kind: 'setup'; path: string }
  | { kind: 'duplicate'; id: string }
  | { kind: 'delete'; id: string }

/** Die IDs eines neuen Designsystems: Ordner `ds-<id>` und Datei `pr-<id>.json`, einmal je Dialog (S7). */
interface NewIds {
  id: string
  record: string
}

function newIds(): NewIds {
  const random = () => crypto.getRandomValues(new Uint8Array(STUDIO_ID_RANDOM_BYTES))
  return { id: studioId('ds', Date.now(), random()), record: studioId('pr', Date.now(), random()) }
}

/** Woher ein Import kommt: eine `DESIGN.md` des Projekts oder die Datei aus „Andere Datei …“. */
type ImportSource = { project: string } | { chosen: string }

/** Warum ein Dialog nicht anlegen konnte, als Grund für die Zeile im Dialog. */
export type CreateFailure = Extract<CreateDesignSystemResult, { reason: string }>['reason'] | 'failed'

/** Warum Löschen nicht ging, als Grund für die Zeile im Dialog. */
export type DeleteFailure = DeleteDesignSystemReason | 'failed'

/**
 * Die Designsysteme des Studios (design-systems/03): der Stand aus dem Ordner
 * des Fensters, wie der Hauptprozess ihn meldet. Ein älterer Stand ersetzt
 * nie einen neueren. „Als Standard setzen“ prüft gegen den gelesenen Stand
 * der Einstellung; eine Ablehnung zeigt eine Meldung mit dem Grund.
 * Dazu, ob der Abschnitt je Ordner eingeklappt ist (D31), und der Dialog, um
 * den er gebeten hat.
 */
export const useStudioDesignSystemsStore = defineStore('studio-design-systems', () => {
  const snapshot = shallowRef<DesignSystemsSnapshot>(emptyDesignSystems())
  const systems = computed(() => snapshot.value.systems)
  const defaultId = computed(() => snapshot.value.default)
  const settings = useSettingsStore()
  const environment = useEnvironmentStore()
  /** Ohne Umgebung gilt die Wahl nur, solange das Fenster offen ist. */
  const collapsedHere = ref(false)
  const collapsed = computed<boolean>({
    get: () => {
      const folder = environment.environment?.path
      return folder ? settings.values.studioDesignSystemsCollapsed[folder] === true : collapsedHere.value
    },
    set: (value) => {
      const folder = environment.environment?.path
      if (folder) settings.setEntry('studioDesignSystemsCollapsed', folder, value)
      else collapsedHere.value = value
    }
  })
  const dialog = ref<DesignSystemDialogRequest>()
  // Ein Dialog gehört zur Umgebung, in der er aufging; mit dem Wechsel endet er.
  watch(
    () => environment.environment?.path,
    () => closeDialog()
  )

  function apply(next: DesignSystemsSnapshot): void {
    if (next.revision > snapshot.value.revision) snapshot.value = next
  }

  function setDefault(id: string): Promise<SetDefaultResult> {
    return api.studioDesignSystems.setDefault({ id, version: snapshot.value.settingsVersion })
  }

  /** „Standard für neue Prototypen“ aus dem Menü: setzt und meldet eine Ablehnung mit ihrem Grund. */
  async function makeDefault(id: string): Promise<boolean> {
    const here = environment.staysHere()
    const result = await setDefault(id).catch((error: unknown) => {
      reportError('Designsystem als Standard setzen', error)
      return undefined
    })
    if (!here()) return false
    if (!result || 'ok' in result) return !!result
    const words = m().studio
    const reasons: Partial<Record<string, string>> = words.reasons
    useNoticesStore().show({
      kind: 'window',
      tone: 'error',
      text: words.designSystems.failed,
      detail: reasons[result.reason] ?? words.reasons.other,
      ttl: NOTICE_TTL.window
    })
    return false
  }

  /** Die IDs, mit denen der offene Dialog anlegt; ein zweiter Klick bekommt `exists`. */
  let ids = newIds()
  function show(request: DesignSystemDialogRequest): void {
    ids = newIds()
    dialog.value = request
  }

  /**
   * „Aus Beschreibung“ und „Aus dem Projekt ableiten“ (D8, D21): „Neue
   * Session“ mit Name und Startauftrag aus dem Katalog. Ordner und Datei
   * entstehen erst, wenn die Session läuft (`studio.launched`); Abbrechen
   * hinterlässt nichts, und ohne Bestätigung startet keine Session.
   */
  function startWithSession(from: DesignSystemStartKind): void {
    const { id, record } = newIds()
    const start = { id, from }
    const words = m().studio.designSystems.start
    const name = designSystemStartName(start, words)
    useNewSessionStore().openDialog({
      name,
      prompt: designSystemRequest(start, name, '', words),
      prototype: record,
      createPrototype: true,
      designSystem: start
    })
  }

  const requestAdd = (from: DesignSystemAddKind): void =>
    from === 'import' ? show({ kind: 'add', from }) : startWithSession(from)
  const requestSetup = (path: string): void => show({ kind: 'setup', path })
  const requestDuplicate = (id: string): void => show({ kind: 'duplicate', id })
  const requestDelete = (id: string): void => show({ kind: 'delete', id })
  const closeDialog = (): void => void (dialog.value = undefined)

  /**
   * Nach dem Anlegen schließt der Dialog und das neue Designsystem öffnet;
   * sonst der Grund. Zeigt das Fenster inzwischen eine andere Umgebung, nichts.
   */
  async function finish(request: () => Promise<CreateDesignSystemResult>): Promise<CreateFailure | undefined> {
    const { id, record } = ids
    const here = environment.staysHere()
    const result = await request().catch((error: unknown) => {
      reportError('Designsystem anlegen', error)
      return { reason: 'failed' as const }
    })
    if (!here()) return undefined
    if ('reason' in result) return result.reason
    closeDialog()
    useStudioStore().open(record, { kind: 'file', path: designSystemPreviewPath(id) })
    return undefined
  }

  /** „DESIGN.md importieren“ und „Als Kopie importieren“ (D8, D13): eine Kopie, ohne Session (D29). */
  const importDesign = (source: ImportSource, name: string) =>
    finish(() => api.studioDesignSystems.import({ ...ids, name, source }))
  /** „Duplizieren“ (D29): Kopie von `DESIGN.md` und Musterseite, ohne Session. */
  const duplicate = (from: string, name: string) =>
    finish(() => api.studioDesignSystems.duplicate({ ...ids, name, from }))
  /** „Am Ort verknüpfen“ (D13): nur der Verweis, ohne Session. */
  const linkInPlace = (path: string, name: string) => finish(() => api.studioDesignSystems.link({ ...ids, name, path }))

  /**
   * „Löschen“ (design-systems/12, D15, D34): hängt die verknüpften Prototypen
   * auf `target` um (`null`: „Keins“) und entfernt das Designsystem, alles
   * gegen den gelesenen Stand der Liste. Gut: Der Dialog schließt; sonst der
   * Grund. Die Session bleibt, nur ihre Zuordnung fällt weg. Antwortet es
   * nach einem Wechsel der Umgebung, bleibt der Dialog dort unberührt.
   */
  async function remove(id: string, target: string | null): Promise<DeleteFailure | undefined> {
    const { record, affected } = deletePlan(useStudioStore().prototypes, id)
    const prototypes = affected.map(({ prototype, version }) => ({ prototype, version }))
    const here = environment.staysHere()
    const result = await api.studioDesignSystems.delete({ id, record, target, prototypes }).catch((error: unknown) => {
      reportError('Designsystem löschen', error)
      return { reason: 'failed' as const }
    })
    if (!here()) return undefined
    if ('reason' in result) return result.reason
    closeDialog()
    return undefined
  }

  /** „Andere Datei …“: die Dateiwahl des Systems; abgebrochen oder nach einem Wechsel der Umgebung `undefined`. */
  async function chooseFile(): Promise<Exclude<ChooseFileResult, { reason: 'cancelled' }> | undefined> {
    const here = environment.staysHere()
    const result = await api.studioDesignSystems.chooseFile().catch((error: unknown) => {
      reportError('Datei wählen', error)
      return undefined
    })
    if (!here()) return undefined
    return result && 'reason' in result && result.reason === 'cancelled' ? undefined : result
  }

  const follow = followOnce(() => {
    snapshot.value = emptyDesignSystems()
    const stop = api.studioDesignSystems.onSnapshot(apply)
    api.studioDesignSystems.show().catch((error: unknown) => reportError('Designsysteme zeigen', error))
    return [stop, closeDialog]
  })

  return {
    snapshot,
    systems,
    defaultId,
    collapsed,
    dialog,
    setDefault,
    makeDefault,
    requestAdd,
    requestSetup,
    requestDuplicate,
    requestDelete,
    closeDialog,
    importDesign,
    duplicate,
    linkInPlace,
    remove,
    chooseFile,
    follow
  }
})
