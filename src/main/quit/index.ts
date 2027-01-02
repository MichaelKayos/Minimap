/** Einstieg von src/main/quit: nur, was andere Ordner brauchen (architecture/108). */
export { createQuit, type Quit } from './create-quit'
export { type StopFromWindowDependencies } from './stop-from-window'
export { runningOf, stopIfFree, type StopDependencies } from './stop'
export { coreHeld, type CoreHeld } from './held'
export { worksInFolder } from './folder-work'
export { runningShells } from './running-shells'
export { busyWith, type Busy } from './calm'
