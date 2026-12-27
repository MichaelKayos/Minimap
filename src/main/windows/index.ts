/** Einstieg von src/main/windows: nur, was andere Ordner brauchen (architecture/108). */
export { createLayoutStore, missingFiles, missingPaths, type LayoutStore, type LayoutWriter } from './layout-store'
export type { RightSidebarStore } from '../ports/window-profile'
export type { WorkspaceLibraryStore } from '../ports/window-profile'
export { createLeave, type Leave } from './leave'
export { LINKS_PER_WINDOW, UI_ERRORS_PER_WINDOW, openOutside } from './window-guards'
export { createWindows, type AppWindows, type WindowParts } from './windows'
