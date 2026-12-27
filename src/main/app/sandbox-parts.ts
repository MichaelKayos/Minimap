/** Die Sandbox-Projekte im Zusammenbau (ADR 0048): Ort nach dem Profil, Inhalt aus der Einrichtung. */
import { pathPlatformFor } from '../../shared/path-containment'
import type { AppFiles } from '../host'
import type { DialogHost } from '../ports/host-dialog'
import type { Logger } from '../ports/logger'
import type { InstanceLock } from '../ports/instance-lock'
import type { RecentEnvironments } from '../ports/recents'
import type { Prompts } from '../prompts'
import type { ProviderPolicy } from '../providers'
import {
  createSandboxChanges,
  createSandboxes,
  createSandboxOrphans,
  sandboxPlace,
  type SandboxOrphans
} from '../sandbox'
import { setupContext } from '../setup'
import type { AppParts } from './app-parts'
import { sandboxEndings, unsavedTexts, type RunningWork } from './sandbox-deletion-parts'

interface Host {
  appFiles: AppFiles
  policy: Pick<ProviderPolicy, 'setup'>
  /** Die Prompttexte des Nutzers, wie bei „Projekt einrichten …“. */
  prompts: Pick<Prompts, 'filled'>
  log: Logger
  dialog: Pick<DialogHost, 'chooseFolder'>
  recents: Pick<RecentEnvironments, 'remember'>
  /** Die Sperre dieser Instanz für den Sandbox-Ordner des Profils. */
  lock: Pick<InstanceLock, 'acquire'>
  /** Was die Startseite über Sandboxes zeigt, hat sich geändert. */
  changed: () => void
}

export function sandboxParts(
  { platform, files, sandbox }: Pick<AppParts, 'platform' | 'files' | 'sandbox'>,
  { appFiles, policy, prompts, log, dialog, recents, lock, changed }: Host,
  running: () => RunningWork
) {
  const place = sandboxPlace(
    appFiles,
    platform.defaultProfileDirs(),
    pathPlatformFor(platform.id),
    files.hash.sha256OfText
  )
  const sandboxes = createSandboxes({
    ...sandbox,
    files,
    place,
    setup: () => setupContext(files, appFiles, prompts),
    setupAllowed: policy.setup,
    creating: (id) => orphans.creating(id),
    log
  })
  const { markerOf } = sandboxes
  let createdNow = false
  const parts = { platform, files, sandbox }
  const unsaved = unsavedTexts(parts, { appFiles, log, running })
  const changesOf = createSandboxChanges({ ...sandbox, markerOf, unsaved, log })
  const endings = sandboxEndings(parts, { appFiles, log, dialog, recents, running }, { place, markerOf, changesOf })
  const orphans: SandboxOrphans = createSandboxOrphans({
    ...endings,
    platform: pathPlatformFor(platform.id),
    markerOf,
    changesOf,
    lock,
    changed,
    log
  })
  return {
    ...sandboxes,
    async create() {
      const created = await sandboxes.create()
      if ('path' in created) createdNow = true
      return created
    },
    /** Ob in diesem Lauf eine entstand. */
    createdNow: () => createdNow,
    changesOf,
    /** Was ein früherer Lauf stehen ließ: Aufräumen beim Start und die verwaisten (sandbox-projekt/06). */
    orphans,
    ...endings
  }
}
