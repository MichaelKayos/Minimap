/**
 * Welche Namen von Branches, Basen und Commits Minimap an `git` weitergibt
 * (ADR 0016). `worktree add` reicht Branch und Basis ohne `--` an ein internes
 * `git branch` weiter, `rev-list` liest `-n1..main` als Option, und
 * `--end-of-options` gibt es erst ab Git 2.24. Darum nur Namen, die
 * `git check-ref-format --branch` annähme und die nie mit `-` beginnen; ein
 * Commit-Hash erfüllt das auch.
 */

/** Zeichen, die in keinem Ref stehen, neben Steuerzeichen, Leerzeichen und DEL. */
const FORBIDDEN = new Set('~^:?*[\\')

/** Steuerzeichen und Leerzeichen (bis 0x20) und DEL (0x7f). */
const isControlOrSpace = (char: string): boolean => char <= ' ' || char === '\u007f'

/** Darf `name` als Branch, Basis oder Commit an `git` gehen? */
export function isSafeRefName(name: string): boolean {
  if (name === '' || name === '@' || name.startsWith('-')) return false
  if ([...name].some((char) => FORBIDDEN.has(char) || isControlOrSpace(char))) return false
  if (name.includes('..') || name.includes('@{')) return false
  if (name.endsWith('.')) return false
  return name.split('/').every((part) => part !== '' && !part.startsWith('.') && !part.endsWith('.lock'))
}
