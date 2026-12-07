/** Pfade im Workflow: relativ zur Umgebung, mit `/`, ohne Ausweg nach oben. */

/** Zeichen, die Windows in Namen verbietet, und ein Leerzeichen oder Punkt am Ende. */
// oxlint-disable-next-line no-control-regex -- Steuerzeichen sind in Windows-Namen verboten.
const FORBIDDEN = /[:<>|"*?\u0000-\u001f]|[ .]$/

/** Namen, die Windows für Dateien reserviert. */
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i

export function isReservedName(name: string): boolean {
  return RESERVED.test(name)
}

/**
 * Ein relativer Pfad in der Umgebung in der Form `a/b/c`, sonst `undefined`.
 * `''` ist die Umgebung selbst und gilt nur mit `allowEmpty`. Abgewiesen
 * werden absolute Pfade, `..`, leere Teile und Namen, die Windows nicht kennt.
 */
export function relativePath(value: string, allowEmpty = false): string | undefined {
  const path = value.trim().replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/\/+$/, '')
  if (!path) return allowEmpty ? '' : undefined
  if (path.startsWith('/') || /^[a-z]:/i.test(path)) return undefined
  const valid = path.split('/').every(
    (part) => part && part !== '.' && part !== '..' && !FORBIDDEN.test(part) && !isReservedName(part)
  )
  return valid ? path : undefined
}

/**
 * Warum `relativePath` einen Pfad abweist: `outside` für absolute Pfade und
 * `..`, `unsupported` für Namen, die Windows nicht kennt. Sonst `undefined`.
 */
export function pathProblem(value: string): 'outside' | 'unsupported' | undefined {
  if (relativePath(value) !== undefined) return undefined
  const path = value.trim().replace(/\\/g, '/')
  if (!path || path.startsWith('/') || /^[a-z]:/i.test(path) || path.split('/').includes('..')) return 'outside'
  return 'unsupported'
}

/** Ein Ordnername für ein Feature: klein, Ziffern und Bindestriche. */
export const FEATURE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const joinPath = (...parts: string[]): string => parts.filter(Boolean).join('/')
