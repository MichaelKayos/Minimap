import { onMounted, onUnmounted, type WatchSource } from 'vue'
import type { StartScreen } from '../../../shared/terminal'
import { terminalNotice } from '../../../shared/terminal-notice'
import { useOverlaysStore } from '../stores/overlays'
import { m } from './use-i18n'
import { useTerminalIntent } from './use-terminal-intent'
import { useTerminalView, type TerminalViewModel } from './use-terminal-view'

interface CommandTerminal {
  view: TerminalViewModel
  /** Was der Nutzer mit der Tastatur wollte, bevor etwas dauerte (`useTerminalIntent`). */
  intent: ReturnType<typeof useTerminalIntent>
}

/**
 * Das Terminal, das genau einen Befehl zeigt, ohne Session (Start-Terminal des Kerns): der Start einer neuen Session
 * (`use-start-terminal.ts`) und das An- und Abmelden (`use-login-terminal.ts`). Es zeichnet, tippt und meldet mit
 * `ready` seine Größe und Verbindung; geöffnet wird der Befehl vom Aufrufer. Verschwindet es, ruft es `closed`.
 * `sources`: Ein Wechsel darin nimmt dem verspäteten Terminal den Fokuswunsch. `covered`: ob etwas darüber liegt; ein
 * Terminal, das selbst in einem Dialog steht, zählt diesen nicht.
 */
export function useCommandTerminal(
  sources: WatchSource<unknown>[],
  ready: (screen: StartScreen & { connection: string }) => void,
  closed: (connection: string) => void,
  setup: Parameters<typeof useTerminalView>[0] = {},
  covered: () => boolean = () => useOverlaysStore().covered
): CommandTerminal {
  const view = useTerminalView(setup)
  const { terminal } = view
  const overlays = useOverlaysStore()
  const intent = useTerminalIntent([...sources, () => overlays.top?.id])
  const cleanups: (() => void)[] = []

  onMounted(async () => {
    const stillWanted = intent(true)
    if (!(await view.open()) || !view.host.value) return
    view.fit()
    view.follow({
      data: ({ data }) => view.show(data),
      // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal, in der Sprache der App.
      exit: ({ exit }) => {
        const notice = terminalNotice(exit, m().failures.terminal)
        if (notice) terminal.write(notice)
      }
    })
    const input = terminal.onData(view.write)
    const resize = terminal.onResize(view.sendSize)
    cleanups.push(
      () => input.dispose(),
      () => resize.dispose()
    )
    if (stillWanted() && !covered()) terminal.focus()
    ready({ size: { cols: terminal.cols, rows: terminal.rows }, connection: view.connection })
  })

  onUnmounted(() => {
    for (const cleanup of cleanups) cleanup()
    closed(view.connection)
  })
  return { view, intent }
}
