/** Pfade im Workflow: relativ zur Umgebung, mit `/`, ohne Ausweg nach oben. */
import type { PathPlatform } from '../path-containment'

/** Zeichen, die Windows in Namen verbietet, und ein Leerzeichen oder Punkt am Ende. */
// oxlint-disable-next-line no-control-regex -- Steuerzeichen sind in Windows-Namen verboten.
const FORBIDDEN = /[:<>|"*?\u0000-\u001f]|[ .]$/

/** Namen, die Windows für Dateien reserviert. */
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i

export function isReservedName(name: string): boolean {
  return RESERVED.test(name)
}

/** Ob Windows einen Namen so anlegt und öffnet, wie er dasteht. */
const isWindowsName = (name: string): boolean => !FORBIDDEN.test(name) && !isReservedName(name)

/**
 * Ob jeder Name in `entry` (getrennt mit `/` oder `\`) auf dem System so
 * gilt, wie er dasteht (technik/113). Unter Windows nicht: `:` (sonst legt
 * das Speichern von `a.md:x` einen alternativen Datenstrom an), reservierte
 * Namen wie `con`, ein Punkt oder Leerzeichen am Ende. `.` und `..` prüft die
 * Pfadprüfung. Anderswo gilt jeder Name.
 */
export function entryNamesAllowed(entry: string, platform: PathPlatform): boolean {
  if (platform !== 'win32') return true
  return entry.split(/[\\/]/).every((part) => part === '' || part === '.' || part === '..' || isWindowsName(part))
}

/**
 * Ein relativer Pfad in der Umgebung in der Form `a/b/c`, sonst `undefined`.
 * `''` ist die Umgebung selbst und gilt nur mit `allowEmpty`. Abgewiesen
 * werden absolute Pfade, `..`, leere Teile und Namen, die Windows nicht kennt.
 */
export function relativePath(value: string, allowEmpty = false): string | undefined {
  const path = value
    .trim()
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/\/+$/, '')
  if (!path) return allowEmpty ? '' : undefined
  if (path.startsWith('/') || /^[a-z]:/i.test(path)) return undefined
  const valid = path.split('/').every((part) => part && part !== '.' && part !== '..' && isWindowsName(part))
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
