/**
 * Der vertrauenswürdige App-Rahmen einer Custom-Seite im Hauptprozess
 * (agent-driven-interactions/04, bedienung.md, sicherheit.md): Er öffnet den
 * Gast einer Frage im eigenen Browser-Host (Policy aus 03), hält die lokale
 * Auswahl, die der Gast vorschlägt, und macht erst aus einer Aktion des Nutzers
 * im Rahmen eine Antwort über den Controller.
 *
 * Ein Besitzer je Frage: Jede Frage hat höchstens einen Gast, und er gehört
 * genau einem Fenster. Öffnet ein zweites Fenster dieselbe Frage oder kommt
 * eine neue Fassung, endet der bisherige Gast; seine Instanz gilt nicht mehr.
 * Ein Vorschlag zählt nur von der Instanz des aktiven Gastes und nur für die
 * Fassung, die er zeigt. Gesendet wird nur aus dem Fenster, das die Frage
 * zuletzt geöffnet hat, und nur für die Fassung, die es zeigt; das gilt auch,
 * wenn der Gast nicht laden konnte.
 */
import type { Refused } from '../../shared/file-problem'
import type { BrowserReason } from '../../shared/browser'
import { optionOfProposal, pageOf, type CustomPage } from '../../shared/interactions/custom-page'
import {
  draftOfView,
  draftView,
  frameItemOf,
  submissionOf,
  type FrameItem,
  type FrameSend,
  type GuestRequest,
  type LocalDraft
} from '../../shared/interactions/frame'
import { canonicalJson, sameJson } from '../../shared/interactions/canonical-json'
import type { GuestProposal } from '../../shared/interactions/guest-bridge'
import type { InteractionEventId, InteractionId } from '../../shared/interactions/ids'
import { finalReason, isDue, type Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredController } from '../interaction-mcp'
import type { BrowserHost, Geometry } from '../ports/browser-host'
import type { Disposable } from '../ports/disposable'
import type { InteractionPackages, PackageReason } from '../ports/interaction-packages'
import type { WindowConnection } from '../ports/connection'
import { createViewWrites } from './view-writes'

/** Das Fenster, dem ein Gast gehört; endet es, enden seine Gäste. */
type BrowserOwner = Pick<WindowConnection, 'id' | 'kind' | 'pageId' | 'isClosed'>

interface FrameParts {
  controller: Pick<StoredController, 'book' | 'submit' | 'interactionsOf' | 'onChange' | 'viewOf' | 'keepView'>
  /** Der eigene Browser-Host der Interaktionsseiten (`createInteractionPolicy`); ohne öffnet kein Gast. */
  host?: BrowserHost
  /** Die Stände der Pakete (`InteractionPackages`); ohne öffnet kein Gast. */
  packages?: Pick<InteractionPackages, 'snapshot'>
  /** Eine neue Instanz: eine Kennung nach `ID_PATTERN`, die auch als Tab-ID taugt. */
  newInstance(): string
  /** Ein Fenster bekam einen Gast; der Zusammenbau schließt dessen Gäste, wenn das Fenster endet. */
  opened?(owner: BrowserOwner): void
  /** Die Uhr für das Ablaufdatum; ohne `Date.now`. */
  now?(): number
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
  /** Die lokale Auswahl je Frage; sie geht nie an den Agenten, bis der Nutzer sendet. */
  const drafts = new Map<InteractionId, LocalDraft>()
  /** Die zuletzt vorgeschlagene Folgeaktion je Frage und Fassung; erst die Bestätigung im Rahmen sendet sie. */
  const requests = new Map<InteractionId, { version: number; request: GuestRequest }>()
  const listeners = new Set<(environmentId: string) => void>()
  const changed = (environmentId: string) => {
    for (const listener of [...listeners]) listener(environmentId)
  }

  const interactionOf = (id: string): Interaction | undefined => controller.book().interactions[id]

  const now = parts.now ?? Date.now

  /** Die Auswahl der gezeigten Fassung; eine beantwortete, geschlossene oder fällige Frage hat keine mehr. */
  function draftOf(interaction: Interaction): string | undefined {
    if (interaction.state !== 'pending' || isDue(interaction, now())) return undefined
    const page = pageOf(interaction)
    const draft = page ? storedDraft(interaction.id, page) : drafts.get(interaction.id)
    return draft?.version === interaction.version ? draft.optionId : undefined
  }

  /** Die Auswahl im Rahmen; nach einem Neustart steht sie nur im Speicher (Q33). */
  function storedDraft(id: InteractionId, page: CustomPage): LocalDraft | undefined {
    return drafts.get(id) ?? draftOfView(controller.viewOf(id), page.question.id)
  }

  /** Beendet den Gast einer Frage; die Auswahl bleibt, solange ihre Fassung gilt. */
  function retire(id: InteractionId): Promise<void> {
    views.flush(id)
    const guest = guests.get(id)
    if (!guest) return Promise.resolve()
    guests.delete(id)
    instances.delete(guest.instance)
    return host?.close(guest.instance) ?? Promise.resolve()
  }

  /**
   * Die Fragen einer Umgebung im Rahmen, ohne geschlossene. Eine abgelaufene
   * bleibt mit ihrem Zustand sichtbar, zählt aber nicht als offen (`shownInFrame`).
   */
  const listed = (interactions: readonly Interaction[], viewer?: Pick<BrowserOwner, 'id'>): FrameItem[] =>
    interactions
      .filter((interaction) => interaction.state !== 'closed')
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
    return frameItemOf(interaction, draftOf(interaction), {
      ...(proposal && { proposal }),
      ...(viewer && view && { shownHere: view.owner.id === viewer.id }),
      ...(guest && { guestReady: guest.ready })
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
  function open(owner: BrowserOwner, id: InteractionId): Promise<{ tabId: string } | FrameRefusal> {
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

  async function openNow(owner: BrowserOwner, id: InteractionId): Promise<{ tabId: string } | FrameRefusal> {
    const interaction = interactionOf(id)
    const page = interaction && pageOf(interaction)
    if (!interaction || !page) return refuse('unauthorized')
    const before = shown.get(id)
    shown.set(id, { owner, version: interaction.version })
    // Ein anderes Fenster übernimmt: Das bisherige erfährt es über `shownHere`.
    if (before && before.owner.id !== owner.id) changed(interaction.owner.environmentId)
    parts.opened?.(owner)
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
      packagePath: page.package,
      entry: page.entry
    })
    if ('reason' in snapshot) return packageRefusal(snapshot.reason)
    if (interactionOf(id)?.version !== version || shown.get(id)?.owner.id !== owner.id) return refuse('conflict')
    const instance = parts.newInstance()
    const guest: Guest = { instance, version, owner, ready: false }
    guests.set(id, guest)
    instances.set(instance, id)
    const address = { kind: 'file' as const, root: snapshot.root, entry: page.entry, isolation: instance }
    const opened = await host.open(owner, { tabId: instance, slot: 0, address })
    if (guests.get(id) !== guest) return refuse('conflict')
    if (!('reason' in opened)) return { tabId: instance }
    await retire(id)
    return opened
  }

  /** Ein Vorschlag des Gastes: nur von der aktiven Instanz, für die Fassung, die sie zeigt. */
  function propose(instance: string, proposal: GuestProposal): void {
    const id = instances.get(instance)
    const guest = id && guests.get(id)
    const interaction = id && interactionOf(id)
    if (!id || !guest || guest.instance !== instance || interaction?.version !== guest.version) return
    if (finalReason(interaction, now())) return
    if (proposal.kind === 'request') return proposeRequest(interaction, guest.version, proposal)
    const page = pageOf(interaction)
    const optionId = page && optionOfProposal(page, proposal)
    if (!optionId || interaction.state !== 'pending') return
    // Dieselbe Auswahl noch einmal ändert nichts und meldet nichts.
    const before = storedDraft(id, page)
    if (before?.version === guest.version && before.optionId === optionId) return
    const draft = { version: guest.version, optionId }
    drafts.set(id, draft)
    views.changed(id)
    changed(interaction.owner.environmentId)
  }

  /**
   * Schreibt die Auswahl der Frage, solange sie für die aktuelle Fassung gilt; gemerkt
   * auch über einen Neustart. Scheitert der Speicher, bleibt sie für diesen Lauf im Rahmen.
   */
  function keepDraft(id: InteractionId): void {
    const draft = drafts.get(id)
    const interaction = interactionOf(id)
    const page = interaction && pageOf(interaction)
    if (!draft || !page || interaction.state !== 'pending' || interaction.version !== draft.version) return
    controller.keepView(id, draftView(page.question.id, draft))
  }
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
    const interaction = shownTo(owner, id, action.version)
    if ('reason' in interaction) return interaction
    views.flush(id)
    const raw = submissionOf(interaction, action, draftOf(interaction))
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
    if (guest?.owner.id === owner.id) host?.place(guest.instance, geometry)
  }

  /** Das Fenster schließt den Rahmen: sein Gast endet, die Auswahl bleibt. */
  function close(owner: BrowserOwner, id: InteractionId): Promise<void> {
    if (shown.get(id)?.owner.id === owner.id) {
      shown.delete(id)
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

  const stopChanges = controller.onChange((interaction) => {
    const draft = drafts.get(interaction.id)
    if (draft && draft.version !== interaction.version) drafts.delete(interaction.id)
    const request = requests.get(interaction.id)
    if (request && request.version !== interaction.version) requests.delete(interaction.id)
    const guest = guests.get(interaction.id)
    // Eine neue Fassung oder eine geschlossene Frage: Der bisherige Gast zeigt nichts Gültiges mehr.
    if (guest && (guest.version !== interaction.version || interaction.state === 'closed')) void retire(interaction.id)
    changed(interaction.owner.environmentId)
  })
  const hostEvents = host?.on((event) => {
    if (event.kind === 'loading') return loaded(event.tabId, !event.loading)
    if (event.kind !== 'closed') return
    const id = instances.get(event.tabId)
    if (id && guests.get(id)?.instance === event.tabId) guests.delete(id)
    instances.delete(event.tabId)
  })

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
    confirmRequest,
    place,
    close,
    closeScope,
    isGuest: (page: Pick<WindowConnection, 'pageId'>) => host?.isGuest(page) ?? false,
    onChange(listener: (environmentId: string) => void): Disposable {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    dispose(): void {
      stopChanges()
      views.dispose()
      hostEvents?.dispose()
      for (const id of [...guests.keys()]) void retire(id)
    }
  }
}

export type InteractionFrame = ReturnType<typeof createInteractionFrame>
