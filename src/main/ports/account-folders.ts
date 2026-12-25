/**
 * Port „Ordner eines Kontos“ (mehrere-konten/02, ADR 0037): Was Minimap mit dem Konfigurationsordner eines Kontos tun
 * darf. Er hat bewusst keinen Weg, etwas in den Ordner zu schreiben oder darin zu lesen; umgesetzt in
 * `adapters/node-files/account-folders.ts`, bewacht von `tests/lint/konfigurationsordner.test.ts`.
 */
import type { Refused } from '../../shared/file-problem'

export interface AccountFolders {
  /** Der Heimatordner des Nutzers, für `~`. */
  home(): string
  /** Der Pfad nach dem Auflösen aller Verweise, auch wenn es den Ordner noch nicht gibt; `undefined`: nicht aufzulösen. */
  real(path: string): Promise<string | undefined>
  /** Was an dem Pfad liegt; `failed`: Es ließ sich nicht feststellen, etwa ohne Rechte. */
  kind(path: string): Promise<'folder' | 'missing' | 'other' | 'failed'>
  /** Legt genau diesen einen, leeren Ordner an, nie seine Eltern; nur nach der Bestätigung des Nutzers. */
  create(path: string): Promise<{ created: true } | Refused<'failed'>>
}
