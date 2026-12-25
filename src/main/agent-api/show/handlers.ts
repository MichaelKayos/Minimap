/**
 * Die Handler von Anwendungsfall 2 „Dem Menschen etwas zeigen“ (agenten-zugriff/10): Das Fenster findet `windowFor` wie
 * bei `view.show`, das Ziel trägt denselben Schalter „Seite mitsenden“. Pfade prüft der Hauptprozess, bevor das Fenster
 * etwas erfährt: Nur eine Datei der Umgebung des Aufrufers zählt; ein absoluter Pfad, `..` und ein Verweis nach außen
 * sind `outside-scope`. Danach geht eine Nachricht an genau dieses Fenster (`Steering`), und seine Antwort wird die
 * der Operation. Kein Weg hier tippt, sendet, hängt an, setzt fort oder beantwortet etwas.
 */
import { holderOf, type AccessHolder, type Caller } from '../../../shared/agent-api/caller'
import { MAX_CALLER_NAME, type SteerAction, type SteerRefusal } from '../../../shared/agent-api/steering'
import type {
  goBack,
  openFile,
  openSession,
  openTicket,
  openView,
  viewHighlight
} from '../../../shared/agent-api/operations/show-the-human-something'
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
import { pathProblem, relativePath } from '../../../shared/workflow/paths'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Steering, ViewState, Views } from '../../view'
import type { OperationHandler } from '../gate'
import { windowScope } from '../view/capture'

export interface ShowHandlerParts {
  views: Pick<Views, 'snapshotOf' | 'windowFor'>
  steering: Pick<Steering, 'steer'>
  files: Pick<EnvironmentFiles, 'resolve' | 'kind'>
  /** Der Name, unter dem der Nutzer den Aufrufer kennt. */
  nameOf(holder: AccessHolder): string
}

type Unreachable = { reason: 'no-window' | 'outside-scope' }

/** Die vorhandene Datei der Umgebung zu einem genannten Pfad, sonst warum nicht. */
async function fileIn(
  files: ShowHandlerParts['files'],
  environment: AbsolutePath,
  named: string
): Promise<{ entry: EntryPath } | { reason: 'outside-scope' | 'not-found' }> {
  const entry = relativePath(named)
  if (entry === undefined) return { reason: pathProblem(named) === 'outside' ? 'outside-scope' : 'not-found' }
  const resolved = await files.resolve(environment, entry)
  if (resolved.kind === 'outside' || (resolved.kind === 'link' && resolved.to === 'outside'))
    return { reason: 'outside-scope' }
  if (resolved.kind !== 'entry' || (await files.kind(environment, entry)) !== 'file') return { reason: 'not-found' }
  return { entry }
}

export function showHandlers({ views, steering, files, nameOf }: ShowHandlerParts) {
  function stateFor(environment: AbsolutePath, windowId: string | undefined): ViewState | Unreachable {
    const which = views.windowFor(environment, windowId)
    if ('reason' in which) return which
    return views.snapshotOf(which.window.windowId) ?? { reason: 'no-window' }
  }
  const scope = windowScope(stateFor)

  /**
   * Gibt die Aktion dem gemeinten Fenster und macht aus seiner Antwort die der Operation. `reasons`: die Gründe, die
   * sie nennt; ein anderer der Oberfläche wäre ein Fehler und wird `operation-failed`.
   */
  async function show<R extends SteerRefusal>(
    caller: Caller,
    windowId: string | undefined,
    action: SteerAction,
    reasons: readonly R[]
  ) {
    const state = stateFor(caller.environment, windowId)
    if ('reason' in state) return state
    const { window, visibility } = state
    const holder = holderOf(caller)
    const name = nameOf(holder).slice(0, MAX_CALLER_NAME)
    const answer = await steering.steer(window.windowId, { action, caller: { holder, name } })
    if (answer === 'no-window') return { reason: answer }
    if (answer === 'shown' || answer === 'suggested')
      return { ok: true as const, value: { outcome: answer, window, visibility }, text: answer }
    const reason = reasons.find((one) => one === answer)
    return { reason: reason ?? ('operation-failed' as const) }
  }

  const view: OperationHandler<typeof openView> = {
    scope,
    async run({ caller, input: { window, ticket, ...named } }) {
      if (ticket === undefined) return show(caller, window, { kind: 'view', ...named }, ['not-found'])
      const file = await fileIn(files, caller.environment, ticket)
      if ('reason' in file) return file
      return show(caller, window, { kind: 'view', ...named, ticket: file.entry }, ['not-found'])
    }
  }
  const openedFile: OperationHandler<typeof openFile> = {
    scope,
    async run({ caller, input: { window, ...named } }) {
      const file = await fileIn(files, caller.environment, named.file)
      if ('reason' in file) return file
      return show(caller, window, { kind: 'file', ...named, file: file.entry }, ['not-found'])
    }
  }
  const session: OperationHandler<typeof openSession> = {
    scope,
    run: ({ caller, input }) => show(caller, input.window, { kind: 'session', session: input.session }, ['not-found'])
  }
  const ticket: OperationHandler<typeof openTicket> = {
    scope,
    async run({ caller, input }) {
      const file = await fileIn(files, caller.environment, input.ticket)
      if ('reason' in file) return file
      return show(caller, input.window, { kind: 'ticket', ticket: file.entry }, ['not-found'])
    }
  }
  const back: OperationHandler<typeof goBack> = {
    scope,
    run: ({ caller, input }) => show(caller, input.window, { kind: 'back' }, ['no-previous-view'])
  }
  const highlight: OperationHandler<typeof viewHighlight> = {
    scope,
    async run({ caller, input: { window, ...place } }) {
      const reasons = ['not-found', 'not-visible'] as const
      if (place.session !== undefined) return show(caller, window, { kind: 'highlight', ...place }, reasons)
      const file = await fileIn(files, caller.environment, place.ticket ?? place.file ?? '')
      if ('reason' in file) return file
      const checked = place.ticket === undefined ? { ...place, file: file.entry } : { ticket: file.entry }
      return show(caller, window, { kind: 'highlight', ...checked }, reasons)
    }
  }

  return {
    'open.view': view,
    'open.file': openedFile,
    'open.session': session,
    'open.ticket': ticket,
    'go.back': back,
    'view.highlight': highlight
  } as const
}
