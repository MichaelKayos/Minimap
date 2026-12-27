/**
 * Der vertrauenswürdige App-Rahmen einer Custom-Seite im Hauptprozess
 * (agent-driven-interactions/04, bedienung.md, sicherheit.md): Er öffnet den
 * Gast einer Frage im eigenen Browser-Host (Policy aus 03), hält die lokale
 * Auswahl, die der Gast vorschlägt, und macht erst aus einer Aktion des Nutzers
 * im Rahmen eine Antwort über den Controller.
 *
 * Ein Kurztyp (Ticket 11, Q89) hat keinen Gast: Sein Baustein rendert im
 * Rahmen, `open` zeigt ihn nur in diesem Fenster (`local`), und die Auswahl
 * setzt der Rahmen selbst (`select`). Sperre, Übernahme, Checkpoint und
 * Rückweg sind dieselben wie bei der Custom-Seite.
 *
 * Ein Besitzer je Frage: Jede Frage hat höchstens einen Gast, und er gehört
 * genau einem Fenster. Öffnet ein zweites Fenster dieselbe Frage oder kommt
 * eine neue Fassung, endet der bisherige Gast; seine Instanz gilt nicht mehr.
 * Ein Vorschlag zählt nur von der Instanz des aktiven Gastes und nur für die
 * Fassung, die er zeigt. Gesendet wird nur aus dem Fenster, das die Frage
 * zuletzt geöffnet hat, und nur für die Fassung, die es zeigt; das gilt auch,
 * wenn der Gast nicht laden konnte.
 *
 * Wechselt der Gast das Fenster, stürzt er ab, beendet ihn der Nutzer oder
 * entlädt ihn der Rahmen (Ticket 09), bekommt der nächste Gast derselben
 * Fassung den Checkpoint seines Vorgängers (`restoreOf`): Schritt,
 * Formularwerte und Fokusanker. Ein Checkpoint zählt wie ein Vorschlag nur von
 * der aktiven Instanz.
 */
import type { EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { BrowserReason } from '../../shared/browser'
import { optionOfProposal, pageOf, pageSourceOf } from '../../shared/interactions/custom-page'
import { frameQuestionOf, selectable, type FrameSelection } from '../../shared/interactions/frame-question'
import { createLocalDrafts, draftParts } from './local-drafts'
import { createQuizRuns, quizRoutes } from './quiz-shares'
import { createFrameFeedback, type LiveGrants } from './frame-feedback'
import { frameSubmission } from '../../shared/interactions/frame-send'
import { commentSubmission, type FrameComment } from '../../shared/interactions/quick/compose-comment'
import { researchSubmission, type FrameResearch } from '../../shared/interactions/quick/grilling-research'
import { frameItemOf, type FrameItem, type FrameSend, type GuestRequest } from '../../shared/interactions/frame'
import { canonicalJson, sameJson } from '../../shared/interactions/canonical-json'
import type { GuestProposal } from '../../shared/interactions/guest-bridge'
import type { InteractionEventId, InteractionId } from '../../shared/interactions/ids'
import { finalReason, type Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredController } from '../interaction-mcp'
import type { BrowserHost, Geometry } from '../ports/browser-host'
import type { Disposable } from '../ports/disposable'
import type { InteractionPackages, PackageReason } from '../ports/interaction-packages'
import type { WindowConnection } from '../ports/connection'
import { createViewWrites } from './view-writes'
import { createGuestActivity } from './activity'
import { createGuestStates } from './guest-states'
import { keepsGuestState, keptView } from './kept-view'
import type { SavedGuestState } from '../../shared/interactions/guest-checkpoint'
import type { GuestEnd, NextVersion } from '../../shared/interactions/frame'

/** Das Fenster, dem ein Gast gehört; endet es, enden seine Gäste. */
type BrowserOwner = Pick<WindowConnection, 'id' | 'kind' | 'pageId' | 'isClosed'>

interface FrameParts {
  controller: Pick<StoredController, 'book' | 'submit' | 'interactionsOf' | 'onChange' | 'viewOf' | 'keepView'> &
    Partial<Pick<StoredController, 'changedAt' | 'deliveries'>>
  /** Der eigene Browser-Host der Interaktionsseiten (`createInteractionPolicy`); ohne öffnet kein Gast. */
  host?: BrowserHost
  /** Die Stände der Pakete (`InteractionPackages`); ohne öffnet kein Gast. */
  packages?: Pick<InteractionPackages, 'snapshot'>
  /** Kopiert die freigegebenen Dateien für einen neuen Gast (Ticket 10); ohne bekommt kein Gast Kopien. */
  files?: { provide(interaction: Interaction, instance: string): Promise<void>; released(instance: string): void }
  /** Eine neue Instanz: eine Kennung nach `ID_PATTERN`, die auch als Tab-ID taugt. */
  newInstance(): string
  /** Ein Fenster bekam einen Gast; der Zusammenbau schließt dessen Gäste, wenn das Fenster endet. */
  opened?(owner: BrowserOwner): void
  /** Die Uhr für das Ablaufdatum; ohne `Date.now`. */
  now?(): number
  /**
   * Der Fortschritt neuer Fassungen in der Veröffentlichungsprüfung (Ticket 12); ohne zeigt der Rahmen keinen.
   * Änderungen meldet die Veröffentlichung selbst an die Fenster (`parts.ts`).
   */
  publication?: { progressOf(id: InteractionId): NextVersion | undefined }
  /** Die Live-Freigaben einzelner Felder (Ticket 18), nur im Speicher; ohne gibt der Rahmen keine frei. */
  live?: LiveGrants
  /** Angeheftet bleibt eine Frage auch geschlossen in der Liste (Ticket 23, Q59). */
  pinned?(id: string): boolean
}

/** Warum das Paket keinen Stand bekam, als Grund des Rahmens. */
function packageRefusal(reason: PackageReason): FrameRefusal {
  if (reason === 'too-large') return refuse('limit_exceeded')
  return reason === 'failed' ? refuse('unavailable') : { reason: 'invalid-address' }
}

/** Der aktive Gast einer Frage: Instanz, gezeigte Fassung und das Fenster, dem er gehört. */
interface Guest {
  instance: string
  version: number
  owner: BrowserOwner
  /** Hat das Dokument fertig geladen (`loading: false` des Hosts)? Bis dahin zeigt der Rahmen „Wird geladen“. */
  ready: boolean
}

/** Geöffnet: der Gast mit seiner Tab-ID, oder ein Baustein, der im Rahmen selbst rendert (Ticket 11). */
type Opened = { tabId: string } | { local: true }

/** Ein Grund des Vertrags oder, beim Öffnen des Gastes, des Browser-Hosts. */
type FrameRefusal = Refusal | Refused<BrowserReason>

export function createInteractionFrame(parts: FrameParts) {
  const { controller, host, packages } = parts
  const guests = new Map<InteractionId, Guest>()
  /**
   * Welches Fenster eine Frage zeigt und in welcher Fassung; gilt auch, wenn ihr
   * Gast nicht öffnen konnte: Ablehnen und eigene Antwort bleiben dann möglich.
   */
  const shown = new Map<InteractionId, { owner: BrowserOwner; version: number }>()
  const instances = new Map<string, InteractionId>()
  /** Die zuletzt vorgeschlagene Folgeaktion je Frage und Fassung; erst die Bestätigung im Rahmen sendet sie. */
  const requests = new Map<InteractionId, { version: number; request: GuestRequest }>()
  const listeners = new Set<(environmentId: string) => void>()
  const changed = (environmentId: string): void => [...listeners].forEach((listener) => listener(environmentId))

  const interactionOf = (id: string): Interaction | undefined => controller.book().interactions[id]
  /** Die Checkpoints der Gäste je Frage (Ticket 09). */
  const states = createGuestStates((id) => controller.viewOf(id))
  /** Warum der Gast einer Frage endete, während ihr Rahmen offen blieb; das nächste Öffnen löscht es. */
  const ended = new Map<InteractionId, GuestEnd>()

  const now = parts.now ?? Date.now

  /** Die lokale Auswahl je Frage; sie geht nie an den Agenten, bis der Nutzer sendet (Q33). */
  const drafts = createLocalDrafts((id) => controller.viewOf(id), now)
  /** Der lokale Lauf je Quiz (Ticket 28); er sendet nie. */
  const quizRuns = createQuizRuns(controller, now)
  /** Markierungen und Live-Freigaben (Ticket 18); eine Freigabe liest nur den lokalen Entwurf dieser Fassung. */
  const feedback = createFrameFeedback({ ...parts, now, guests, draftOf: (interaction) => drafts.current(interaction) })

  /** Beendet den Gast einer Frage; die Auswahl bleibt, solange ihre Fassung gilt. */
  function retire(id: InteractionId): Promise<void> {
    views.flush(id)
    activity.forget(id)
    const guest = guests.get(id)
    if (!guest) return Promise.resolve()
    guests.delete(id)
    instances.delete(guest.instance)
    return host?.close(guest.instance) ?? Promise.resolve()
  }

  /**
   * Die Fragen einer Umgebung im Rahmen, ohne geschlossene, außer angeheftete (Ticket 23). Eine abgelaufene
   * bleibt mit ihrem Zustand sichtbar, zählt aber nicht als offen (`shownInFrame`).
   */
  const listed = (interactions: readonly Interaction[], viewer?: Pick<BrowserOwner, 'id'>): FrameItem[] =>
    interactions
      .filter((interaction) => interaction.state !== 'closed' || parts.pinned?.(interaction.id) === true)
      .flatMap((interaction) => itemOf(interaction, viewer) ?? [])

  /** Die offene Folgeaktion der gezeigten Fassung, solange die Frage offen ist. */
  function requestOf(interaction: Interaction): GuestRequest | undefined {
    const pending = requests.get(interaction.id)
    if (finalReason(interaction, now())) return undefined
    return pending?.version === interaction.version ? pending.request : undefined
  }

  /** Die Frage für ein Fenster: mit Auswahl, Vorschlag und ob ihr Gast in diesem Fenster liegt. */
  function itemOf(interaction: Interaction, viewer?: Pick<BrowserOwner, 'id'>): FrameItem | undefined {
    const proposal = requestOf(interaction)
    const view = shown.get(interaction.id)
    const guest = guests.get(interaction.id)
    const guestEnded = ended.get(interaction.id)
    const changedAt = controller.changedAt?.(interaction.id)
    // Prüfung oder Sperre einer neuen Fassung (Ticket 12); eine beantwortete oder beendete Frage bekommt keine mehr.
    const nextVersion = finalReason(interaction, now()) ? undefined : parts.publication?.progressOf(interaction.id)
    // Ein unbestätigter Auftrag (Antwort, Korrektur, Ablauf) heißt im Rahmen „Zustellung ausstehend“ (Ticket 07, 08).
    const pendingDelivery = controller
      .deliveries?.(interaction.owner.environmentId)
      .find((delivery) => delivery.interactionId === interaction.id)?.status
    const draft = drafts.current(interaction)
    return frameItemOf(interaction, draft?.optionId, {
      ...quizRuns.partOf(interaction),
      ...draftParts(draft),
      ...(changedAt !== undefined && { changedAt }),
      ...(pendingDelivery && { pendingDelivery }),
      ...(proposal && { proposal }),
      ...(viewer && view && { shownHere: view.owner.id === viewer.id }),
      ...(guest && { guestReady: guest.ready }),
      ...(guestEnded && (!viewer || view?.owner.id === viewer.id) && { guestEnded }),
      ...(nextVersion && { nextVersion }),
      ...feedback.partOf(interaction)
    })
  }

  function items(environmentId: string, viewer?: Pick<BrowserOwner, 'id'>): FrameItem[] {
    return listed(controller.interactionsOf(environmentId), viewer)
  }

  /**
   * Die Fragen eines Fensters: die Ordner `roots` lädt der Rahmen aus dem
   * Speicher, dazu zählt jede geladene Frage, deren Arbeitsordner `within`
   * annimmt (ein Unterordner, eine andere Schreibung desselben Ordners).
   */
  function itemsWithin(
    roots: readonly string[],
    within: (environmentId: string) => boolean,
    viewer?: Pick<BrowserOwner, 'id'>
  ): FrameItem[] {
    for (const root of roots) controller.interactionsOf(root)
    return listed(
      Object.values(controller.book().interactions).filter((interaction) => within(interaction.owner.environmentId)),
      viewer
    )
  }

  /** Das laufende Öffnen je Frage: Ein zweites wartet darauf, sonst überschriebe es einen offenen Gast. */
  const opening = new Map<InteractionId, Promise<void>>()

  /**
   * Öffnet den Gast der aktiven Fassung für dieses Fenster, oder gibt den
   * vorhandenen zurück. Ein Gast eines anderen Fensters oder einer älteren
   * Fassung endet vorher. Je Frage öffnet einer nach dem anderen.
   */
  function open(owner: BrowserOwner, id: InteractionId): Promise<Opened | FrameRefusal> {
    const run = (opening.get(id) ?? Promise.resolve()).then(() => openNow(owner, id))
    const settled = run.then(
      () => undefined,
      () => undefined
    )
    opening.set(id, settled)
    void settled.then(() => {
      if (opening.get(id) === settled) opening.delete(id)
    })
    return run
  }

  async function openNow(owner: BrowserOwner, id: InteractionId): Promise<Opened | FrameRefusal> {
    const interaction = interactionOf(id)
    const question = interaction && frameQuestionOf(interaction)
    if (!interaction || !question) return refuse('unauthorized')
    show(owner, interaction)
    ended.delete(id)
    // Ein Baustein rendert im Rahmen selbst: kein Gast, kein Paket (Q89).
    if (question.block) return { local: true }
    const page = pageOf(interaction)
    if (!page) return refuse('unauthorized')
    if (!host || !packages) return refuse('unavailable')
    const current = guests.get(id)
    if (current?.owner.id === owner.id && current.version === interaction.version) return { tabId: current.instance }
    await retire(id)
    // Der Gast lädt den unveränderlichen Stand dieser Fassung, nie den Arbeitsordner (sicherheit.md).
    const { workdir = interaction.owner.environmentId } = interaction.owner
    const { version } = interaction
    const snapshot = await packages.snapshot({
      interactionId: id,
      version,
      workdir,
      ...pageSourceOf(page),
      entry: page.entry
    })
    if ('reason' in snapshot) return packageRefusal(snapshot.reason)
    if (interactionOf(id)?.version !== version || shown.get(id)?.owner.id !== owner.id) return refuse('conflict')
    return launchGuest(owner, interaction, page.entry, snapshot.root)
  }

  /** Startet den Gast einer Fassung aus ihrem Stand: Instanz, Dateien, Tab; ersetzt oder geschlossen heißt Konflikt. */
  async function launchGuest(
    owner: BrowserOwner,
    interaction: Interaction,
    entry: EntryPath,
    root: string
  ): Promise<Opened | FrameRefusal> {
    if (!host) return refuse('unavailable')
    const { id, version } = interaction
    const instance = parts.newInstance()
    // Über der Obergrenze lebender Gäste weicht zuerst der am längsten verborgene (Ticket 09).
    for (const victim of activity.roomFor([...guests.keys()].filter((other) => other !== id).length)) unload(victim)
    const guest: Guest = { instance, version, owner, ready: false }
    guests.set(id, guest)
    instances.set(instance, id)
    await parts.files?.provide(interaction, instance)
    // Während des Kopierens geschlossen oder ersetzt: Die Kopien dieser Instanz braucht niemand mehr.
    if (guests.get(id) !== guest) {
      parts.files?.released(instance)
      return refuse('conflict')
    }
    const address = { kind: 'file' as const, root, entry, isolation: instance }
    const opened = await host.open(owner, { tabId: instance, slot: 0, address })
    if (guests.get(id) !== guest) return refuse('conflict')
    if (!('reason' in opened)) return { tabId: instance }
    await retire(id)
    parts.files?.released(instance)
    return opened
  }

  /** Dieses Fenster zeigt die Frage in ihrer Fassung; ein anderes, das sie zeigte, erfährt es über `shownHere`. */
  function show(owner: BrowserOwner, interaction: Interaction): void {
    const before = shown.get(interaction.id)
    shown.set(interaction.id, { owner, version: interaction.version })
    if (before && before.owner.id !== owner.id) changed(interaction.owner.environmentId)
    parts.opened?.(owner)
  }

  /**
   * Ein Baustein ohne Gast, den gerade kein Fenster zeigt, gilt als in diesem gezeigt: So antwortet die Karte im
   * Chat (Ablehnen, eigene Antwort, eine Auswahl nach einem Neustart), ohne die Übersicht zu öffnen. Zeigt ihn ein
   * anderes Fenster, bleibt er dort.
   */
  function claimBlock(owner: BrowserOwner, id: InteractionId): void {
    const interaction = interactionOf(id)
    if (interaction && !shown.has(id) && frameQuestionOf(interaction)?.block) show(owner, interaction)
  }

  /**
   * Die Auswahl im Baustein eines Kurztyps (Ticket 11): Ohne Gast setzt der
   * Rahmen sie selbst, aus der Übersicht wie aus der Karte im Chat. Sie gilt
   * nur für die gezeigte Fassung einer offenen Frage und nur, solange kein
   * anderes Fenster die Frage zeigt; dieses Fenster zeigt sie danach. Sie
   * sendet nie und ändert am Controller nichts außer der gemerkten Ansicht.
   */
  function select(owner: BrowserOwner, id: InteractionId, choice: FrameSelection): FrameItem | FrameRefusal {
    const interaction = interactionOf(id)
    const holder = shown.get(id)
    if (!interaction || (holder && holder.owner.id !== owner.id)) return refuse('unauthorized')
    const question = selectable(interaction, choice, now())
    if ('reason' in question) return question
    if (holder?.version !== interaction.version) show(owner, interaction)
    if (drafts.choose(id, question.question.id, choice, question)) {
      views.changed(id)
      changed(interaction.owner.environmentId)
    }
    return itemAfter(owner, id)
  }

  /** Ein Vorschlag des Gastes: nur von der aktiven Instanz, für die Fassung, die sie zeigt. */
  function propose(instance: string, proposal: GuestProposal): void {
    const id = instances.get(instance)
    const guest = id && guests.get(id)
    const interaction = id && interactionOf(id)
    if (!id || !guest || guest.instance !== instance || interaction?.version !== guest.version) return
    if (finalReason(interaction, now())) return
    if (proposal.kind === 'request') return proposeRequest(interaction, guest.version, proposal)
    if (proposal.kind === 'checkpoint') return keepState(interaction, guest.version, proposal.state)
    const page = pageOf(interaction)
    const optionId = page && optionOfProposal(page, proposal)
    if (!optionId || interaction.state !== 'pending') return
    // Dieselbe Auswahl noch einmal ändert nichts und meldet nichts.
    if (!drafts.set(id, page.question.id, { version: guest.version, optionId })) return
    views.changed(id)
    changed(interaction.owner.environmentId)
  }

  /** Schreibt Auswahl und Checkpoint der Frage (`kept-view.ts`); scheitert der Speicher, bleiben sie für diesen Lauf im Rahmen. */
  function keepDraft(id: InteractionId): void {
    const interaction = interactionOf(id)
    const view = interaction && keptView(interaction, drafts, states, controller.viewOf(id))
    if (view) controller.keepView(id, view)
  }

  /** Der Checkpoint des aktiven Gastes in jedem offenen Zustand; gespeichert gedrosselt wie die Auswahl. */
  function keepState(interaction: Interaction, version: number, state: SavedGuestState): void {
    if (keepsGuestState(interaction) && states.keep(interaction.id, version, state)) views.changed(interaction.id)
  }

  /** Beendet den Gast, ohne den Rahmen zu schließen; der nächste bekommt den Checkpoint (Ticket 09). */
  function end(id: InteractionId, why: GuestEnd): Promise<void> {
    const interaction = interactionOf(id)
    ended.set(id, why)
    const retired = retire(id)
    if (interaction) changed(interaction.owner.environmentId)
    return retired
  }

  /** Entlädt einen inaktiven Gast; nichts geht an den Controller, kein Agent startet. */
  function unload(id: InteractionId): void {
    if (guests.has(id)) void end(id, 'unloaded')
  }
  const activity = createGuestActivity(unload, now)

  const views = createViewWrites(keepDraft)

  /** Eine Folgeaktion des Gastes merkt sich der Rahmen; dieselbe noch einmal meldet nichts. */
  function proposeRequest(interaction: Interaction, version: number, proposal: GuestRequest): void {
    const request = { action: proposal.action, data: proposal.data }
    const before = requests.get(interaction.id)
    if (before?.version === version && canonicalJson(before.request) === canonicalJson(request)) return
    requests.set(interaction.id, { version, request })
    changed(interaction.owner.environmentId)
  }

  /** Die Frage, wenn dieses Fenster sie in dieser Fassung zeigt; sonst der Grund. */
  function shownTo(owner: BrowserOwner, id: InteractionId, version: number): Interaction | Refusal {
    const interaction = interactionOf(id)
    const view = shown.get(id)
    if (!interaction || view?.owner.id !== owner.id) return refuse('unauthorized')
    if (view.version !== version || interaction.version !== version) return refuse('conflict')
    return interaction
  }

  /** Die Frage nach einer Übermittlung für dieses Fenster. */
  function itemAfter(owner: BrowserOwner, id: InteractionId): FrameItem | Refusal {
    const after = interactionOf(id)
    return (after && itemOf(after, owner)) ?? refuse('unavailable')
  }

  /** Übergibt eine Übermittlung dem Controller und gibt die Frage danach für dieses Fenster zurück. */
  function submitted(
    owner: BrowserOwner,
    id: InteractionId,
    submission: Record<string, unknown>
  ): FrameItem | FrameRefusal {
    const sent = controller.submit(id, submission)
    return 'reason' in sent ? sent : itemAfter(owner, id)
  }

  /** Eine Aktion des Nutzers im Rahmen: nur aus dem Fenster, das die Frage zeigt, für die Fassung, die es zeigt. */
  function send(owner: BrowserOwner, id: InteractionId, action: FrameSend): FrameItem | FrameRefusal {
    claimBlock(owner, id)
    const interaction = shownTo(owner, id, action.version)
    if ('reason' in interaction) return interaction
    views.flush(id)
    // Ein Baustein sendet über den Rückweg seines Kurztyps; ein Wert zur erneuten Prüfung sperrt (Ticket 17).
    const raw = frameSubmission(interaction, action, drafts.current(interaction))
    return 'submission' in raw ? submitted(owner, id, raw.submission) : raw
  }

  /**
   * Ein ausdrücklicher Kommentar zu einer Zeile (Ticket 37) oder eine Rückfrage zu einem Schritt der Fragerunde
   * (Ticket 15, mit `stepId`): wie eine Aktion nur aus dem Fenster und der Fassung.
   */
  function comment(owner: BrowserOwner, id: InteractionId, input: FrameComment | FrameResearch) {
    claimBlock(owner, id)
    const interaction = shownTo(owner, id, input.version)
    if ('reason' in interaction) return interaction
    const raw = 'stepId' in input ? researchSubmission(interaction, input) : commentSubmission(interaction, input)
    return 'submission' in raw ? submitted(owner, id, raw.submission) : raw
  }

  /**
   * Der Nutzer bestätigt die vorgeschlagene Folgeaktion: nur genau die, die der
   * Gast für diese Fassung vorschlug, mit den Daten, die der Rahmen zeigte.
   * Tauschte der Gast die Daten seither aus, ist das `conflict`. Erst das
   * ergibt das Ereignis `request`; dieselbe `eventId` mit anderem Inhalt prüft
   * der Controller.
   */
  function confirmRequest(
    owner: BrowserOwner,
    id: InteractionId,
    confirm: { version: number; eventId: InteractionEventId; action: string; data: GuestRequest['data'] }
  ): FrameItem | FrameRefusal {
    const interaction = shownTo(owner, id, confirm.version)
    if ('reason' in interaction) return interaction
    const known = interaction.events.some((event) => event.eventId === confirm.eventId)
    const pending = requestOf(interaction)
    views.flush(id)
    const payload = { action: confirm.action, data: confirm.data }
    if (!known && pending?.action !== confirm.action) return refuse('conflict', '/action')
    if (!known && !sameJson(pending?.data, confirm.data)) return refuse('conflict', '/data')
    const sent = controller.submit(id, { eventId: confirm.eventId, version: confirm.version, kind: 'request', payload })
    if ('reason' in sent) return sent
    if (requests.get(id)?.request === pending) requests.delete(id)
    return itemAfter(owner, id)
  }

  /** Die Fläche des Gastes, nur für das Fenster, dem er gehört. */
  function place(owner: BrowserOwner, id: InteractionId, geometry: Geometry): void {
    const guest = guests.get(id)
    if (guest?.owner.id !== owner.id) return
    host?.place(guest.instance, geometry)
    activity.placed(id, !('shown' in geometry))
  }

  /** Der Nutzer beendet die Seite seines Fensters, etwa eine hängende; die Frage bleibt offen. */
  function stop(owner: BrowserOwner, id: InteractionId): Promise<void> {
    return guests.get(id)?.owner.id === owner.id ? end(id, 'stopped') : Promise.resolve()
  }

  /** Der Checkpoint, den der Gast dieser Instanz beim Laden zurückbekommt; nur für die aktive Instanz. */
  function restoreOf(instance: string): SavedGuestState | undefined {
    const id = instances.get(instance)
    const guest = id && guests.get(id)
    if (!id || !guest || guest.instance !== instance) return undefined
    return states.of(id, guest.version)
  }

  /** Das Fenster schließt den Rahmen: sein Gast endet, die Auswahl bleibt. */
  function close(owner: BrowserOwner, id: InteractionId): Promise<void> {
    if (shown.get(id)?.owner.id === owner.id) {
      shown.delete(id)
      ended.delete(id)
      views.flush(id)
    }
    return guests.get(id)?.owner.id === owner.id ? retire(id) : Promise.resolve()
  }

  /** Ein Fenster endet: alle seine Gäste enden. */
  async function closeScope(owner: BrowserOwner): Promise<void> {
    for (const [id, view] of [...shown]) if (view.owner.id === owner.id) shown.delete(id)
    const own = [...guests].filter(([, guest]) => guest.owner.id === owner.id).map(([id]) => id)
    await Promise.all(own.map(retire))
  }

  const stopChanges = controller.onChange((interaction, before) => {
    if (drafts.settle(interaction, before)) views.changed(interaction.id)
    const request = requests.get(interaction.id)
    if (request && request.version !== interaction.version) requests.delete(interaction.id)
    states.settle(interaction.id, interaction.version)
    const guest = guests.get(interaction.id)
    // Eine neue Fassung oder eine geschlossene Frage: Der bisherige Gast zeigt nichts Gültiges mehr.
    if (guest && (guest.version !== interaction.version || interaction.state === 'closed')) void retire(interaction.id)
    changed(interaction.owner.environmentId)
  })
  const hostEvents = host?.on((event) => {
    if (event.kind === 'loading') return loaded(event.tabId, !event.loading)
    if (event.kind === 'crashed') return crashed(event.tabId)
    if (event.kind !== 'closed') return
    const id = instances.get(event.tabId)
    if (id && guests.get(id)?.instance === event.tabId) guests.delete(id)
    instances.delete(event.tabId)
  })

  /** Der Renderer des aktiven Gastes ist weg: Er endet, der nächste bekommt den Checkpoint. */
  function crashed(tabId: string): void {
    const id = instances.get(tabId)
    if (id && guests.get(id)?.instance === tabId) void end(id, 'crashed')
  }

  /** Der Gast meldet, ob sein Dokument steht; eine Änderung erfährt die Oberfläche über `guestReady`. */
  function loaded(tabId: string, ready: boolean): void {
    const id = instances.get(tabId)
    const guest = id && guests.get(id)
    const interaction = id && interactionOf(id)
    if (!guest || guest.instance !== tabId || guest.ready === ready || !interaction) return
    guest.ready = ready
    changed(interaction.owner.environmentId)
  }

  return {
    items,
    itemsWithin,
    open,
    propose,
    send,
    select,
    /** Aktion im Quiz (28) und Teilen eines Versuchs (29): nur aus dem Fenster und für die Fassung, die es zeigt. */
    ...quizRoutes(controller, quizRuns, now)({ claimBlock, shownTo, changed, itemAfter }),
    comment,
    /** Markierungen, Live-Freigabe und Einfrieren zum Markieren (Ticket 18): wie eine Aktion nur aus dem Fenster. */
    ...feedback.routes({ claimBlock, shownTo, itemAfter, changed }),
    confirmRequest,
    /** Für Bestätigungen außerhalb des Rahmens (Übergabe, Bericht, Architektur): nur aus dem zeigenden Fenster. */
    claimBlock,
    shownTo,
    place,
    stop,
    restoreOf,
    close,
    closeScope,
    isGuest: (page: Pick<WindowConnection, 'pageId'>) => host?.isGuest(page) ?? false,
    onChange(listener: (environmentId: string) => void): Disposable {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    dispose(): void {
      stopChanges()
      feedback.dispose()
      quizRuns.dispose()
      activity.dispose()
      views.dispose()
      hostEvents?.dispose()
      for (const id of [...guests.keys()]) void retire(id)
    }
  }
}

export type InteractionFrame = ReturnType<typeof createInteractionFrame>
