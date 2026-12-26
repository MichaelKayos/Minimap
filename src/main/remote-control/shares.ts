/**
 * Die eine Freigabe dieses Rechners: an, aus, Geräte und Einladungen. Sie gehört keinem Fenster; solange sie läuft,
 * fragt Minimap den Status der Sessions auch ohne Fenster ab.
 */
import type { RemoteLaunch, RemoteSettings } from '../../shared/remote'
import type { Disposable } from '../ports/disposable'
import type { RemoteControl, RemoteShare } from '../ports/remote-control'
import type { NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import { directory } from './directory'
import { ideaPublisher } from './idea-publisher'
import type { RemoteSources } from './sources'

/** Beim Anmelden am Rechner steht das WLAN oft noch nicht: So oft und in diesem Abstand beginnt die Freigabe erneut. */
const LAUNCH_ATTEMPTS = 20
const LAUNCH_RETRY_MS = 15_000

export function remoteShares(
  host: RemoteControl | undefined,
  sessions: NativeSessions,
  sources?: RemoteSources,
  gate?: ContextGate
) {
  /** `watching`: Solange die Freigabe läuft, fragt Minimap den Status der Sessions auch ohne Fenster ab. */
  type Slot = { share?: RemoteShare; watching?: Disposable | undefined }
  let slot: Slot | undefined
  /** Der Beginn der App schaltet die Freigabe noch ein; endet, sobald jemand sie selbst ein- oder ausschaltet. */
  let launching = false
  /** Was der Dialog dazu sagt, solange die Freigabe aus ist. */
  let launchState: RemoteLaunch | undefined
  // Unabhängig von der Freigabe: Ein Gespräch geht auch am Rechner weiter.
  const publisher = sources && ideaPublisher(sessions, sources)
  /** Die letzte Freigabe, auch die beendete: Sie weiß, welcher Entzug noch nicht in der Datei steht, und speichert ihn. */
  let last: RemoteShare | undefined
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
      : { reason: 'off' as const, ...(launchState && { launch: launchState }) }
  }
  async function manage({ device, invite, control, start: starts }: RemoteSettings) {
    const share = slot?.share
    if (!share) return { reason: 'off' } as const
    if (device) {
      const rights = {
        ...(control !== undefined && { control }),
        ...(starts !== undefined && { start: starts })
      }
      try {
        const unsaved = await share.manage(device, Object.keys(rights).length ? rights : undefined)
        if (unsaved) return unsaved
      } catch (error) {
        // Ein Recht gilt erst, wenn es gespeichert ist; ein Entzug scheitert daran nicht.
        if (!control && !starts) throw error
        sources?.log.error('remote-control.devices.write', error)
        return { reason: 'right-not-granted' } as const
      }
    }
    if (invite) share.invite()
    return inspect()
  }
  async function forgetAll() {
    const old = slot?.share ?? (last?.unsaved() ? last : undefined)
    // Vor dem Beenden: So endet eine offene Einladung im Protokoll durch das Entfernen.
    const forgetting = old?.forget()
    stop()
    return (await forgetting) ?? ({ reason: 'off' } as const)
  }
  /** Jede Antwort nennt den Entzug, der gilt, aber nicht gespeichert ist: Kein Fenster muss ihn sich merken. */
  async function change(settings: RemoteSettings) {
    const reply = await answer(settings)
    return { ...reply, unsaved: last?.unsaved() }
  }
  async function answer(settings: RemoteSettings) {
    const { enabled, forget, inspect: query, invite, device, save } = settings
    if (save) await last?.save()
    if (query || save) return inspect()
    if (device || invite) return manage(settings)
    launching = false
    launchState = undefined
    if (!enabled) {
      if (forget) return forgetAll()
      stop()
      return { reason: 'off' } as const
    }
    return start()
  }
  async function start(invites = true) {
    if (slot) return inspect()
    if (!host || !sources || !publisher) return { reason: 'unavailable' } as const
    const owner: Slot = { watching: sources.list.keepWatching() }
    slot = owner
    const current = () => slot === owner
    const result = await host(directory(sessions, sources, publisher, current, gate), sources.log, invites)
    if ('reason' in result) {
      if (current()) stop()
      return result
    }
    if (!current()) {
      result.dispose()
      return { reason: 'off' } as const
    }
    owner.share = last = result
    return inspect()
  }
  /**
   * Schaltet die Freigabe mit der App ein (`remoteControlAutoStart`). Eine Einladung öffnet sich dabei nie: Niemand muss
   * vor dem Rechner sitzen, und der Code stünde nach jedem Start offen.
   */
  async function launch() {
    launching = true
    launchState = 'waiting'
    for (let left = LAUNCH_ATTEMPTS; left && launching; left--) {
      const reply = await start(false)
      if (!('reason' in reply)) launchState = undefined
      if (!launching || !('reason' in reply) || reply.reason === 'off') break
      if (reply.reason !== 'network' || left === 1) {
        sources?.log.warn('remote-control.launch', { reason: reply.reason })
        launchState = reply.reason
        break
      }
      await sources?.clock.wait(LAUNCH_RETRY_MS)
    }
    launching = false
  }
  return {
    change,
    launch,
    dispose() {
      launching = false
      stop()
      publisher?.dispose()
    }
  }
}
