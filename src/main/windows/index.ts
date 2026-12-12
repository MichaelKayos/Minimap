/** Einstieg von src/main/windows: nur, was andere Ordner brauchen (codebase-quality/77). */
export { createLayoutStore, missingFiles, missingPaths, type LayoutStore, type LayoutWriter } from './layout-store'
export { createWorkspaceLibrary, type WorkspaceLibraryStore } from './workspace-library'
export { createLeave, type Leave } from './leave'
export { LINKS_PER_WINDOW, UI_ERRORS_PER_WINDOW, openOutside } from './window-guards'
export { createWindows, type AppWindows, type WindowParts } from './windows'
