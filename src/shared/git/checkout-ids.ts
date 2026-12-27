/**
 * Die Kennungen einer Arbeitskopie, wie die Ereignisse `git.*` und `worktrees.*` und `api.git.state` sie nennen
 * (architecture/131, 132): Branch, Commit und Arbeitskopie, je als Marke, nie als Pfad. Hier, nicht bei der
 * Erweiterung Git: Eine Erweiterung importiert keine andere, und die API v1 (`src/shared/extension-api/`) liest sie
 * ebenso. So passen Ereignisse und Lesefunktion zusammen.
 */
import * as v from 'valibot'
import { CHECKOUT_STATES, UPSTREAM_STATES } from './checkout-facts'
import { isSafeRefName } from './ref-name'

/**
 * Ein Branch, wie `git check-ref-format --branch` ihn annähme (`isSafeRefName`, auch Steuerzeichen; der Ausdruck ohne
 * Flags steht so im JSON Schema des Manifests), höchstens 255 Zeichen; `''`: losgelöster HEAD.
 */
export const branchName = v.pipe(
  v.string(),
  v.maxLength(255),
  v.regex(/^[^\s~^:?*[\\]*$/),
  v.check((name) => name === '' || isSafeRefName(name)),
  v.brand('BranchName')
)

/** Ein voller Commit-Hash: 40 (SHA-1) oder 64 (SHA-256) Hex-Zeichen. */
export const commitHash = v.pipe(v.string(), v.regex(/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/), v.brand('CommitHash'))

/**
 * Die Arbeitskopie: `''` der Hauptordner, sonst der Name des Worktrees unter `.git/worktrees/`, kein Pfad; `.` und
 * `..` nennt Git nie so.
 */
export const checkoutId = v.pipe(
  v.string(),
  v.maxLength(255),
  v.regex(/^[^/\\]*$/),
  v.check((id) => id !== '.' && id !== '..' && [...id].every((char) => char >= ' ' && char !== '\u007f')),
  v.brand('CheckoutId')
)

/**
 * Der Stand einer Arbeitskopie, wie `api.git.state` ihn liefert (architecture/132): dieselben Kennungen und Wörter
 * wie `git.*`; `head` ist `null` ohne Commit.
 */
export const checkoutState = v.object({
  checkout: checkoutId,
  branch: branchName,
  head: v.nullable(commitHash),
  status: v.picklist(CHECKOUT_STATES),
  upstream: v.picklist(UPSTREAM_STATES)
})
