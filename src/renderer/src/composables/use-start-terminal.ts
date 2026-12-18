import { onMounted, onUnmounted } from 'vue'
import type { StartScreen } from '../../../shared/terminal'
import { terminalNotice } from '../../../shared/terminal-notice'
import { api } from '../app/api'
import { useOverlaysStore } from '../stores/overlays'
import { m } from './use-i18n'
import { useTerminalIntent } from './use-terminal-intent'
import { useTerminalView, type TerminalViewModel } from './use-terminal-view'

/**
 * Das Terminal, in dem `claude --bg` beim Start einer neuen Session nach einer
 * Bestätigung fragt (`StartTerminal.vue`). Es zeigt nur diesen einen Aufruf.
 * Verschwindet es, bricht der Start ab: Claude Code hört dann ohne Session auf.
 * Aufbau, Verbindung, Quittung, Eingabe und Größe kommen aus `useTerminalView`.
 */
export function useStartTerminal(requestId: () => number, ready: (screen: StartScreen) => void): TerminalViewModel {
  const view = useTerminalView()
  const { terminal } = view
  const overlays = useOverlaysStore()
  const focusIntent = useTerminalIntent([requestId, () => overlays.top?.id])
  const cleanups: (() => void)[] = []

  onMounted(async () => {
    const stillWanted = focusIntent(true)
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
    if (stillWanted() && !overlays.covered) terminal.focus()
    ready({ size: { cols: terminal.cols, rows: terminal.rows }, connection: view.connection })
  })

  onUnmounted(() => {
    for (const cleanup of cleanups) cleanup()
    api.newSession.closeTerminal({ requestId: requestId() })
  })
  return view
}
