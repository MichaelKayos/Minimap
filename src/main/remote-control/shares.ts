/**
 * Die eine Freigabe dieses Rechners: an, aus, Geräte und Einladungen. Sie gehört keinem Fenster; solange sie läuft,
 * fragt Minimap den Status der Sessions auch ohne Fenster ab.
 */
import type { RemoteSettings } from '../../shared/remote'
import type { Disposable } from '../ports/disposable'
import type { RemoteControl, RemoteShare } from '../ports/remote-control'
import type { NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import { directory } from './directory'
import type { RemoteSources } from './sources'

export function remoteShares(
  host: RemoteControl | undefined,
  sessions: NativeSessions,
  sources?: RemoteSources,
  gate?: ContextGate
) {
  /** `watching`: Solange die Freigabe läuft, fragt Minimap den Status der Sessions auch ohne Fenster ab. */
  type Slot = { share?: RemoteShare; watching?: Disposable | undefined }
  let slot: Slot | undefined
  function stop() {
    const previous = slot
    slot = undefined
    previous?.watching?.dispose()
    previous?.share?.dispose()
  }
  function inspect() {
    const share = slot?.share
    return share
      ? {
          url: share.url,
          code: share.code,
          remembered: share.remembered(),
          details: share.details()
        }
      : ({ reason: 'off' } as const)
  }
  async function manage({ device, invite, control, start: starts }: RemoteSettings) {
    const share = slot?.share
    if (!share) return { reason: 'off' } as const
    if (device) {
      const rights = {
        ...(control !== undefined && { control }),
        ...(starts !== undefined && { start: starts })
      }
      await share.manage(device, Object.keys(rights).length ? rights : undefined)
    }
    if (invite) share.invite()
    return inspect()
  }
  async function change(settings: RemoteSettings) {
    const { enabled, forget, inspect: query, invite, device } = settings
    if (query) return inspect()
    if (device || invite) return manage(settings)
    if (!enabled) {
      const old = slot?.share
      stop()
      if (forget) await old?.forget()
      return { reason: 'off' } as const
    }
    return start()
  }
  async function start() {
    if (slot) return inspect()
    if (!host || !sources) return { reason: 'unavailable' } as const
    const owner: Slot = { watching: sources.list.keepWatching() }
    slot = owner
    const current = () => slot === owner
    const result = await host(directory(sessions, sources, current, gate))
    if ('reason' in result) {
      if (current()) stop()
      return result
    }
    if (!current()) {
      result.dispose()
      return { reason: 'off' } as const
    }
    owner.share = result
    return inspect()
  }
  return { change, dispose: stop }
}
