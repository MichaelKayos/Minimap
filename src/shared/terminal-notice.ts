/**
 * Was ein Terminal zum Schluss zeigt, wenn es nicht wie gewohnt endete. Der
 * Port meldet nur Fakten (`PtyExit`); den Text schreibt der Aufrufer dorthin,
 * wo ihn früher der Windows-Helfer in die Ausgabe schob, wortgleich.
 */
import type { Messages } from './i18n'
import { messages } from './i18n/current'
import type { PtyExit } from './terminal'

type TerminalTexts = Messages['failures']['terminal']

/** Ein gescheiterter Start: kein Wort vom Programm, nicht von der App beendet. */
export function failedToStart(exit: Extract<PtyExit, { kind: 'exited' }>): boolean {
  return exit.beforeOutput && !exit.killed && exit.code !== 0
}

/**
 * Der Hinweis zum Ende, mit den Zeilenumbrüchen fürs Terminal; `undefined`,
 * wenn es nichts zu sagen gibt. `texts`: die Sprache, sonst die des Prozesses.
 */
export function terminalNotice(exit: PtyExit, texts: TerminalTexts = messages().failures.terminal): string | undefined {
  switch (exit.kind) {
    case 'open-failed':
      return `${texts.openFailed(exit.error)}\r\n`
    case 'start-timeout':
      return `${texts.connectTimeout}\r\n`
    case 'host-lost':
      return `\r\n${texts.connectionLost}\r\n`
    case 'exited':
      return failedToStart(exit) ? `${texts.startFailed(exit.code)}\r\n` : undefined
  }
}
