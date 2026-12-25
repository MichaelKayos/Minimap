/**
 * Die Laufzeit der Minimap-Agenten (agents-actors-and-personas/71, M1 bis M11, E41, E152): ein Takt je Ereignis, der
 * Reihe nach je Agent. Sie prüft vor dem Takt, ob der Agent handeln darf, schreibt Eingabe, Beschluss und Wirkungen ins
 * Journal, führt erst dann die Wirkungen aus und gibt ihr Ergebnis als neues Ereignis zurück. Ohne Ereignis kein Takt.
 *
 * - **Aktivierung (Z5):** Ein Agent aus Projektdateien liest keine Nachricht, taktet nicht und denkt nicht, bis der
 *   Nutzer genau diesen Stand (`revisionOf`) auf diesem Rechner aktiviert hat; ein geänderter Baum fragt erneut. Der
 *   mitgelieferte ist ab Werk aktiv. Wo die Aktivierung liegt und wie der Nutzer sie erteilt, baut
 *   agents-actors-and-personas/77 (`activation`).
 * - **Neustart:** Das Weltbild entsteht aus dem Journal, ohne eine Wirkung auszuführen. Danach holt die Laufzeit nach,
 *   was nur beschlossen war (`planned`). Was schon begonnen war (`sent`), wiederholt sie nicht: Ein Gedanke gilt als
 *   unterbrochen, und eine Antwort geht mit demselben Schlüssel und Text noch einmal an den Chat, der sie kein zweites
 *   Mal anlegt.
 * - **Ein Schreiber:** Die Session eines Chats gehört nur diesem Agenten, und ein Chat hat höchstens einen Gedanken
 *   (`think` in `tick.ts`). Je Chat-Ordner und Agent gibt es eine Instanz, auch wenn zwei Fenster ihn zeigen.
 * - **Umgebung geschlossen:** Ein laufender Gedanke geht zu Ende; neue Nachrichten liest der Agent erst wieder, wenn
 *   die Umgebung offen ist. Das Fenster im Tray ist offen (M11).
 * - **Hauptordner und Worktree (E250):** Teilen sie sich einen Chat, handelt der Agent in der Umgebung des Fensters, in
 *   dem der Mensch schrieb: Von dort kommt die Ansicht, dort arbeitet der Gedanke. Ist sie geschlossen, wartet die
 *   Nachricht; eine andere Umgebung nimmt der Agent nie an ihrer Stelle.
 * - **Pause und Notstopp der Inbox (AGENT-3):** Ist die Inbox oder der Chat pausiert, liest der Agent dort keine neue
 *   Nachricht und beginnt weder Lesen noch Gedanken; beides wartet und läuft mit dem Fortsetzen von selbst, einmal.
 *   Kommt sie, während der Beginn eines Gedankens ins Journal geht, nimmt er ihn zurück und wartet ebenso (`think.ts`).
 *   Was schon läuft, geht zu Ende, und seine Antwort geht hinaus. Der Notstopp bricht laufende Gedanken aller Ordner
 *   sofort ab, noch bevor deren Pausen gespeichert sind; ihre Nachricht gilt wie nach „Stoppen“ als abgebrochen
 *   beantwortet, so wie ein Turn der Inbox dabei abgebrochen endet und nicht von selbst wiederkehrt.
 * - **Journal der Zustellung nicht verfügbar (AGENT-25):** Dann weiß niemand, was pausiert ist: Der Agent ruht wie die
 *   Zustellung selbst, nennt aber diesen Grund statt einer Pause (`pauses.ts`).
 * - **Profil des Projekts:** Gehört die Adresse des Agenten inzwischen einem Profil des Projekts, ruht er ohne
 *   Neustart: Er liest nichts und beginnt keine Wirkung. Ein laufender Gedanke geht zu Ende, seine Antwort bleibt im
 *   Journal beschlossen. Fehlt das Profil wieder, holt der nächste Weckruf Zurückgehaltenes nach; hat das Profil die
 *   Nachricht schon beantwortet, schreibt der Chat keine zweite Antwort (`AgentChats.reply`).
 * - **Gerade nicht festzustellen (AGENT-N2):** Während eines Commits (`.git/index.lock`) ist nicht zu sagen, wem die
 *   Adresse gehört oder was offen ist. Der Agent wartet wie bei einem Profil, fragt aber von selbst bald erneut
 *   (`src/shared/util/retry.ts`). Laufendes bleibt sichtbar und lässt sich stoppen; mit dem letzten Fenster endet auch das Fragen.
 */
import { readBehavior, type AgentDefinition, type BehaviorNode } from '../../shared/agents/model'
import { agentStatus, agentWork, type Hold } from '../../shared/agents/overview'
import { tick } from '../../shared/agents/tick'
import {
  apply,
  emptyWorld,
  knowsMessage,
  type AgentInput,
  type JournalEntry,
  type PlannedEffect,
  type Receipt,
  type World
} from '../../shared/agents/world'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { AgentOverview, AgentThoughtRef } from '../../shared/contract/minimap-agents'
import { createSerially } from '../../shared/util/serially'
import type { AgentChats } from '../ports/agent-chats'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { MinimapAgents } from '../ports/minimap-agents'
import { createHalts } from './halts'
import { openAgentJournal, type AgentJournal } from './journal'
import { createPauses, isHalted } from './pauses'
import { replyText } from './reply-text'
import { createRetry, type Retry } from '../../shared/util/retry'
import { think, type ThoughtSession } from './think'
import type { AgentThoughts } from './thought'

/**
 * Die schmale Naht zum Tor der Agenten-API: Das Mini-Brain liest nur darüber, nie über einen Handler. Der Zusammenbau
 * ruft das Tor dafür als `minimap-agent` ohne Session (agenten-zugriff/22).
 */
export interface AgentOperations {
  read(agentId: string, environment: AbsolutePath, operation: string): Promise<{ text: string } | { reason: string }>
}

interface AgentRuntimeParts {
  /** Die Chats der Inbox; abgeschaltet keine. */
  chats(): AgentChats | undefined
  files: Pick<EnvironmentFiles, 'kind' | 'makeFolder' | 'readText' | 'update' | 'createExclusive' | 'hash'>
  /** Der Name des Journals auf diesem Rechner, für niemanden sonst zu erraten; ohne ihn ruht der Agent. */
  journalName(root: AbsolutePath, agentId: string): Promise<string | undefined>
  operations: AgentOperations
  thoughts: AgentThoughts
  /** Die Agenten einer Umgebung; bis agents-actors-and-personas/75 nur der mitgelieferte. */
  definitions(root: AbsolutePath): readonly AgentDefinition[]
  /** Der auf diesem Rechner aktivierte Stand eines Agenten aus Projektdateien (`revisionOf`), oder keiner. */
  activation(root: AbsolutePath, agentId: string): string | undefined
  /** Der Stand eines Agenten hat sich geändert; der Zusammenbau meldet es den Fenstern. */
  changed(): void
  now(): number
  uuid(): string
  log: Pick<Logger, 'error'>
}

/** Woran eine Aktivierung hängt: Profil und Baum; ändert sich eines, ruht der Agent bis zur neuen. */
export const revisionOf = (files: Pick<EnvironmentFiles, 'hash'>, { id, profile, tree }: AgentDefinition): string =>
  files.hash.sha256OfText(JSON.stringify([id, profile ?? '', tree]))

type Instance = ReturnType<typeof createInstance>

/** Eine beschlossene Wirkung, die auszuführen ist. */
interface Due {
  chat: string
  effect: PlannedEffect
  /** Ihr Stand nach einem Neustart: Eine begonnene Antwort hat dort ihren Text. */
  receipt?: Receipt | undefined
  /** Die Session eines Gedankens, dessen Beginn eine Pause zurücknahm. */
  session?: ThoughtSession
}

/** So lange gilt der Stand des Big-Brains für die Anzeige; vor jedem neuen Beschluss fragt die Laufzeit neu. */
const BRAIN_SHOWN_MS = 60_000

function createInstance(
  parts: AgentRuntimeParts,
  root: AbsolutePath,
  initial: AgentDefinition,
  isOpen: (environment: AbsolutePath) => boolean
) {
  const { changed } = parts
  let agent = initial
  let behavior: BehaviorNode | undefined
  /** Der Stand aus dem Projekt gilt sofort; war er aktiviert und hat sich geändert, ruht der Agent. */
  function adopt(next: AgentDefinition): void {
    agent = next
    const parsed = readBehavior(next.tree)
    behavior = 'reason' in parsed ? undefined : parsed
  }
  adopt(initial)
  const environments = new Set<AbsolutePath>()
  const stop = new AbortController()
  const serially = createSerially()
  let world: World = emptyWorld()
  let journal: AgentJournal | undefined
  let broken = false
  /** Eine Nachricht fand im Journal keinen Platz und wartet im Chat (`record`, `freed`). */
  let refused = false
  /** Beschlossene Wirkungen, die auf das Ende einer Pause oder eines Projektprofils mit derselben Kennung warten. */
  const rested: Due[] = []
  /** Zählt Weckrufe und Notstopps: Kommt einer, während `perform` fragt, ob es warten muss, fragt es neu. */
  let news = 0
  let brain = { connected: false, asked: -BRAIN_SHOWN_MS }

  async function askBrain(at: AbsolutePath): Promise<boolean> {
    const connected = await parts.thoughts.connected(at).catch(() => false)
    brain = { connected, asked: parts.now() }
    return connected
  }

  const wakeUp = (): void => void wake().catch((error: unknown) => parts.log.error('agents.runtime', error))
  const retry = createRetry(wakeUp)
  /** Fragt bald erneut, solange ein Fenster offen ist. */
  function unsure(): void {
    if (environments.size && !stop.signal.aborted) retry.later()
  }
  /** Gehört die Adresse in den Chats noch diesem Agenten und keinem Profil des Projekts? Auch „unklar“ heißt nein. */
  async function addressed(): Promise<boolean> {
    const found = await parts.chats()?.rootOf(root, agent.id)
    if (typeof found === 'object') unsure()
    return found === root
  }

  const { pauses, halt } = createPauses(parts, root, initial.id)
  const rests = (chat: string, effectId: string) =>
    rested.some((one) => one.chat === chat && one.effect.effectId === effectId)

  const halts = createHalts(stop.signal)

  const active = () => agent.origin === 'shipped' || parts.activation(root, agent.id) === revisionOf(parts.files, agent)

  function hold(): Hold | undefined {
    if (!behavior) return 'behavior-invalid'
    if (!active()) return 'inactive'
    return broken ? 'journal-unavailable' : undefined
  }

  /**
   * Schreibt die Zeile, dann erst gilt sie; scheitert das, ruht der Agent, statt ohne Beleg zu handeln. Findet nur eine
   * neue Nachricht keinen Platz, bleibt sie im Chat offen, bis Begonnenes erledigt ist (`freed`). Das Weltbild hier hält
   * lange Texte ganz, das Journal gekürzt: Der Chat bekommt die ganze Antwort.
   */
  async function record(entry: JournalEntry): Promise<boolean> {
    if (!journal || broken || stop.signal.aborted) return false
    const written = await journal.append(entry, world)
    if (written === 'full' && entry.kind === 'tick' && entry.input.type === 'message') {
      refused = true
      parts.log.error('agents.journal', 'journal-full')
      return false
    }
    if (written !== 'written') {
      broken = true
      parts.log.error('agents.journal', 'journal-unavailable')
      changed()
      return false
    }
    world = apply(world, entry)
    changed()
    return true
  }

  /**
   * Eine Zustellung ist zu Ende, gelungen oder nicht: Erst sie macht im Journal Platz, ein beendeter Gedanke belegt ihn
   * noch bis dahin. Wartet eine abgewiesene Nachricht, liest der Agent die Chats einmal neu; findet sie wieder keinen
   * Platz, wartet sie auf die nächste Zustellung. Ein Weckruf je Ende, also keine Schleife.
   */
  function freed({ chat, effectId }: Exclude<AgentInput, { type: 'message' }>): void {
    if (!refused || world.chats[chat]?.receipts[effectId]?.effect.kind !== 'write-reply') return
    refused = false
    wakeUp()
  }

  /** Ein Takt; `true`, wenn die Eingabe im Journal steht. Wirkungen laufen danach, ihr Ergebnis ist ein neuer Takt. */
  const take = (input: AgentInput): Promise<boolean> =>
    serially('tick', async () => {
      const held = hold()
      // Ruht der Agent inzwischen, steht das Ende eines Gedankens trotzdem im Journal; ein Beschluss folgt erst wieder,
      // wenn er aktiv ist.
      const rests = held === 'inactive' && input.type !== 'message'
      if (!behavior || (held && !rests)) return false
      if (input.type === 'message' && knowsMessage(world, input.chat, input.message)) return true
      const { effects, steps } = rests ? { effects: [], steps: [] } : tick(behavior, world, input)
      if (!(await record({ kind: 'tick', at: parts.now(), input, effects, steps }))) return false
      for (const effect of effects) run({ chat: input.chat, effect })
      if (input.type !== 'message') freed(input)
      return true
    })

  const begun = (
    chat: string,
    effectId: string,
    what: Pick<Extract<JournalEntry, { kind: 'sent' }>, 'text' | 'session'>
  ) => serially('tick', () => record({ kind: 'sent', at: parts.now(), chat, effectId, ...what }))

  const messageOf = (chat: string, id: string) => world.chats[chat]?.messages.find((message) => message.id === id)

  async function read(chat: string, effect: Extract<PlannedEffect, { kind: 'api-read' }>): Promise<void> {
    const message = messageOf(chat, effect.message)
    const answer = message
      ? await parts.operations
          .read(agent.id, message.environment as AbsolutePath, effect.operation)
          .catch(() => ({ reason: 'operation-failed' }))
      : { reason: 'operation-failed' }
    const result = 'text' in answer ? { value: answer.text } : { reason: 'failed' as const }
    await take({ type: 'effect-ended', chat, effectId: effect.effectId, ...result })
  }

  /** `text`: Die Antwort war schon begonnen und geht mit demselben Text noch einmal hinaus. */
  async function reply(chat: string, effect: Extract<PlannedEffect, { kind: 'write-reply' }>, text?: string) {
    const { effectId, message } = effect
    const body = text ?? replyText(world.chats[chat], effect)
    const keyOf = (id: string) => `${agent.id}/${id}`
    const earlier = Object.entries(world.chats[chat]?.receipts ?? {}).flatMap(([id, { effect: one, state }]) =>
      one.kind === 'write-reply' && one.message === message && id !== effectId && state !== 'planned' ? [keyOf(id)] : []
    )
    if (text === undefined && !(await begun(chat, effectId, { text: body }))) return
    const written = await parts
      .chats()
      ?.reply(root, agent.id, { chat, message, key: keyOf(effectId), text: body, earlier })
      .catch(() => undefined)
    const reason = !written ? 'answer-unconfirmed' : 'reason' in written ? written.reason : undefined
    await take({ type: 'effect-ended', chat, effectId, ...(reason && { reason }) })
  }

  /** Ein Ergebnis gibt es nur, wenn eine Pause dazwischenkam: die Session, mit der es weitergeht. */
  async function startThought(
    { chat, session: given }: Due,
    effect: Extract<PlannedEffect, { kind: 'start-thought' }>,
    signal: AbortSignal
  ): Promise<ThoughtSession | undefined> {
    const { effectId } = effect
    const thinking = {
      ...{ thoughts: parts.thoughts, agentId: agent.id, chat, now: parts.now, uuid: parts.uuid },
      known: () => world.chats[chat],
      begun: (session: { id: SessionId; environment: AbsolutePath }) => begun(chat, effectId, { session }),
      halted: async () => isHalted(chat, effect, await pauses()),
      withdrawn: () => begun(chat, effectId, {})
    }
    const end = await think(thinking, effect, signal, given)
    if (!end) return undefined
    if ('waits' in end) return end.waits
    const { session, environment, ...rest } = end
    await take({
      ...{ type: 'thought-ended', chat, effectId, ...rest },
      ...(session && { session: { id: session, environment } })
    })
    return undefined
  }

  async function perform(due: Due): Promise<void> {
    const { chat, effect, receipt } = due
    let waits: boolean
    let seen: number
    do {
      seen = news
      waits = !(await addressed()) || isHalted(chat, effect, await pauses())
    } while (seen !== news)
    if (waits) {
      rested.push(due)
      changed()
    } else if (effect.kind === 'api-read') await read(chat, effect)
    else if (effect.kind === 'write-reply') await reply(chat, effect, receipt?.text)
    else {
      const session = await halts.during(chat, effect.message, (signal) => startThought(due, effect, signal))
      if (session) await perform({ ...due, session })
    }
  }

  /** Führt eine Wirkung aus, neben dem Takt: Er wartet nicht auf sie. */
  function run(due: Due): void {
    perform(due).catch((error: unknown) => parts.log.error('agents.effect', error))
  }

  /** Nach dem Nachspielen: Offenes nachholen, einen begonnenen Gedanken nie wiederholen. */
  function recover(): void {
    for (const [chat, { receipts }] of Object.entries(world.chats)) {
      for (const [effectId, receipt] of Object.entries(receipts)) {
        const { effect, state } = receipt
        if (state !== 'planned' && state !== 'sent') continue
        if (state === 'sent' && effect.kind === 'start-thought')
          void take({ type: 'thought-ended', chat, effectId, fault: 'interrupted' })
        else run({ chat, effect, receipt })
      }
    }
  }

  /** Liest das Journal einmal; ein ruhender Agent hat keins und liest keins. */
  const start = (): Promise<void> =>
    serially('start', async () => {
      if (journal || broken || hold()) return
      const name = await parts.journalName(root, agent.id)
      const opened =
        name === undefined ? undefined : await openAgentJournal(parts.files, root, agent.id, name, agent.origin)
      if (!opened || 'reason' in opened) {
        broken = true
        changed()
        return
      }
      journal = opened
      world = opened.world
      recover()
      changed()
    })

  /**
   * Die Umgebung für eine Nachricht, die ihre eigene nicht nennt: der Ordner der Chats, wenn er offen ist, sonst die
   * zuerst geöffnete.
   */
  const environment = () => (environments.has(root) ? root : [...environments][0])

  /** Liest neue Nachrichten und taktet je eine; mehrfach gerufen schadet nicht. */
  const wake = (): Promise<void> =>
    serially('wake', async () => {
      await start()
      const at = environment()
      if (!at || hold() || !(await addressed())) return
      const paused = await pauses()
      news++
      for (const one of rested.splice(0)) {
        if (isHalted(one.chat, one.effect, paused)) rested.push(one)
        else run(one)
      }
      const open = (await parts.chats()?.open(root, agent.id)) ?? []
      if ('reason' in open) return unsure()
      retry.reset()
      for (const { chat, id, text, environment: writtenIn = at } of open) {
        // Ist das Fenster, in dem der Mensch schrieb, geschlossen, wartet seine Nachricht, bis es wieder offen ist.
        if (knowsMessage(world, chat, id) || !isOpen(writtenIn) || paused(chat)) continue
        const brainAt = await askBrain(writtenIn)
        // Fand sie keinen Platz, finden ihn auch die nächsten nicht; der nächste Weckruf beginnt wieder bei ihr.
        if (!(await take({ type: 'message', chat, message: id, text, environment: writtenIn, brain: brainAt }))) return
      }
    })

  return {
    root,
    id: initial.id,
    environments,
    adopt,
    wake,
    retry,
    /** Ein Fenster schließt; mit dem letzten endet das erneute Fragen. */
    closed(environment: AbsolutePath): void {
      environments.delete(environment)
      if (!environments.size) retry.stop()
    },
    /** Bricht den Gedanken zu dieser Nachricht ab; er endet mit `canceled`, danach ist die nächste dran. */
    stopThought: halts.stop,
    /** Bricht jeden laufenden Gedanken ab, wie `stopThought` einen. */
    stopThoughts(): void {
      news++
      halts.stopAll()
    },
    async overview(at: AbsolutePath): Promise<AgentOverview> {
      await start()
      if (parts.now() - brain.asked >= BRAIN_SHOWN_MS) await askBrain(at)
      const halted = hold() ? undefined : await halt()
      const work = agentWork(world, hold(), rests)
      return {
        id: agent.id,
        name: agent.name,
        ...agentStatus(world, hold(), rests, halted),
        ...(halted && { halted }),
        brain: brain.connected,
        ...(world.why && { why: world.why }),
        ...(work.length > 0 && { work })
      }
    },
    /** Nur begonnene Gedanken: Ein zurückgehaltener (`rested`) läuft nicht. */
    thinking: () =>
      Object.values(world.chats).filter(({ thoughts, receipts }) =>
        thoughts.some(({ state, effectId }) => state === 'running' && receipts[effectId]?.state === 'sent')
      ).length,
    sessions: () => Object.values(world.chats).flatMap(({ session }) => (session ? [session.id] : [])),
    /** Die App endet: Laufende Gedanken brechen ab; ihr Ende steht nicht im Journal, beim Start gelten sie als unterbrochen. */
    dispose() {
      stop.abort()
      retry.stop()
    }
  }
}

export interface AgentRuntime extends Pick<MinimapAgents, 'overview' | 'stop'>, Disposable {
  /** Eine Umgebung ist in einem Fenster offen; was zurückkommt, endet, wenn sie schließt. */
  environmentOpened(environment: AbsolutePath): Disposable
  /** In den Chats unter `root` kam eine Nachricht an. */
  messageReceived(root: AbsolutePath): void
  /** So viele Gedanken laufen gerade. */
  running(): number
  /** Die Sessions der Chats: Die Liste der Sessions zeigt sie nicht, damit niemand sonst in sie schreibt. */
  ownSessions(): ReadonlySet<SessionId>
}

export function createAgentRuntime(given: AgentRuntimeParts): AgentRuntime {
  const instances = new Map<string, Instance>()
  /** Je Fenster seine Umgebung; `retry` fragt erneut, solange dort noch kein Agent gefunden ist. */
  const opened: { environment: AbsolutePath; retry: Retry }[] = []
  const isOpen = (environment: AbsolutePath) => opened.some((entry) => entry.environment === environment)
  const failed = (error: unknown) => parts.log.error('agents.runtime', error)

  let followed: { chats: AgentChats; watch: Disposable } | undefined
  /** Die Chats, und mit ihnen Pausen und Notstopp: Schaltet der Nutzer die Inbox aus und ein, sind es andere. */
  function chats(): AgentChats | undefined {
    const now = given.chats()
    if (now === followed?.chats) return now
    followed?.watch.dispose()
    followed = now && {
      chats: now,
      watch: now.follow({
        changed: messageReceived,
        emergency(root) {
          for (const instance of instances.values()) if (instance.root === root) instance.stopThoughts()
        }
      })
    }
    return now
  }
  const parts: AgentRuntimeParts = { ...given, chats }

  const instanceIn = (environment: AbsolutePath, agentId: string) =>
    [...instances.values()].find(({ id, environments }) => id === agentId && environments.has(environment))

  /**
   * Die Agenten zu einer offenen Umgebung; legt fehlende Instanzen an. Ist gerade nicht festzustellen, wem die Adresse
   * gehört, bleibt es bei der bekannten; ohne eine ruft es `unsure`.
   */
  async function instancesFor(environment: AbsolutePath, unsure?: () => void): Promise<Instance[]> {
    const found: Instance[] = []
    for (const agent of parts.definitions(environment)) {
      const known = instanceIn(environment, agent.id)
      const answer = await parts.chats()?.rootOf(environment, agent.id)
      if (typeof answer === 'object' && !known) unsure?.()
      const root = typeof answer === 'object' ? known?.root : answer
      if (!root || !isOpen(environment)) continue
      const key = JSON.stringify([root, agent.id])
      const instance = instances.get(key) ?? createInstance(parts, root, agent, isOpen)
      instances.set(key, instance)
      instance.adopt(agent)
      instance.environments.add(environment)
      found.push(instance)
    }
    return found
  }

  const wake = async (environment: AbsolutePath) => {
    const later = () => {
      for (const entry of opened) if (entry.environment === environment) entry.retry.later()
    }
    for (const instance of await instancesFor(environment, later)) await instance.wake()
  }

  function messageReceived(root: AbsolutePath): void {
    const here = [...instances.values()].filter((instance) => instance.root === root && instance.environments.size)
    for (const instance of here) {
      instance.retry.reset()
      void instance.wake().catch(failed)
    }
    // Ohne Instanz mit offener Umgebung schrieb die Inbox beim Öffnen vielleicht noch nicht selbst, oder ein Profil
    // des Projekts hatte die Adresse: jede offene Umgebung fragt neu.
    if (here.length) return
    for (const { retry } of opened) retry.reset()
    for (const environment of new Set(opened.map((entry) => entry.environment))) void wake(environment).catch(failed)
  }

  return {
    environmentOpened(environment) {
      const entry = { environment, retry: createRetry(() => void wake(environment).catch(failed)) }
      opened.push(entry)
      void wake(environment).catch(failed)
      return {
        dispose() {
          const at = opened.indexOf(entry)
          if (at < 0) return
          opened.splice(at, 1)
          entry.retry.stop()
          if (isOpen(environment)) return
          for (const instance of instances.values()) instance.closed(environment)
        }
      }
    },
    messageReceived,
    async overview(environment) {
      const found = await instancesFor(environment)
      return Promise.all(found.map((instance) => instance.overview(environment)))
    },
    stop(environment: AbsolutePath, { agent, chat, message }: AgentThoughtRef) {
      return instanceIn(environment, agent)?.stopThought(chat, message) ?? false
    },
    running: () => [...instances.values()].reduce((sum, instance) => sum + instance.thinking(), 0),
    ownSessions: () => new Set([...instances.values()].flatMap((instance) => instance.sessions())),
    dispose() {
      followed?.watch.dispose()
      for (const { retry } of opened.splice(0)) retry.stop()
      for (const instance of instances.values()) instance.dispose()
    }
  }
}
