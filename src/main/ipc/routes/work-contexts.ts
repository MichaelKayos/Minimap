/**
 * Anfragen der Arbeitsstände (M15, Tickets 49 bis 51). Es zählt nur der Ordner des Fensters;
 * der Hauptprozess ordnet ihn einem Projekt zu und liest und schreibt nur dort. Ein Fenster
 * schreibt als Nutzer: Urheber und Quellsession setzt nie die Oberfläche. Nach einer bestätigten
 * Änderung erfahren alle Umgebungs-Fenster die neue Revision (ADR 0028: erst danach benachrichtigen).
 *
 * Freigaben (Ticket 51): Die Oberfläche nennt nur die Session; Instanz, Agent und Konto liest der
 * Hauptprozess aus der nativen Bindung. Ein externes Terminal oder eine unbekannte Session bleibt
 * gesperrt (Forschung 46). Bis ein ausgewählter Agent eigens nachgewiesen ist, gilt als Agent der
 * Hauptagent der Anbieterinstanz; ein Unteragent hat in dieser Bindung keine eigene Identität.
 * Deshalb erteilt die Route noch keine Dauerrechte; Bestand und Prüfung kennen sie schon.
 */
import { sessionIdSchema, type AbsolutePath, type SessionId } from '../../../shared/brands'
import { workContexts as entries } from '../../../shared/contract/work-contexts'
import type { AgentRecipient } from '../../../shared/work-contexts/access'
import type { WorkContextAccess, WorkContext } from '../../../shared/work-contexts/model'
import * as v from 'valibot'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import { recipientOf, type WorkContexts } from '../../work-contexts'
import type { Connection } from '../../ports/connection'
import { publish } from '../../page/publish'
import type { AppRouter } from '../sender'

/** Eine native Session des Ordners mit ihrer Bindung, falls es sie gibt. */
export interface SessionBindings {
  find(
    root: AbsolutePath,
    id: SessionId
  ): { value: { snapshot: { sessionId: string; providerId: string; accountId: string } } } | { reason: string }
}

/** Die bestätigte Bindung einer nativen Session dieses Ordners; sonst keine (auch für Ticket 63). */
export function sessionBinding(sessions: SessionBindings, root: AbsolutePath, session: string) {
  const id = v.safeParse(sessionIdSchema, session)
  const found = id.success ? sessions.find(root, id.output) : undefined
  return found && 'value' in found ? found.value.snapshot : undefined
}

const user = { origin: 'user' } as const
const owner = { kind: 'user' } as const
const unclear = { reason: 'denied', cause: 'unclear-identity' } as const

/** Im Ordner des Fensters, sonst `no-environment`; auch für die Ereignisse (62). */
export function windowEnvironment(registry: Pick<WindowRegistry, 'environmentOf'>) {
  return <T>(sender: Connection, work: (environment: AbsolutePath) => Promise<T>) => {
    const environment = registry.environmentOf(sender)?.path
    return environment ? work(environment) : Promise.resolve({ reason: 'no-environment' as const })
  }
}

export function routeWorkContexts(
  router: AppRouter,
  contexts: WorkContexts,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>,
  sessions: SessionBindings
): Disposable {
  /** Der Zugang des Nutzers; erst beim Aufruf, die Route meldet sich auch ohne Teile an. */
  const own = () => contexts.as(owner)
  const inWindow = windowEnvironment(registry)
  /** Meldet eine geschriebene Revision; Fenster anderer Projekte kennen die ID nicht und übergehen sie. */
  function announce(reply: WorkContextAccess<WorkContext>) {
    if ('value' in reply) {
      const { id, revision } = reply.value
      for (const { page } of registry.environmentPages()) publish(page, entries.changed, { id, revision })
    }
    return reply
  }
  /** Nach einer geänderten Freigabe oder Rolle prüfen offene Ansichten neu. */
  function rightsChanged<T>(id: string, reply: WorkContextAccess<T>) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages()) publish(page, entries.accessChanged, { id, at: Date.now() })
    return reply
  }
  /** Nach einer geänderten Struktur lesen offene Ansichten sie neu (Ticket 54). */
  function structureChanged<T>(id: string, reply: WorkContextAccess<T>) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages())
        publish(page, entries.structureChanged, { id, at: Date.now() })
    return reply
  }
  /** Die bestätigte Identität einer nativen Session dieses Ordners; sonst keine. */
  function identify(root: AbsolutePath, session: string): AgentRecipient | undefined {
    const snapshot = bindingOf(root, session)
    return snapshot && recipientOf(snapshot)
  }
  /** Nach Zustand oder Verknüpfungen lesen offene Listen und Editoren neu (Ticket 57). */
  function lifecycleChanged<T>(id: string, reply: WorkContextAccess<T>) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages())
        publish(page, entries.lifecycleChanged, { id, at: Date.now() })
    return reply
  }
  /** Nach einer Entscheidung über Vorschläge lesen offene Editoren sie neu (Ticket 61). */
  function suggestionsChanged<T>(id: string, reply: WorkContextAccess<T>) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages())
        publish(page, entries.suggestionsChanged, { id, at: Date.now() })
    return reply
  }
  /** Nach einer Zuordnung lesen Editor und Worktree-Ansicht neu (Ticket 75). */
  function assignmentsChanged<T>(reply: WorkContextAccess<T>) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages()) publish(page, entries.assignmentsChanged, { at: Date.now() })
    return reply
  }
  /** Nach einer geänderten Beziehung lesen Reiter „Sessions“ und Chat neu (Ticket 58). */
  function sessionsChanged<T>(reply: WorkContextAccess<T>) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages()) publish(page, entries.sessionsChanged, { at: Date.now() })
    return reply
  }
  /** Das heutige Schreibziel der Session, bevor es wechselt. */
  async function targetOf(environment: AbsolutePath, session: string): Promise<string | undefined> {
    const links = await contexts.sessionLinks(environment)
    return 'value' in links
      ? links.value.links.find((link) => link.session === session && link.role === 'target')?.contextId
      : undefined
  }
  /** Wechselt oder löst die Session ihr Ziel, entfällt dort die Zielfreigabe (D12): Die Rechteansicht lädt neu. */
  function released<T>(prior: string | undefined, next: string | undefined, reply: WorkContextAccess<T>) {
    if ('value' in reply && prior && prior !== next)
      for (const { page } of registry.environmentPages())
        publish(page, entries.accessChanged, { id: prior, at: Date.now() })
    return sessionsChanged(reply)
  }
  const bindingOf = (root: AbsolutePath, session: string) => sessionBinding(sessions, root, session)
  return router.area(entries, {
    list: (_input, sender) => inWindow(sender, (environment) => own().list(environment)),
    create: (input, sender) =>
      inWindow(sender, async (environment) =>
        announce(await own().create(environment, { ...input, provenance: user }))
      ),
    read: ({ id }, sender) => inWindow(sender, (environment) => own().read(environment, id)),
    revision: ({ id, revision }, sender) =>
      inWindow(sender, (environment) => own().revision(environment, id, revision)),
    history: ({ id }, sender) => inWindow(sender, (environment) => own().history(environment, id)),
    update: ({ id, ...change }, sender) =>
      inWindow(sender, async (environment) =>
        announce(await own().update(environment, id, { ...change, provenance: user }))
      ),
    drafts: ({ id }, sender) => inWindow(sender, (environment) => own().drafts(environment, id)),
    saveDraft: ({ id, draft }, sender) => inWindow(sender, (environment) => own().saveDraft(environment, id, draft)),
    discardDraft: ({ id, draftId }, sender) =>
      inWindow(sender, (environment) => own().discardDraft(environment, id, draftId)),
    access: ({ id }, sender) => inWindow(sender, (environment) => contexts.access(environment, id)),
    setSectionRight: ({ id, right }, sender) =>
      inWindow(sender, async (environment) =>
        rightsChanged(id, await contexts.setSectionRight(environment, id, right))
      ),
    grant: ({ id, session, scope, use }, sender) =>
      inWindow(sender, async (environment) => {
        // Ein Dauerrecht erlaubt nur Lesen (D19): nie als Schreibziel.
        if (scope === 'durable' && use !== 'source') return { reason: 'invalid' as const }
        // Agent und Konto bestätigt nur die Bindung einer Session dieses Fensters (Forschung 46), auch
        // für ein Dauerrecht; es gilt danach über Sessions hinweg für genau diesen Agenten und dieses Konto.
        const recipient = identify(environment, session)
        if (!recipient) return unclear
        return rightsChanged(id, await contexts.grant(environment, id, { scope, use, recipient }))
      }),
    revoke: ({ id, grantId }, sender) =>
      inWindow(sender, async (environment) => rightsChanged(id, await contexts.revoke(environment, id, grantId))),
    structure: ({ id }, sender) => inWindow(sender, (environment) => contexts.structure(environment, id)),
    setSection: ({ id, change }, sender) =>
      inWindow(sender, async (environment) => structureChanged(id, await contexts.setSection(environment, id, change))),
    moveSection: ({ id, section, position }, sender) =>
      inWindow(sender, async (environment) =>
        structureChanged(id, await contexts.moveSection(environment, id, section, position))
      ),
    addSection: ({ id, name }, sender) =>
      inWindow(sender, async (environment) => {
        const reply = await contexts.addSection(environment, id, name)
        // Ein eigener Abschnitt bringt eine Rechtezeile mit: Auch die Rechteansicht liest neu.
        return rightsChanged(id, structureChanged(id, reply))
      }),
    archive: (_input, sender) => inWindow(sender, (environment) => contexts.archive(environment)),
    setState: ({ id, action }, sender) =>
      inWindow(sender, async (environment) => lifecycleChanged(id, await contexts.setState(environment, id, action))),
    links: ({ id }, sender) => inWindow(sender, (environment) => contexts.links(environment, id)),
    link: ({ id, link }, sender) =>
      inWindow(sender, async (environment) => lifecycleChanged(id, await contexts.link(environment, id, link))),
    unlink: ({ id, linkId }, sender) =>
      inWindow(sender, async (environment) => lifecycleChanged(id, await contexts.unlink(environment, id, linkId))),
    confirmLink: ({ id, linkId }, sender) =>
      inWindow(sender, async (environment) =>
        lifecycleChanged(id, await contexts.confirmLink(environment, id, linkId))
      ),
    relinkChoices: (_input, sender) => inWindow(sender, (environment) => contexts.relinkChoices(environment)),
    relink: ({ target }, sender) =>
      inWindow(sender, async (environment) => {
        const reply = await contexts.relink(environment, target)
        if ('value' in reply)
          for (const { page } of registry.environmentPages()) publish(page, entries.relinked, { at: Date.now() })
        return reply
      }),
    assignments: (_input, sender) => inWindow(sender, (environment) => contexts.assignments(environment)),
    assign: ({ id, path }, sender) =>
      inWindow(sender, async (environment) => assignmentsChanged(await contexts.assign(environment, id, path))),
    unassign: ({ id, checkoutId }, sender) =>
      inWindow(sender, async (environment) => assignmentsChanged(await contexts.unassign(environment, id, checkoutId))),
    sessions: (_input, sender) => inWindow(sender, (environment) => contexts.sessionLinks(environment)),
    attachSession: ({ contextId, session, attached, origin }, sender) =>
      inWindow(sender, async (environment) => {
        const binding = bindingOf(environment, session)
        if (!binding) return unclear
        const prior = await targetOf(environment, session)
        const reply = await contexts.attachSession(environment, contextId, binding, attached, origin)
        return released(prior, contextId, reply)
      }),
    detachSession: ({ session }, sender) =>
      inWindow(sender, async (environment) => {
        const prior = await targetOf(environment, session)
        return released(prior, undefined, await contexts.detachSession(environment, session))
      }),
    milestones: ({ id }, sender) => inWindow(sender, (environment) => own().milestones(environment, id)),
    mark: ({ id, revision, name }, sender) =>
      inWindow(sender, async (environment) => {
        const reply = await own().mark(environment, id, revision, name)
        if ('value' in reply)
          for (const { page } of registry.environmentPages())
            publish(page, entries.milestonesChanged, { id, at: Date.now() })
        return reply
      }),
    compare: ({ id, from, to }, sender) => inWindow(sender, (environment) => own().compare(environment, id, from, to)),
    restore: ({ id, ...input }, sender) =>
      inWindow(sender, async (environment) =>
        announce(await own().restore(environment, id, { ...input, provenance: user }))
      ),
    contributions: ({ id }, sender) => inWindow(sender, (environment) => contexts.contributions(environment, id)),
    acceptSuggestion: ({ id, suggestionId, ...input }, sender) =>
      inWindow(sender, async (environment) =>
        suggestionsChanged(id, announce(await contexts.accept(environment, id, suggestionId, input)))
      ),
    rejectSuggestion: ({ id, suggestionId }, sender) =>
      inWindow(sender, async (environment) =>
        suggestionsChanged(id, await contexts.reject(environment, id, suggestionId))
      ),
    reopenSuggestion: ({ id, suggestionId }, sender) =>
      inWindow(sender, async (environment) =>
        suggestionsChanged(id, await contexts.reopenSuggestion(environment, id, suggestionId))
      )
  })
}
