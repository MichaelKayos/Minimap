export { deliverPrompt } from './deliver-prompt'
/** Einstieg von src/main/terminal: nur, was andere Ordner brauchen (architecture/108). */
export { runInStartTerminal } from './start-terminal'
export { runInLoginTerminal, type LoginTerminalParts } from './login-terminal'
export { createTerminals, type Terminals } from './terminals'
export type { TerminalToShow, TerminalTree } from './terminal-trees'
export type { DirectCommand } from './direct-commands'
export { startProgram, type ProgramRun } from './program-run'
