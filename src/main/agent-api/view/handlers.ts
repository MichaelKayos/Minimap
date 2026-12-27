/**
 * Die Handler von Anwendungsfall 1 (agenten-zugriff/08): `view.windows` und `view.show` lesen den Stand je Fenster aus
 * dem Hauptprozess (`src/main/view`, Ticket 05). Welches Fenster gemeint ist, sagt `windowFor` (Q11, E6): genannt,
 * sonst das zuletzt fokussierte der Umgebung des Aufrufers; ein Fenster einer anderen Umgebung ist `outside-scope`.
 * Das Ziel trägt den Schalter „Seite mitsenden“ dieses Fensters (Q2), das Tor prüft damit den Zugriff.
 *
 * Der Text ist dieselbe Fassung wie das Zitat im Composer (`viewText`), in der Sprache der App.
 */
import type { ViewSnapshot } from '../../../shared/agent-api/view'
import { viewText, type ViewWords } from '../../../shared/agent-api/view-text'
import type { viewShow, viewWindows } from '../../../shared/agent-api/operations/see-what-the-human-sees'
import { messages } from '../../../shared/i18n/current'
import type { AbsolutePath } from '../../../shared/brands'
import type { WindowCapture } from '../../ports/window-capture'
import type { ViewState, Views } from '../../view'
import { callerScope, type OperationHandler } from '../gate'
import { captureHandler, windowScope } from './capture'

export interface ViewHandlerParts {
  views: Pick<Views, 'snapshotOf' | 'windowsOf' | 'windowFor' | 'pageOf'>
  /** Die Aufnahme des Fensters für den Blick (`view.capture`, agenten-zugriff/09). */
  capture: WindowCapture
  /** Die Wörter des Textes; ohne Angabe die der App, bei jedem Aufruf neu (die Sprache kann wechseln). */
  words?: () => ViewWords
  /** Die Uhr für die Zeit der Aufnahme; nur Tests geben eine andere. */
  now?: () => Date
}

const appWords = (): ViewWords => ({ page: messages().sidebar.pageContext, status: messages().status })

/** Die Ansicht als Antwort von `view.show`: der Stand ohne den Schalter, dazu der Text. */
function snapshotOf(state: ViewState, words: ViewWords): ViewSnapshot {
  const { included: _included, ...view } = state
  return { ...view, text: viewText(state.subject, state.panes ?? [], words) }
}

export function viewHandlers({ views, capture, words = appWords, now = () => new Date() }: ViewHandlerParts) {
  /** Der Stand des gemeinten Fensters, oder warum es keins gibt. */
  function stateFor(environment: AbsolutePath, windowId: string | undefined) {
    const which = views.windowFor(environment, windowId)
    if ('reason' in which) return which
    return views.snapshotOf(which.window.windowId) ?? { reason: 'no-window' as const }
  }

  // „Seite mitsenden“ gilt für eigene Agenten (ADR 0034): Ein Fenster, dessen Seite nicht mitgeht, nennt ihnen
  // `view.windows` nicht. Fremde Clients mit erteiltem Zugriff sehen es weiter, wie bei `view.show`.
  const windows: OperationHandler<typeof viewWindows> = {
    scope: callerScope,
    run: async ({ caller }) => ({
      ok: true,
      value: {
        windows: views
          .windowsOf(caller.environment)
          .filter(({ included }) => caller.kind !== 'minimap-agent' || included)
          .map(({ window, visibility, observedAt }) => ({ window, visibility, observedAt }))
      }
    })
  }

  const show: OperationHandler<typeof viewShow> = {
    scope: windowScope(stateFor),
    async run({ caller, input }) {
      const state = stateFor(caller.environment, input.window)
      if ('reason' in state) return state
      const value = snapshotOf(state, words())
      return { ok: true, value, text: value.text }
    }
  }

  const glance = captureHandler({ views, capture, stateFor, snapshotOf: (state) => snapshotOf(state, words()), now })

  return { 'view.windows': windows, 'view.show': show, 'view.capture': glance } as const
}
