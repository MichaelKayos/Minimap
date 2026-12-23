/**
 * Orte und Vorrang der Nutzer-Erweiterungen (erweiterungen/10, Q16, Architektur §7): Der Lader findet je Ort die
 * Ordner mit `extension.json`, dieses Modul entscheidet, was daraus wird. Ohne Node: Der Hauptprozess liest die
 * Ordner, die Oberfläche zeigt das Ergebnis.
 *
 * - Orte: Nutzerdaten (`userData/extensions/<id>/`, für alle Ordner) und der Ordner (`.minimap/extensions/<id>/`).
 * - Vorrang: Gibt es eine `id` an beiden Orten, gilt die Kopie der Nutzerdaten, auch wenn sie scheitert; die des
 *   Ordners fällt weg (lokal vor geteilt, Q16).
 * - Ein Manifest, das fehlt, kein JSON ist oder nicht passt, und eine `id`, die nicht der Name ihres Ordners ist:
 *   `invalid-manifest`, ebenso eine Endung in `contributes.paneKinds`, die der Kern belegt (erweiterungen/24). Eine
 *   `id` des Kerns: `reserved-id`. Eine `minAppVersion` neuer als die App:
 *   `incompatible-version`. Der Rest der App läuft weiter; ein Zustand, nie ein Wurf.
 * - Aus dem Ordner startet nichts ohne Vertrauen: `untrusted`. Ob dem Ordner vertraut wird, entscheidet danach der
 *   Lader mit dem Inhalts-Hash (`./trust.ts`, erweiterungen/11).
 */
import type { FailureReason } from '../plugins/failure'
import { readManifest, type ExtensionManifest } from './manifest'

/** Warum erneut gefragt wird: neu im Ordner oder seit dem Vertrauen geändert (Q7). */
type TrustChange = 'new' | 'changed'

/** Woher eine Nutzer-Erweiterung kommt: Nutzerdaten oder der Ordner der Umgebung. */
export type ExtensionPlace = 'user' | 'folder'

/** Ein Ordner mit möglicher Erweiterung, wie der Lader ihn fand. */
export interface FoundExtension {
  readonly place: ExtensionPlace
  /** Der Name des Ordners; er muss die `id` des Manifests sein. */
  readonly folder: string
  /** Der Inhalt von `extension.json`, als JSON gelesen; `undefined`, wenn es fehlt oder kein JSON ist. */
  readonly json: unknown
}

export type LoadState =
  | { readonly kind: 'ready' }
  /**
   * Aus einem Ordner, dem (noch) nicht vertraut wird (Q7, erweiterungen/11). `change`, wenn dem Ordner schon vertraut
   * wurde: `new` kam seitdem hinzu, `changed` hat einen anderen Inhalt. Beim ersten Mal ohne.
   */
  | { readonly kind: 'untrusted'; readonly change?: TrustChange | undefined }
  | { readonly kind: 'failed'; readonly reason: FailureReason }
  /** Abgesicherter Start (Q23, erweiterungen/12): Von Nutzern läuft nichts. */
  | { readonly kind: 'safe-mode' }

export interface UserExtension {
  /** Die `id` des Manifests; scheitert es, der Name des Ordners. */
  readonly id: string
  readonly place: ExtensionPlace
  readonly state: LoadState
  /** Das gelesene Manifest, wenn es gültig ist (auch bei `reserved-id` und `incompatible-version`). */
  readonly manifest?: ExtensionManifest
  /** Aus dem Ordner: der Hash über ihren Inhalt, an den das Vertrauen gebunden ist (Q7, erweiterungen/11). */
  readonly hash?: string
  /** Aus dem Ordner und vertraut: die Umgebung in der Adresse ihrer Dateien (`extensionUrl`, erweiterungen/11). */
  readonly scope?: string
  /** Ihr Ordner liegt im Entwicklungsordner, und der Entwicklermodus ist an (erweiterungen/13, Q36). */
  readonly development?: true
}

/**
 * Die Kennung einer Instanz (erweiterungen/11, 12): `<id>` aus den Nutzerdaten, `<id>.<scope>` aus einem vertrauten
 * Ordner, wie die Adresse ihrer Dateien. Fehlschläge des Erweiterungs-Hosts gelten je Instanz.
 */
export const instanceKeyOf = ({ id, scope }: { readonly id: string; readonly scope?: string | undefined }): string =>
  scope ? `${id}.${scope}` : id

/** Die ID der Erweiterung aus der Kennung einer Instanz (`instanceKeyOf` rückwärts). */
export const idOfInstance = (key: string): string => key.split('.')[0] ?? key

interface Rules {
  /** Die IDs der Kern-Erweiterungen. */
  readonly reserved: readonly string[]
  /**
   * Die Endungen, die Nutzer nicht als Inhaltsart belegen (erweiterungen/24): die der Kern-Erweiterungen und die, die
   * die Vorschau selbst darstellt (`BUILT_IN_VIEW_FILES`).
   */
  readonly reservedFiles?: readonly string[]
  /** Die Version der App. */
  readonly appVersion: string
}

/** Ein Teil der Vorab-Kennung: Zahlen als Zahl, sonst als Text; Zahlen stehen vor Text (Semver 2.0, §11). */
function comparePart(a: string, b: string): number {
  const [x, y] = [/^\d+$/.test(a), /^\d+$/.test(b)]
  if (x && y) return Number(a) - Number(b)
  if (x !== y) return x ? -1 : 1
  return a < b ? -1 : a > b ? 1 : 0
}

/** Die Vorab-Kennungen Teil für Teil; bei gleichem Anfang hat die längere Vorrang (Semver 2.0, §11). */
function comparePrerelease(a: string, b: string): number {
  const [pa, pb] = [a.split('.'), b.split('.')]
  const order = pa.map((part, i) => comparePart(part, pb[i] ?? '')).slice(0, pb.length)
  return order.find((one) => one !== 0) ?? pa.length - pb.length
}

function compareVersions(a: string, b: string): number {
  const [coreA = '', preA] = a.split(/-(.*)/s)
  const [coreB = '', preB] = b.split(/-(.*)/s)
  const [na, nb] = [coreA.split('.').map(Number), coreB.split('.').map(Number)]
  const core = [0, 1, 2].map((i) => (na[i] ?? 0) - (nb[i] ?? 0)).find((one) => one !== 0)
  if (core !== undefined) return core
  // Eine Vorabversion steht vor ihrer Version.
  if (preA === undefined || preB === undefined) return Number(preA === undefined) - Number(preB === undefined)
  return comparePrerelease(preA, preB)
}

/** Ob `version` neuer ist als `than` (Semver mit Vorabversion). */
export const newerThan = (version: string, than: string): boolean => compareVersions(version, than) > 0

/** Ob eine Inhaltsart des Manifests eine reservierte Endung nennt. */
const takesReservedFile = ({ contributes }: ExtensionManifest, reserved: readonly string[]): boolean =>
  Object.values(contributes.paneKinds).some(({ files }) => files.some((ending) => reserved.includes(ending)))

function resolveOne(found: FoundExtension, rules: Rules): UserExtension {
  const failed = (reason: FailureReason, manifest?: ExtensionManifest): UserExtension => ({
    id: manifest?.id ?? found.folder,
    place: found.place,
    state: { kind: 'failed', reason },
    ...(manifest && { manifest })
  })
  const read = readManifest(found.json)
  if ('reason' in read || read.manifest.id !== found.folder) return failed('invalid-manifest')
  const { manifest } = read
  if (takesReservedFile(manifest, rules.reservedFiles ?? [])) return failed('invalid-manifest', manifest)
  if (rules.reserved.includes(manifest.id)) return failed('reserved-id', manifest)
  if (newerThan(manifest.minAppVersion, rules.appVersion)) return failed('incompatible-version', manifest)
  return {
    id: manifest.id,
    place: found.place,
    state: found.place === 'user' ? { kind: 'ready' } : { kind: 'untrusted' },
    manifest
  }
}

/** Was aus den gefundenen Ordnern wird: erst die Nutzerdaten, dann der Ordner, je nach `id`. */
export function resolveExtensions(found: readonly FoundExtension[], rules: Rules): UserExtension[] {
  const fromUser = new Set(found.filter(({ place }) => place === 'user').map(({ folder }) => folder))
  const ordered = [
    ...found.filter(({ place }) => place === 'user'),
    ...found.filter(({ place, folder }) => place === 'folder' && !fromUser.has(folder))
  ]
  return ordered.map((one) => resolveOne(one, rules))
}
