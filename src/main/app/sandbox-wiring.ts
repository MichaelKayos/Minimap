/**
 * Die Sandbox-Projekte (ADR 0048) und das Öffnen von Ordnern im Zusammenbau. Beide brauchen einander: Das Öffnen hält
 * ein Aufräumen auf, und wer eine Sandbox löscht oder behält, ändert „Zuletzt geöffnet“.
 */
import { sandbox as contract } from '../../shared/contract/sandbox'
import { createEnvironmentOpener } from '../environment'
import type { InstanceLock } from '../ports/instance-lock'
import type { AppWindows } from '../windows'
import type { AppParts } from './app-parts'
import type { RunningWork } from './sandbox-deletion-parts'
import { sandboxParts } from './sandbox-parts'
import { sandboxQuitParts } from './sandbox-quit-parts'
import { sandboxRemovalParts } from './sandbox-removal-parts'

type OpenerParts = Parameters<typeof createEnvironmentOpener>[0]
type RemovalParts = Parameters<typeof sandboxRemovalParts>[0]

type Host = Omit<Parameters<typeof sandboxParts>[1], 'lock' | 'changed' | 'recents'> &
  Pick<OpenerParts, 'recents' | 'dialog' | 'mayCloseShells'> &
  Pick<RemovalParts, 'dialog' | 'leave' | 'scopeOf' | 'broadcast' | 'quitting'> &
  Pick<Parameters<typeof sandboxQuitParts>[0], 'restarting'> & {
    windows: AppWindows
    /** Was eine Umgebung ohne Fenster von den Sessions und Diensten braucht (agenten-zugriff/47). */
    lifecycle: OpenerParts['lifecycle']
    own: (lock: InstanceLock) => InstanceLock
  }

export function composeSandboxes(
  parts: Pick<AppParts, 'platform' | 'files' | 'sandbox'>,
  { own, windows, mayCloseShells, lifecycle, restarting, ...host }: Host,
  running: () => RunningWork
) {
  const { appFiles, recents, dialog, broadcast } = host
  const { registry } = windows
  const sandboxes = sandboxParts(
    parts,
    {
      ...host,
      // Bis zum Ende der App gehalten: Der Abbau gibt sie nach den Schritten des Beendens frei (sandbox-projekt/06).
      lock: own(parts.sandbox.lock(appFiles.file('sandboxes.lock'))),
      changed: () => {
        broadcast(contract.orphansChanged, sandboxes.orphans.list())
        windows.updateStartWindow(opener.recentEnvironments())
      }
    },
    running
  )
  const opener = createEnvironmentOpener({
    ...{ recents, dialog, registry, mayCloseShells, lifecycle },
    windows: { show: windows.showEnvironmentWindow, showRecent: windows.updateStartWindow },
    sandboxOf: sandboxes.markerOf,
    beforeOpen: sandboxes.orphans.claim
  })
  const atQuit = sandboxQuitParts({
    ...{ sandboxes, platform: parts.platform, windows, opener, dialog, broadcast, restarting }
  })
  const removal = sandboxRemovalParts({ ...host, sandboxes, windows, opener })
  return {
    opener,
    sandboxes: { orphans: sandboxes.orphans, atQuit, routes: { ...sandboxes, ...atQuit.shown, removal } }
  }
}
