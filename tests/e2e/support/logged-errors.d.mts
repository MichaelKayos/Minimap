import type { ConsoleMessage, ElectronApplication, Page } from '@playwright/test'
import type { TextPattern } from '../../../scripts/lib/e2e-log-errors.mjs'

export declare const errorsOnlyWarn: boolean
export declare function recordMainLine(message: ConsoleMessage): string
export declare function recordRendererLine(page: Page, message: ConsoleMessage): void
export declare function recordPageError(page: Page, error: Error): void
export declare function expectMainError(pattern: { operation?: TextPattern; message?: TextPattern }): void
export declare function expectRendererError(pattern: { message: TextPattern }): void
export declare function allowMainError(pattern: {
  operation?: TextPattern
  message?: TextPattern
  reason: string
}): void
export declare function noteClaudeBetweenCases(now: { claudeMissing: boolean }): void
export declare function noteAppLaunch(): void
export declare function awaitFirstPoll(
  session: { app: ElectronApplication | undefined; current: Page | undefined },
  claudeMissing: boolean,
  until: (condition: () => unknown) => Promise<unknown>
): Promise<void>
export declare function beginCaseErrors(start: { claudeMissing: boolean }): void
export declare function drainLogs(app: ElectronApplication | undefined): Promise<void>
export declare function finishCaseErrors(end?: { skipped?: boolean; claudeMissing?: boolean }): string[]
