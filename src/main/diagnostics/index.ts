export type { ExtensionTraces } from './extension-traces'
/** Einstieg von src/main/diagnostics: nur, was andere Ordner brauchen (architecture/108). */
export { folderLog, logUncaught, processLog, uiErrorReporter, type FolderLog } from './logger'
export { rateLimit } from './rate-limit'
export { outsideRequests } from './request-context'
export { createStartReport, processStartClock, type StartClock, type StartReporter } from './start-report'
export type { MonitorAccess, TracePorts } from './trace-store'
