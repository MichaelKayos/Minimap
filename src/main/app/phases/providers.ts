/**
 * Phase 2 des Zusammenbaus: der Behälter der Erweiterungen, die Anbieter mit ihren Konten, die Ereignisse, die
 * Terminals und das Board. Was hier entsteht, gibt es je App einmal, für alle Fenster (sessions/48).
 */
import { createStartReport, processStartClock } from '../../diagnostics'
import { createConnectionScopes } from '../../page/connection-scope'
import { createEvents } from '../../page/event-sink'
import { createQuit } from '../../quit'
import { createSessionRegister, createSessionService } from '../../sessions'
import { createTerminals } from '../../terminal'
import { createLeave } from '../../windows'
import { composeAccounts } from '../account-parts'
import { composeContributions } from '../contribution-parts'
import { environmentEventSources } from '../event-sources'
import { createGuests } from '../guest-parts'
import { namedTranscripts } from '../named-transcripts'
import { composeProviders } from '../provider-registry'
import { sessionServerWiring } from '../session-servers'
import { schemeParts } from '../scheme-parts'
import { studioRuntimes } from '../studio-parts'
import { createReviewBoard } from '../wire-reviews'
import { localTemplatesFolder } from '../../workflow'
import type { Base, Start } from './base'

export function composeProviderPhase({ parts, late }: Start, base: Base) {
  const { files, watcher } = parts
  const { appFiles, log, own, lifecycle, broadcast, profile, settings, loggedParts, endpointParts, pty } = base
  const { programs, callOverrides, plainCalls } = base
  const { reviews: reviewProfile, boardConfig, boardSessions } = profile
  // Die Beiträge der Erweiterungen zu Beenden, Hintergrund, Sessions, offenen Ordnern und Tray: Der Zusammenbau
  // fragt nur diesen Behälter (erweiterungen/05). Die Haupt-Teile melden sich mit ihren Routen an.
  // Dazu der Tray der App (ADR 0025), dem Erweiterungen Abschnitte zuliefern.
  const { contributions, capabilities, tray, windowOpened, environmentClosed } = composeContributions(
    log,
    parts.appTray,
    {
      windows: () => late.get('windows'),
      quitting: () => late.get('quitting'),
      autopilot: () => late.get('autopilot'),
      folders: () => late.get('hosted')
    },
    broadcast
  )
  // Jede eigene Session bekommt den Server `minimap`: je Turn oder Thread, `claude --bg` als Datei je Session (27).
  const { sessionServerFiles, endpoint } = sessionServerWiring(
    { parts, appFiles, endpoint: endpointParts, profile, log, sessions: () => late.get('sessions') },
    () => settings.get('mcpServerMinimap')
  )
  const sessionRegister = createSessionService(
    own(createSessionRegister(profile.sessionRegister, log)),
    undefined,
    (...args) => late.get('agentApi').gate.forStarter(...args)
  )
  const { session: ofProvider, ...provided } = composeProviders(
    parts,
    loggedParts,
    profile.providers,
    profile.bindings,
    appFiles,
    own,
    () => settings,
    () => late.get('claudeStatus').status(),
    {
      sessionRegister,
      environment: endpointParts.mcpEndpoint.environment,
      endpoint,
      claudeCalls: plainCalls,
      programs,
      overrides: callOverrides,
      log
    },
    (id, root, owner) => late.get('runtimes').turn(id, root, owner)
  )
  const { preferences, providers, agentProvider, nativeProvider, previousWriter, ownership, policy } = provided
  // Jeder Start und jedes Fortsetzen von Claude geht über dieses `cli` und fragt dort nach dem Konto im Projekt;
  // nur hier ergänzt, damit die späteren Phasen und die Routen kein `cli` ohne die Frage bekommen.
  const session = {
    ...ofProvider,
    data: namedTranscripts(ofProvider.data, base.mainThread),
    cli: { ...ofProvider.cli, accountStop: policy.accountStop }
  }
  // Die Bereiche der Verbindungen: Tabelle und Protokoll leben in diesem Objekt (architecture/84, 112);
  // jeder Bereich ist ein Kind der Liste und endet spätestens mit ihr (architecture/99).
  const scopes = createConnectionScopes(log.error, lifecycle)
  const { scopeOf } = scopes
  // Die Ereignisse des Katalogs (erweiterungen/14, ADR 0027): ein Sink je Start, erster Ausgang die Abos der Verbindungen.
  // Das Journal (erweiterungen/15) ist ein weiterer Ausgang des Sinks; es schreibt unter `userData/events`.
  const eventJournal = own(parts.eventJournal(appFiles.file('events'), log.error))
  const { events, ownEvents, liveEvents, localEvents } = createEvents(scopeOf, log.error, eventJournal)
  base.connectSettings({ publish: events.publish, on: localEvents.on })
  const runtimes = studioRuntimes(parts, localEvents, providers, own)
  // Die Gäste gehören dem Kern (erweiterungen/30): Die Chat-Vorschau läuft ohne Studio, das Studio meldet sich an.
  const guests = own(createGuests({ parts, watcher, log, tabStore: profile.windows.tabs, scopeOf }))
  // Die Terminals und der Zugang zu den Sessions: ein Zustand für alle Fenster (sessions/48).
  const terminals = createTerminals({
    prepareSession: sessionRegister.commands.prepareTerminal,
    userWritten: sessionRegister.commands.userWritten,
    trackSession: sessionRegister.reports.terminal,
    sessionStarted: sessionRegister.reports.background,
    discovered: sessionRegister.reports.discovered,
    runtime: runtimes.terminal,
    runtimeEnvironment: (owner) => late.get('windows').registry.environmentOf(owner)?.path,
    ownership,
    attachSession: ({ prepared }) => session.attach(prepared!),
    pty,
    log,
    scopeOf,
    worktreeRootsOf: (environmentPath) => late.get('git').worktrees.rootsOf(environmentPath),
    events
  })
  // Die Konten (mehrere-konten/02); was gerade läuft, fragt erst „Entfernen“.
  const { accounts, claudeCalls, unattendedAccount } = composeAccounts(
    { ...parts, ...loggedParts, claudeCalls: plainCalls, log, providers, preferences, policy },
    profile,
    () => ({
      registry: late.get('windows').registry,
      sessions: late.get('sessions'),
      nativeSessions: late.get('nativeSessions'),
      terminals,
      localId: agentProvider.sessions.localId,
      turnsOf: runtimes.turnsOf
    })
  )
  const startReport = createStartReport(log, parts.startClock ?? processStartClock)
  // Was die Rückfragen und das Board sich merken, gehört zu dieser einen Instanz (architecture/94).
  const leave = createLeave((root, { path, revision }) => {
    profile.editor.writeDraft(root, { path, expected: revision, draft: null })
  })
  const quit = createQuit(leave)
  const reviewBoard = createReviewBoard(
    parts,
    {
      ...{ reviewProfile, boardConfig, boardSessions, log, during: base.mainThread.during },
      localTemplates: localTemplatesFolder({ appFiles })
    },
    () => late.get('git')
  )
  // Es liest alle Tickets aller Worktrees (remote-control/313).
  const board = base.mainThread.named(reviewBoard, { read: 'board.read', inFiles: 'board.read' })
  // Dateien, Tickets und Sessions je offener Umgebung melden ihre Ereignisse aus dem Kern (erweiterungen/20).
  const sources = own(environmentEventSources({ watcher, files, boardConfig, events, board, log }))
  // Die Tickets der HTML-Vorschau: Die Vorschau stellt sie aus, das Schema löst sie ein, der Wächter prüft sie.
  // Der Lader der Nutzer-Erweiterungen (erweiterungen/10): Die Route liest die Orte, das Schema liefert ihre Bündel.
  const { previewTickets, userExtensions } = schemeParts(files, appFiles, profile.extensions, parts, {
    capabilities,
    log
  })
  // Nach allem, was beim Beenden noch eine Einstellung schreiben kann: Die Liste endet rückwärts.
  own({ name: 'settings', shutdown: settings.shutdown })
  late.bind({ events, runtimes })
  return {
    ...{ contributions, capabilities, tray, windowOpened, environmentClosed, reviewProfile, boardConfig },
    ...{
      sessionRegister,
      preferences,
      providers,
      agentProvider,
      nativeProvider,
      previousWriter,
      ownership,
      session,
      policy
    },
    ...{ scopes, scopeOf, eventJournal, events, ownEvents, liveEvents, localEvents, runtimes, guests, terminals },
    ...{ accounts, claudeCalls, unattendedAccount, startReport, leave, quit, board, sources },
    ...{ previewTickets, userExtensions, sessionServerFiles }
  }
}

export type ProviderPhase = ReturnType<typeof composeProviderPhase>
