/**
 * Anfragen der Designsysteme des Studios (design-systems/03). Es zählt nur
 * die Umgebung des Fensters (S8); geschrieben wird nur hier im Hauptprozess
 * (S2). Nach dem Schreiben liest der Wächter des Fensters gleich neu. Die
 * Token-Blöcke der verknüpften Prototypen (design-systems/08) leben so lange
 * wie die Routen. Anlegen, Importieren, Duplizieren und Verknüpfen
 * (design-systems/06): Eine Datei außerhalb des Projekts liest der Import nur,
 * wenn die Dateiwahl dieses Fensters sie eben geliefert hat. Löschen
 * (design-systems/12) hängt um, ersetzt die Token-Blöcke und vergisst nur die
 * Zuordnung der Session, nie die Session selbst.
 */
import type { AbsolutePath } from '../../../../shared/brands'
import { DESIGN_FILE } from '../../../../shared/studio/design-system'
import { studioDesignSystems, type LinkWriteResult } from '../../../../shared/contract/studio-design-systems'
import type { Refused } from '../../../../shared/file-problem'
import type { StudioWriteReason } from '../../../../shared/studio/model'
import {
  chooseDesignSystem,
  createDesignSystemFolder,
  createDesignSystemWorktrees,
  createDesignSystemsWatch,
  createStudioSources,
  createTokenBlocks,
  deleteDesignSystem,
  duplicateDesignSystem,
  ignoreDesignSystemChange,
  importDesignSystem,
  linkDesignSystem,
  MAX_DESIGN_BYTES,
  readDesignText,
  readProjectDesign,
  restoreGuidanceHash,
  setDefaultDesignSystem,
  type HandoffsPending,
  type NewDesignSystem,
  type AssignmentChanges
} from '../../../studio'
import type { Sessions } from '../../../sessions'
import type { Terminals } from '../../../terminal'
import type { StudioProfile } from '../../../ports/studio-profile'
import type { WindowConnection } from '../../../ports/connection'
import type { DialogHost } from '../../../ports/host-dialog'
import type { Disposable } from '../../../ports/disposable'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { Logger } from '../../../ports/logger'
import type { WindowRegistry } from '../../../ports/window-registry'
import { WindowPart, type ScopeOf } from '../../../page/connection-scope'
import type { AppRouter } from '../../sender'

interface StudioDesignSystemsParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  /** Die Zuordnung Prototyp → Session (N14): Die Session eines Designsystems ist die seiner Datei (D9). */
  studioProfile: StudioProfile
  /** Die Sessions der Umgebung, für den Worktree der Session eines Designsystems (D22, S12). */
  sessionsOf: Pick<Sessions, 'environmentSessions'>['environmentSessions']
  /** Geänderte Zuordnungen aus der Route des Studios: Der Worktree der Session gilt erst nach dem Neulesen (D22). */
  assignmentChanges: Pick<AssignmentChanges, 'listen'>
  /** Ob die Session eines Prototyps *frei* ist, bevor Minimap seinen Token-Block schreibt (D23). */
  sessions: Pick<Sessions, 'listedNow' | 'listedAfresh'>
  terminals: Pick<Terminals, 'isChanging'>
  /** Ein Auftrag für Prototyp oder Session steht aus (N5): Der Token-Block wartet (D23). */
  handoffs: Pick<HandoffsPending, 'pending'>
  /** Abstand des Nachsehens, solange Token-Blöcke warten; im Test klein. */
  pollMs?: number
  /** „Andere Datei …“ beim Importieren (design-systems/06). */
  dialog: Pick<DialogHost, 'chooseFile'>
  /** Die Uhr beim Anlegen; im Test fest. */
  now?: () => Date
}

/** So viele Dateien aus der Dateiwahl merkt sich die Route, bis eine importiert ist. */
const MAX_CHOSEN = 20

type Created = { ok: true } | Refused<StudioWriteReason>

export function routeStudioDesignSystems(router: AppRouter, parts: StudioDesignSystemsParts): Disposable {
  const { files, registry } = parts
  const assignments = parts.studioProfile.assignments
  const sources = createStudioSources({
    files,
    assignments,
    sessionsOf: (environment) => parts.sessionsOf(environment)
  })
  const tokenBlocks = createTokenBlocks({
    files,
    assignments,
    sessionsOf: (environment) => parts.sessionsOf(environment),
    listedNow: (id) => parts.sessions.listedNow(id),
    listedAfresh: (id) => parts.sessions.listedAfresh(id),
    isChanging: (id) => parts.terminals.isChanging(id),
    handoffPending: (environment, prototype, session) => parts.handoffs.pending(environment, prototype, session),
    changed: (environment) => watch.touch(environment),
    log: parts.log,
    ...(parts.pollMs !== undefined && { pollMs: parts.pollMs })
  })
  const watch = createDesignSystemsWatch({
    files,
    watcher: parts.watcher,
    scopeOf: parts.scopeOf,
    log: parts.log,
    worktreeOf: createDesignSystemWorktrees({ files, sources }),
    tokenBlocks
  })
  const assigned = parts.assignmentChanges.listen((environment) => watch.touch(environment))
  const now = parts.now ?? (() => new Date())
  /** Was die Dateiwahl je Fenster geliefert hat: Nur das liest der Import außerhalb des Projekts; endet mit dem Fenster. */
  const chosen = new WindowPart<{ paths: AbsolutePath[]; dispose(): void }>()

  /** Führt das Anlegen in der Umgebung des Fensters aus und liest danach gleich neu. */
  async function create(
    sender: WindowConnection,
    fields: { id: string; record: string; name: string },
    action: (environment: AbsolutePath, system: NewDesignSystem) => Promise<Created>
  ): Promise<Created> {
    const environment = registry.environmentOf(sender)?.path
    if (!environment) return { reason: 'no-environment' }
    const result = await action(environment, { ...fields, createdAt: now().toISOString() })
    await watch.refresh(sender)
    return result
  }

  async function sourceText(
    sender: WindowConnection,
    environment: AbsolutePath,
    source: { project: string } | { chosen: string }
  ): Promise<{ text: string } | Refused<StudioWriteReason>> {
    if ('project' in source) return readProjectDesign(files, environment, source.project)
    const target = chosen.find(parts.scopeOf(sender))?.paths.find((path) => path === source.chosen)
    if (!target) return { reason: 'outside' }
    const text = await files.readTextAt(target, MAX_DESIGN_BYTES, { follow: true })
    return text === undefined ? { reason: 'not-text' } : { text }
  }

  /** Schreibt an der Verknüpfung eines Prototyps (design-systems/09) und liest danach gleich neu. */
  async function linkWrite(
    sender: WindowConnection,
    action: (environment: AbsolutePath) => Promise<LinkWriteResult>
  ): Promise<LinkWriteResult> {
    const environment = registry.environmentOf(sender)?.path
    if (!environment) return { reason: 'no-environment' }
    const result = await action(environment)
    await watch.refresh(sender)
    return result
  }

  function forgetAssignment(environment: AbsolutePath, record: string): void {
    const outcome = assignments.assign(environment, record, undefined)
    if (outcome === 'failed') parts.log.error('Designsystem: Zuordnung vergessen', outcome)
  }

  const area = router.area(studioDesignSystems, {
    show: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) watch.show(environment.path, sender)
    },
    setDefault: async ({ id, version }, sender) => {
      const environment = registry.environmentOf(sender)?.path
      if (!environment) return { reason: 'no-environment' }
      const result = await setDefaultDesignSystem(files, environment, id, version)
      await watch.refresh(sender)
      return result
    },
    create: ({ id, record, name }, sender) =>
      create(sender, { id, record, name }, (environment, system) =>
        createDesignSystemFolder(files, environment, system)
      ),
    import: ({ id, record, name, source }, sender) =>
      create(sender, { id, record, name }, async (environment, system) => {
        const read = await sourceText(sender, environment, source)
        if ('reason' in read) return read
        return importDesignSystem(files, environment, system, read.text)
      }),
    duplicate: ({ id, record, name, from }, sender) =>
      create(sender, { id, record, name }, (environment, system) =>
        duplicateDesignSystem(files, environment, system, from)
      ),
    link: ({ id, record, name, path }, sender) =>
      create(sender, { id, record, name }, (environment, system) => linkDesignSystem(files, environment, system, path)),
    // D28: Der Token-Block folgt gleich dem gewählten Designsystem; ein gelöster Prototyp behält seinen.
    choose: ({ prototype, version, designSystem }, sender) =>
      linkWrite(sender, async (environment) => {
        const result = await chooseDesignSystem(files, environment, prototype, version, designSystem)
        if ('ok' in result) await tokenBlocks.syncPrototype(environment, prototype)
        return result
      }),
    ignore: ({ prototype, version, designSystem }, sender) =>
      linkWrite(sender, (environment) =>
        ignoreDesignSystemChange(files, environment, prototype, version, designSystem)
      ),
    restoreHash: ({ prototype, version, designSystem, guidanceHash }, sender) =>
      linkWrite(sender, (environment) =>
        restoreGuidanceHash(files, environment, prototype, version, designSystem, guidanceHash)
      ),
    // D34: Die Session des Designsystems bleibt; nur ihre lokale Zuordnung fällt weg.
    delete: async (request, sender) => {
      const environment = registry.environmentOf(sender)?.path
      if (!environment) return { reason: 'no-environment' }
      const result = await deleteDesignSystem(files, environment, request, {
        relinked: async (prototype) => void (await tokenBlocks.syncPrototype(environment, prototype)),
        forget: (record) => forgetAssignment(environment, record)
      })
      await watch.refresh(sender)
      return result
    },
    chooseFile: async (_input, sender) => {
      if (!registry.environmentOf(sender)) return { reason: 'no-environment' }
      const path = await parts.dialog.chooseFile(sender, { name: DESIGN_FILE, extensions: ['md'] })
      if (path === null) return { reason: 'cancelled' }
      const text = await files.readTextAt(path, MAX_DESIGN_BYTES, { follow: true })
      if (text === undefined) return { reason: 'unreadable' }
      const own = chosen.of(parts.scopeOf(sender), () => ({ paths: [], dispose() {} }))
      own.paths = [...own.paths, path].slice(-MAX_CHOSEN)
      const read = readDesignText(text)
      const name = 'reason' in read ? read.name : read.tokens.name
      return { path, ...(name !== undefined && { name }) }
    }
  })
  return {
    dispose() {
      area.dispose()
      assigned.dispose()
      chosen.dispose()
      tokenBlocks.dispose()
    }
  }
}
