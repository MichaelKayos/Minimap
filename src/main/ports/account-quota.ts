import type { QuotaWindow } from '../../shared/provider-quota'

/** Eine reine Kontoabfrage ohne Prompt. Der Adapter beendet seine Prozesse beim Abbruch. */
export interface AccountQuota {
  readonly id: string
  /** Nur für Anbieter ohne eigene Startziele, etwa die separat installierte Antigravity-CLI. */
  installed?(): Promise<boolean>
  read(signal: AbortSignal): Promise<QuotaWindow[]>
}
