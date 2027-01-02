/**
 * Ein Auftrag des Workflows in einer nativen Session (workflows/82): derselbe Weg wie der Chat, also für jeden
 * Anbieter mit einem nativen Modul. Schreibt der Auftrag, belegt der Lauf der Session den Ordner selbst.
 */
import { nativeName } from '../../shared/sessions/native-name'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { isAccountHold, type AccountHoldReason } from '../../shared/cli-calls/types'
import type { SessionId } from '../../shared/brands'
import { providerId, type NativeProfile } from '../../shared/sessions/native-values'
import { permittedNativeProfiles } from '../../shared/sessions/native-provider'
import type { InstanceId } from '../../shared/sessions/provider-target'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import { chosenAccess, ownerOptions, type NativeSessions } from '../sessions'
import type { PromptRequest } from '../workflows'

type Conversation = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
type Options = Parameters<Conversation['start']>[0]['options']
type Sessions = Pick<
  NativeSessions,
  'relations' | 'find' | 'open' | 'folders' | 'providerFor' | 'permittedOptions' | 'deleteHistory'
>
type Outcome = { sessionId: SessionId } | { reason: 'fail' | 'unknown' | 'checkout-busy' | AccountHoldReason }
const failed = { reason: 'fail' } as const

/** Ohne begonnenen Lauf: Ein belegter Ordner und ein Konto, das nicht bereit ist, lassen den Schritt warten. */
const refused = (reason: string): Outcome => {
  if (isAccountHold(reason)) return { reason }
  return { reason: reason === 'busy' || reason === 'folder-busy' ? 'checkout-busy' : 'fail' }
}

/** Was der Mensch vor der Zustimmung sieht und was bis zum Senden gleich bleiben muss. */
const shown = ({ entry, snapshot }: Conversation) => ({
  id: snapshot.sessionId,
  title: nativeName(entry.title, entry.conversation.history[0]?.prompt),
  cwd: entry.cwd,
  location: 'app' as const,
  lastActivity: entry.lastActivity ?? 0,
  account: snapshot.providerId
})

export function nativePrompts(sessions: Sessions, platform: PathPlatform) {
  function find(request: PromptRequest): Conversation | undefined {
    const all = sessions.relations(request.environment)
    if ('reason' in all) return undefined
    const items = all.value.flatMap(({ conversation }) => {
      const found = sessions.find(request.environment, conversation.snapshot.sessionId)
      return 'value' in found ? [found.value] : []
    })
    const matches = items.filter((item) => {
      const { id, title } = shown(item)
      return request.target === 'selected:' + id || (title && request.target === 'named:' + title)
    })
    const item = matches[0]
    if (!item || matches.length !== 1 || item.entry.archived) return undefined
    return sameFolder(item.entry.cwd, request.cwd ?? request.environment, platform) ? item : undefined
  }

  async function send(
    item: Conversation,
    request: PromptRequest,
    prompt: string,
    options: Options,
    alive: () => boolean
  ): Promise<Outcome> {
    const { sessionId } = item.snapshot
    let handed = false
    const reply = await item.start(
      { commandId: randomUUID(), sessionId, prompt, references: [], options },
      request.stillAllowed,
      false,
      alive,
      () => (handed = true)
    )
    if ('value' in reply) return { sessionId }
    if (handed) return { reason: 'unknown' }
    return refused(reply.reason)
  }

  /** Modell, Aufwand und Rechte, wie der Anbieter sie gerade anbietet; ohne Modell sein erstes. */
  async function choose(request: PromptRequest, instanceId: InstanceId) {
    const provider = sessions.providerFor(v.parse(providerId, instanceId))
    const reply = await provider?.capabilities()
    if (!provider || !reply || 'reason' in reply) return undefined
    const offered = sessions.permittedOptions(request.environment, provider.id, reply.value)
    const profile: NativeProfile = request.readOnly ? 'read-only' : 'approval'
    const model = request.model ?? offered.models[0]?.id
    if (!model || !offered.models.some(({ id }) => id === model)) return undefined
    if (!offered.profiles.includes(profile) || !permittedNativeProfiles(reply.value).includes(profile)) return undefined
    return { provider, options: { model, effort: request.effort ?? null, profile } }
  }

  async function folderKey({ environment, cwd }: PromptRequest) {
    if (!cwd) return { value: undefined }
    const folders = await sessions.folders(environment)
    const folder = 'value' in folders && folders.value.find(({ path }) => sameFolder(path, cwd, platform))
    return folder ? { value: folder.key } : undefined
  }

  async function start(
    request: PromptRequest,
    instance: InstanceId,
    prompt: string,
    alive: () => boolean
  ): Promise<Outcome> {
    const chosen = await choose(request, instance)
    const folder = chosen && (await folderKey(request))
    if (!chosen || !folder || !(await request.stillAllowed())) return failed
    const opened = await sessions.open(request.environment, folder.value, chosen.provider.id)
    if ('reason' in opened) return refused(opened.reason)
    const { sessionId } = opened.value.snapshot
    const found = sessions.find(request.environment, sessionId)
    if ('reason' in found) return failed
    const result = await send(found.value, request, prompt, chosen.options, alive)
    if ('reason' in result && result.reason !== 'unknown') {
      // Ohne Auftrag bliebe eine leere Session in der Liste stehen.
      await found.value.close()
      sessions.deleteHistory(request.environment, sessionId)
    }
    return result
  }

  /**
   * Eine bestehende Session arbeitet mit den Rechten des Besitzers weiter; der Workflow vergibt keine neuen. Steht im
   * Chatfeld inzwischen weniger, etwa „Nur lesen“, gilt das (remote-control/546). Ist bei einem alten Entwurf unklar, ob
   * der Nutzer „Nur lesen“ gewählt hat, beginnt der Schritt nicht.
   */
  async function reuse(
    item: Conversation,
    request: PromptRequest,
    prompt: string,
    alive: () => boolean,
    confirm: (session: ReturnType<typeof shown>) => Promise<boolean>
  ): Promise<Outcome> {
    if (request.reuse?.level !== 'full' || request.readOnly || item.running()) return failed
    const session = shown(item)
    // Ob der letzte Auftrag ankam, weiß nur der Nutzer: Ohne ihn geht nach einem Abriss nichts weiter.
    if (item.snapshot.lastRun?.result.kind === 'unknown') return failed
    const options = ownerOptions(item.entry)
    // Vor der Rückfrage: Wozu der Nutzer zustimmt, soll dann auch beginnen.
    if (!options || chosenAccess(item.entry, options).isUnclear) return failed
    if (!(await confirm(session)) || !(await request.stillAllowed())) return failed
    if (item.running() || JSON.stringify(shown(item)) !== JSON.stringify(session)) return failed
    if (item.snapshot.phase === 'ended' && 'reason' in (await item.resume())) return failed
    // Erst jetzt: Während der Rückfrage und des Fortsetzens kann der Nutzer neu wählen. Wird es danach noch enger, geht nichts hinaus.
    const { model, effort } = options
    const { access, isUnclear } = chosenAccess(item.entry, options)
    if (isUnclear) return failed
    const unchanged = () => JSON.stringify(chosenAccess(item.entry, options).access) === JSON.stringify(access)
    return send(item, request, prompt, { model, effort, ...access }, () => alive() && unchanged())
  }
  return { find, start, reuse }
}
export type NativePrompts = ReturnType<typeof nativePrompts>
