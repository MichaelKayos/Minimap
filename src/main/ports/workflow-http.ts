import type { ExternalRequest } from '../../shared/workflows/external'

/** Ein bereits bestätigter Versand. Kein Redirect, kein erneuter Versuch, keine Antworttexte im Lauf. */
export interface WorkflowHttp {
  send(
    request: ExternalRequest,
    token: string | undefined,
    signal: AbortSignal,
    stillAllowed: () => Promise<boolean>
  ): Promise<{ status: number } | { reason: 'denied' | 'unknown' }>
}
