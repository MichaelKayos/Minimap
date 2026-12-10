/** Einstieg von src/main/diagnostics: nur, was andere Ordner brauchen (codebase-quality/77). */
export { folderLog, logUncaught, uiErrorReporter, type FolderLog } from './logger'
export { rateLimit } from './rate-limit'
export { createStartReport, processStartClock, type StartClock, type StartReporter } from './start-report'
