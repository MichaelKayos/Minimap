/** Einstieg von src/main/environment: nur, was andere Ordner brauchen (architecture/108). */
export { PARALLEL_READS, isFolder, listFolders, resolveFolder } from './folders'
export { createEnvironmentOpener, type EnvironmentOpener } from './open-environment'
export { listRecentItems, rememberRecentItem } from './recent-items'
export { createDraftHandoff } from './draft-handoff'
