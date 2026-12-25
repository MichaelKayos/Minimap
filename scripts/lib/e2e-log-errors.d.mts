export type ErrorSource = 'main' | 'renderer'
export type LoggedError = {
  source: ErrorSource
  operation?: string
  message: string
  url?: string
  beforeCase?: boolean
}
export type TextPattern = string | RegExp
export type ErrorExpectation = {
  source: ErrorSource
  operation?: TextPattern
  message?: TextPattern
  optional?: boolean
  reason?: string
  beforeCase?: boolean
}
export type ErrorVerdict = { unexpected: LoggedError[]; missing: ErrorExpectation[] }
export declare function parseMainLine(type: string, text: string): { level: string; error?: LoggedError }
export declare function fromApp(url: string | undefined, pageUrl: string): boolean
export declare function rendererError(text: string, url?: string): LoggedError
export declare function judgeErrors(errors: LoggedError[], expectations: ErrorExpectation[]): ErrorVerdict
export declare function verdictMessage(verdict: ErrorVerdict): string[]
export declare function caseErrorOutcome(state: {
  hasErrors: boolean
  failedBefore: boolean
  skipped: boolean
  onlyWarn: boolean
}): 'none' | 'warn' | 'fail'
export declare function carriedPastSkippedCase(errors: LoggedError[]): { carried: LoggedError[]; own: LoggedError[] }
