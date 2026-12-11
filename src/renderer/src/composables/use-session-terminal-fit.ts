import { onScopeDispose, watch } from 'vue'
import { useViewStore } from '../stores/view'
import { fitScheduler, type TerminalSizing } from '../terminal/terminal-sizing'

/** Passt das Terminal beim Ziehen gedrosselt an, nach dem Loslassen sofort. */
export function useSessionTerminalFit(
  fit: () => void,
  fullscreen: () => boolean,
  current: () => boolean,
  sizing: TerminalSizing
): () => void {
  const view = useViewStore()
  function fitCurrent(): void {
    if (current()) fit()
  }
  const scheduled = fitScheduler(fitCurrent, sizing)
  let whileMoving: ReturnType<typeof setTimeout> | undefined
  let resized = false

  function clear(): void {
    clearTimeout(whileMoving)
    whileMoving = undefined
  }

  watch(
    () => view.dividerMoving,
    (moving) => {
      if (moving || !resized) return
      resized = false
      clear()
      fitCurrent()
    }
  )

  onScopeDispose(() => {
    clear()
    scheduled.dispose()
  })

  return () => {
    if (!view.dividerMoving) return scheduled.request(fullscreen())
    resized = true
    whileMoving ??= setTimeout(() => {
      whileMoving = undefined
      fitCurrent()
    }, 100)
  }
}
