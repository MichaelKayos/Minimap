import type { Disposable } from './disposable'

/** Befunde aus dem lokalen App-Profil, auch nach einem Absturz.
 * Nur ein bestätigtes Ende der Schreibarbeit darf den Eintrag vor dem Prozessende entfernen. */
export interface CheckoutOwners {
  occupied(path: string): Promise<boolean>
  mark(
    path: string,
    provider: 'codex' | 'claude',
    account: string,
    thread: string,
    pid: number | undefined,
    exited: Promise<void>
  ): Promise<Disposable | undefined>
}
