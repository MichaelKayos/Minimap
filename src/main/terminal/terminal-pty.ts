/** Was Terminal und Start-Terminal gleich an den PTY-Port geben und von ihm lesen. */
import { startFilter, type OutputFilter } from '../../shared/terminal/terminal-output'
import {
  beginEnding,
  SHOW_ALL_AFTER_MS,
  stepEnding,
  type Ending,
  type EndingEffect,
  type EndingEvent,
  type EndingTimer
} from '../../shared/terminal/terminal-lifecycle'
import type { PtyHandle } from '../ports/pty'
import type { Logger } from '../ports/logger'

interface TerminalOutput extends OutputFilter {
  /** Hält den Zeitgeber an: Danach zeigt er nichts mehr. */
  stop(): void
}

/**
 * Die Ausgabe eines Terminals bis zum Fenster: ohne die Startdateien der Shell
 * (`startMarker`), und kommt die Marke nicht, nach `SHOW_ALL_AFTER_MS` doch alles.
 */
export function terminalOutput(startMarker: string | null, forward: (data: string) => void): TerminalOutput {
  const filter = startFilter(startMarker, forward)
  const timer = setTimeout(() => filter.release(), SHOW_ALL_AFTER_MS)
  return {
    receive: (data) => filter.receive(data),
    release() {
      clearTimeout(timer)
      filter.release()
    },
    stop: () => clearTimeout(timer)
  }
}

/** Die Umgebung für die PTY: Was nicht gesetzt ist, fehlt. */
export function ptyEnvironment(env: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined))
}

/** Zeitgeber nach Namen: Ein neuer ersetzt den alten gleichen Namens, der Ablauf ruft `fire`. */
export function namedTimers<T extends string>(
  fire: (name: T) => void
): { set(name: T, ms: number): void; clear(name: T): void } {
  const running = new Map<T, ReturnType<typeof setTimeout>>()
  const clear = (name: T): void => {
    clearTimeout(running.get(name))
    running.delete(name)
  }
  return {
    set(name, ms) {
      clear(name)
      running.set(
        name,
        setTimeout(() => {
          running.delete(name)
          fire(name)
        }, ms)
      )
    },
    clear
  }
}

/**
 * Bitten, nach `FORCE_AFTER_MS` hart beenden (`stepEnding`), für eine PTY ohne
 * Lebenszyklus drumherum, das Start-Terminal. Das Ergebnis beginnt das Beenden;
 * jeder weitere Aufruf ist ohne Wirkung.
 */
export function endGently(pty: PtyHandle, ask: 'hangup' | 'terminate', log: Pick<Logger, 'info'>): () => void {
  let started = false
  let ending: Ending | undefined
  const timers = namedTimers<EndingTimer>((timer) => step({ type: 'timeout', timer }))
  const perform = (effects: readonly EndingEffect[]): void => {
    for (const effect of effects) {
      if (effect.kind === 'kill') pty.kill(effect.mode)
      else if (effect.kind === 'set-timer') timers.set(effect.timer, effect.ms)
      else if (effect.kind === 'clear-timer') timers.clear(effect.timer)
      else if (effect.kind === 'lost') log.info('Terminal verloren', { ask })
    }
  }
  function step(event: EndingEvent): void {
    if (!ending) return
    const result = stepEnding(ending, event)
    ending = result.ending
    perform(result.effects)
  }
  void pty.started.then(() => {
    started = true
    step({ type: 'started' })
  })
  pty.onExit(() => step({ type: 'exit' }))
  return () => {
    if (ending) return
    const result = beginEnding(ask, started)
    ending = result.ending
    perform(result.effects)
  }
}
