/**
 * Port „Konto eines Starts ohne Nutzer“ (mehrere-konten/08, Q3): das Standardkonto des Ordners und was gerade gegen es
 * spricht. Umgesetzt in `providers/unattended-account.ts`.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { AccountStop, ProjectStop } from '../../shared/cli-calls/types'
import type { InstanceId } from '../../shared/sessions/provider-target'

/** Warum in einem Konto gerade nichts beginnt; `open`: Der Anbieter nannte keinen Zeitpunkt für das Ende des Limits. */
export type AccountHold = { reason: AccountStop } | { reason: 'rate-limited'; open: boolean }

export interface UnattendedAccount {
  /** Das Standardkonto des Ordners, auch ein entferntes; `undefined`: nicht lesbar, dann startet nichts. */
  of(root: AbsolutePath): InstanceId | undefined
  /** Warum das Konto im Projekt `root` oder im Arbeitsordner `cwd` nicht gilt (mehrere-konten/18), sonst nichts. */
  stopIn(root: string, account: string, cwd?: string): ProjectStop | undefined
  /** Was in der Umgebung `root` gegen einen Start in genau diesem Konto spricht, ohne die CLI zu fragen; die Anmeldung prüft der Start selbst. */
  hold(account: InstanceId | undefined, root: string, cwd?: string): Promise<AccountHold | undefined>
}
