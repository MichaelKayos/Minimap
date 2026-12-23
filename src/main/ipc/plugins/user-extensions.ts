/**
 * Der Lader der Nutzer-Erweiterungen im Hauptprozess (erweiterungen/10, Q16, Architektur §7): findet je Ort die
 * Ordner mit `extension.json` (Nutzerdaten `userData/extensions/<id>/`, im Ordner `.minimap/extensions/<id>/`), liest
 * die Manifeste und entscheidet mit `resolveExtensions` über Vorrang, reservierte IDs und `minAppVersion`. Code der
 * Erweiterungen läuft hier nicht (Q17).
 *
 * Aus einem Ordner startet eine Erweiterung erst, wenn ihm vertraut wird, gebunden an den Hash über ihren Inhalt
 * (erweiterungen/11, Q7, `./extension-trust.ts`): Sonst steht sie als „nicht vertraut“, mit „neu“ oder „geändert“,
 * wenn dem Ordner schon vertraut wurde. Eine vertraute bekommt die Kennung ihrer Umgebung (`scope`) für ihre Adressen.
 *
 * Das Protokoll `minimap-extension:` (`respond`) liefert Dateien nur von Erweiterungen, die bereit sind, aus der
 * letzten Lesung: aus den Nutzerdaten (`<id>`) und aus vertrauten Ordnern (`<id>.<scope>`), dort nur Dateien, deren
 * Bytes noch den Hash der Lesung haben. In Bündeln biegt es die Importe von `vue`, `pinia` und
 * `@minimap/extension-api` auf die Module des Hosts um (Q14).
 *
 * Den Haupt-Teil (`main` im Manifest) startet der Erweiterungs-Host-Prozess (erweiterungen/12): `mainParts` gibt ihm
 * den Code der bereiten aus den Nutzerdaten und den vertrauten aus den Ordnern, dort nur Bytes mit dem Hash der Lesung.
 * Im abgesicherten Start (`safeMode`, Q23) läuft von Nutzern nichts: Die Liste zeigt sie als `safe-mode`, das Protokoll
 * liefert ihre Dateien nicht, und es gibt keinen Haupt-Teil.
 *
 * Ein Ordner zählt nur, solange ein Fenster ihn zeigt: `release` beim Schließen vergisst seine Kennung und seine
 * vertrauten Erweiterungen (das Protokoll liefert nichts mehr, der Host beendet ihre Haupt-Teile beim nächsten
 * Abgleich); eine Lesung ohne Fenster (`remember: false`, Werkzeuge) legt nichts an. Nimmt der Nutzer das Vertrauen
 * zurück oder gibt es, während eine Lesung läuft, schreibt sie ihren alten Stand nicht zurück (Generation je Ordner).
 *
 * Ausnahme von der Vertrauensfrage (erweiterungen/13, Q36; seit erweiterungen/32 die Fähigkeit `trust-exemption`
 * über `exempt`): Eine Erweiterung, deren Ordner sie deckt (der Entwicklungsordner, genau dieser, nie einer darunter),
 * trägt die Marke `development`. Aus einem Ordner der Umgebung ist sie dann ohne Vertrauensfrage bereit, denn nach
 * jedem Bau ändert sich ihr Hash. Sonst bleibt alles gleich: Gelesen wird wie sonst, und das Protokoll liefert nur
 * Bytes mit dem Hash der letzten Lesung. Ohne Anbieter oder außerhalb fragt die Vertrauensfrage wie immer; ändert sich
 * der Anbieter, nimmt `exemptionChanged` jede so ausgelieferte Erweiterung sofort zurück.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import {
  instanceKeyOf,
  resolveExtensions,
  type ExtensionPlace,
  type UserExtension
} from '../../../shared/extension-api/discover'
import { hostedImports, SHARED_HOST, sharedModuleSource, targetOf } from '../../../shared/extension-api/hosting'
import { MANIFEST_BYTES, MANIFEST_FILE, type ExtensionManifest } from '../../../shared/extension-api/manifest'
import { trustState, type TrustedHashes } from '../../../shared/extension-api/trust'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { ExtensionProfile } from '../../ports/extension-profile'
import type { SchemeResponse } from '../../ports/app-shell'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { createStateSource } from '../../page/state-source'
import { createExtensionTrust, digestOf, FILE_BYTES, type ExtensionContent, type SaveResult } from './extension-trust'

/** Der Ort der Erweiterungen im Ordner einer Umgebung. */
const IN_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'extensions')

const TYPES: Readonly<Record<string, string>> = {
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png'
}

const missing: SchemeResponse = { status: 404 }

interface Options {
  files: Pick<EnvironmentFiles, 'list' | 'readText' | 'readBytes'>
  /** `userData/extensions`. */
  userFolder: AbsolutePath
  appVersion: string
  /** Die IDs der Kern-Erweiterungen. */
  reserved: readonly string[]
  /** Die Endungen, die Nutzer nicht als Inhaltsart belegen (erweiterungen/24); ohne keine. */
  reservedFiles?: readonly string[]
  /** Wo das Vertrauen je Ordner steht (erweiterungen/11). */
  data: ExtensionProfile
  /** Abgesicherter Start (Q23, erweiterungen/12): nichts von Nutzern läuft. */
  safeMode?: boolean
  /**
   * Ob der Ordner der Erweiterung `id` ohne Vertrauensfrage gilt (Fähigkeit `trust-exemption`, erweiterungen/32):
   * ohne `environment` in den Nutzerdaten. Ohne die Option nie.
   */
  exempt?: (id: string, environment?: AbsolutePath) => boolean
}

/** Ein Haupt-Teil für den Erweiterungs-Host: die Instanz (`<id>` oder `<id>.<scope>`), ihr Manifest und der Code. */
export interface MainPart {
  readonly key: string
  readonly id: string
  readonly manifest: ExtensionManifest
  readonly code: string
}

/** Wie gelesen wird: `remember: false` merkt sich einen Ordner nicht, den kein Fenster zeigt (Vorgabe `true`). */
interface ListOptions {
  readonly remember?: boolean
}

export interface UserExtensions {
  /** Liest beide Orte neu, ohne `environment` nur die Nutzerdaten. Code läuft dafür nicht. */
  list(environment?: AbsolutePath, options?: ListOptions): Promise<UserExtension[]>
  /** Das letzte Fenster der Umgebung ist zu: Ihr Ordner liefert nichts mehr und hat keine Haupt-Teile. */
  release(environment: AbsolutePath): void
  /** Die Antwort des Schemas `minimap-extension:`. */
  respond(url: string): Promise<SchemeResponse>
  /** Vertraut dem Ordner `environment` mit den bestätigten Hashes der Liste (erweiterungen/11). */
  trust(environment: AbsolutePath, confirmed: TrustedHashes): SaveResult
  /** Nimmt das Vertrauen für den Ordner zurück; seine Dateien liefert das Protokoll sofort nicht mehr. */
  revokeTrust(environment: AbsolutePath): SaveResult
  /**
   * Die Haupt-Teile der letzten Lesungen für den Erweiterungs-Host-Prozess (erweiterungen/12): aus den Nutzerdaten
   * jede bereite mit `main`, aus jedem gelesenen Ordner jede vertraute, nur mit Bytes vom Hash der Lesung.
   */
  mainParts(): Promise<MainPart[]>
  /** Die Instanz von `id` für ein Fenster mit dem Ordner `environment`: Nutzerdaten vor Ordner (Q16). */
  keyOf(id: string, environment?: AbsolutePath): string | undefined
  /** Das Manifest der Instanz, die `keyOf` wählt (erweiterungen/16: eigene Ereignisse eines Renderer-Teils). */
  manifestOf(id: string, environment?: AbsolutePath): ExtensionManifest | undefined
  /** Die Manifeste aller bereiten der letzten Lesungen, aus den Nutzerdaten und den vertrauten Ordnern. */
  readyManifests(): ExtensionManifest[]
  /**
   * Die bereiten Manifeste für ein Fenster mit dem Ordner `environment` (erweiterungen/28): Nutzerdaten, dann der
   * vertraute Ordner, in der Folge der Liste; ohne Ordner nur die Nutzerdaten. Eine `id` beider zählt einmal (Q16).
   */
  shownManifests(environment?: AbsolutePath): ExtensionManifest[]
  /** Meldet das Ende jeder Lesung, jedes Vertrauen, Zurücknehmen und Vergessen eines Ordners (Menü, erweiterungen/28). */
  onChanged(listener: () => void): () => void
  /** Die Umgebung, aus deren Ordner die Instanz `key` (`<id>.<scope>`) stammt; aus den Nutzerdaten keine (erweiterungen/20). */
  environmentOf(key: string): AbsolutePath | undefined
  /**
   * Die Ausnahme von der Vertrauensfrage änderte sich (erweiterungen/32): Was ohne Frage ausgeliefert war, liefert
   * das Protokoll nicht mehr, `mainParts` hat es nicht mehr, und eine laufende Lesung schreibt nichts zurück. Die
   * nächste Lesung fragt neu.
   */
  exemptionChanged(): void
}

const NEVER_EXEMPT = (): boolean => false

export function createUserExtensions(options: Options): UserExtensions {
  const { files, userFolder, appVersion, reserved, reservedFiles = [], data } = options
  const { safeMode = false, exempt: covers = NEVER_EXEMPT } = options
  const trust = createExtensionTrust({ files, data })
  /** Die bereiten Erweiterungen der letzten Lesung aus den Nutzerdaten, je `id`. */
  let ready = new Map<string, UserExtension>()
  /** Je Umgebung ihre Kennung in den Adressen, vergeben beim ersten Lesen; nie zweimal dieselbe. */
  const scopes = new Map<AbsolutePath, string>()
  let lastScope = 0
  /** Je Umgebung, wie oft sich ihr Vertrauen änderte: Eine Lesung von vorher schreibt nichts zurück. */
  const generations = new Map<AbsolutePath, number>()
  const changed = (environment: AbsolutePath) => generations.set(environment, (generations.get(environment) ?? 0) + 1)
  /** Je Kennung die Umgebung, ihre vertrauten Erweiterungen der letzten Lesung und alle Erweiterungen dort. */
  const folders = new Map<
    string,
    { root: AbsolutePath; ready: ReadonlyMap<string, Served>; present: readonly string[] }
  >()
  const changes = createStateSource<[]>()
  /** Gibt `result` zurück, nachdem jeder Hörer von `onChanged` es erfuhr. */
  const told = <T>(result: T): T => {
    changes.emit()
    return result
  }

  const scopeOf = (environment: AbsolutePath): string => {
    const known = scopes.get(environment) ?? `f${++lastScope}`
    scopes.set(environment, known)
    return known
  }

  /** Die Kennung einer schon gelesenen Umgebung, ohne eine neue zu vergeben. */
  const scopeKnown = (environment: AbsolutePath | undefined) => (environment ? scopes.get(environment) : undefined)
  /** Was der vertraute Ordner mit der Kennung `scope` für `id` ausliefert. */
  const servedIn = (scope: string | undefined, id: string) => (scope ? folders.get(scope)?.ready.get(id) : undefined)

  /** Die Erweiterungen des Ordners nach dem Vertrauen: bereit nur mit vertrautem Hash (Q7). */
  async function withTrust(
    environment: AbsolutePath,
    resolved: readonly UserExtension[],
    remember: boolean
  ): Promise<UserExtension[]> {
    const generation = generations.get(environment)
    const trusted = trust.trusted(environment)
    const scope = remember ? scopeOf(environment) : scopeKnown(environment)
    const served = new Map<string, Served>()
    const listed = await Promise.all(
      resolved.map(async (one): Promise<UserExtension> => {
        if (one.place !== 'folder' || one.state.kind !== 'untrusted') return one
        const folder = childEntry(IN_FOLDER, one.id)
        const content = folder && (await trust.contentOf(environment, folder))
        if (!content) return { ...one, state: { kind: 'failed', reason: 'load-failed' } }
        // Im Entwicklungsordner ohne Frage (Q36); gelesen und ausgeliefert wird wie sonst.
        const exempt = covers(one.id, environment)
        const state = exempt ? ({ kind: 'ready' } as const) : trustState(one.id, content.hash, trusted)
        if (state.kind === 'ready') served.set(one.id, { ...content, manifest: one.manifest, exempt })
        return { ...one, state, hash: content.hash, ...marksOf(state.kind === 'ready' ? scope : undefined, exempt) }
      })
    )
    // Inzwischen vertraut oder zurückgenommen: noch einmal mit dem neuen Stand, solange ein Fenster den Ordner zeigt.
    if (generations.get(environment) !== generation)
      return scopes.has(environment) ? withTrust(environment, resolved, remember) : listed
    const present = listed.filter(({ place }) => place === 'folder').map(({ id }) => id)
    if (scope) folders.set(scope, { root: environment, ready: served, present })
    return listed
  }

  async function scan(root: AbsolutePath, folder: EntryPath, place: ExtensionPlace) {
    const listed = await files.list(root, folder)
    if ('reason' in listed) return []
    const folders = listed.filter(({ kind }) => kind === 'folder').toSorted((a, b) => a.name.localeCompare(b.name))
    return Promise.all(
      folders.map(async ({ name }) => {
        const entry = childEntry(folder, name, MANIFEST_FILE)
        const read = entry && (await files.readText(root, entry, { maxBytes: MANIFEST_BYTES }))
        return { place, folder: name, json: read && 'text' in read ? parsedJson(read.text) : undefined }
      })
    )
  }

  /** Eine Datei aus einem vertrauten Ordner: nur, wenn ihre Bytes noch den Hash der Lesung haben. */
  async function readTrusted(scope: string, id: string, entry: string) {
    const folder = folders.get(scope)
    const digest = folder?.ready.get(id)?.digests.get(entry)
    const path = digest && childEntry(IN_FOLDER, id, ...entry.split('/'))
    const read = folder && path && (await files.readBytes(folder.root, path, FILE_BYTES))
    return read && !('reason' in read) && (await digestOf(read.data)) === digest ? read : undefined
  }

  async function mainOf(key: string, manifest: ExtensionManifest | undefined, read: Promise<Bytes>) {
    const bytes = manifest?.main ? await read : undefined
    return manifest && bytes ? [{ key, id: manifest.id, manifest, code: new TextDecoder().decode(bytes.data) }] : []
  }

  async function readOwn(id: string, entry: string) {
    const path = ready.has(id) ? childEntry(ROOT_ENTRY, id, ...entry.split('/')) : undefined
    const read = path && (await files.readBytes(userFolder, path, FILE_BYTES))
    return read && !('reason' in read) ? read : undefined
  }

  async function serve(id: string, entry: string, scope: string | undefined): Promise<SchemeResponse> {
    const read = scope ? await readTrusted(scope, id, entry) : await readOwn(id, entry)
    if (!read) return missing
    const type = TYPES[entry.split('.').at(-1) ?? ''] ?? 'application/octet-stream'
    const body =
      type === 'text/javascript'
        ? new TextEncoder().encode(hostedImports(new TextDecoder().decode(read.data)))
        : read.data
    return { status: 200, headers: headersOf(type), body }
  }

  return {
    async list(environment, { remember = true } = {}) {
      if (safeMode) return withoutCode(await scanBoth(environment))
      const resolved = (await scanBoth(environment)).map((one) =>
        one.place === 'user' && covers(one.id) ? { ...one, development: true as const } : one
      )
      ready = new Map(
        resolved.filter(({ place, state }) => place === 'user' && state.kind === 'ready').map((one) => [one.id, one])
      )
      return told(environment ? await withTrust(environment, resolved, remember) : resolved)
    },
    release(environment) {
      const scope = scopes.get(environment)
      if (scope) folders.delete(scope)
      scopes.delete(environment)
      changed(environment)
      told(undefined)
    },
    async respond(url) {
      const target = targetOf(url)
      if (!target) return missing
      if (target.kind === 'shared')
        return {
          status: 200,
          headers: headersOf('text/javascript'),
          body: new TextEncoder().encode(sharedModuleSource(target.name))
        }
      return serve(target.id, target.entry, target.scope)
    },
    trust(environment, confirmed) {
      changed(environment)
      return told(trust.trust(environment, confirmed, folders.get(scopeOf(environment))?.present ?? []))
    },
    revokeTrust(environment) {
      changed(environment)
      folders.delete(scopeOf(environment))
      return told(trust.revoke(environment))
    },
    async mainParts() {
      const own = [...ready.values()].map(({ id, manifest }) => mainOf(id, manifest, readOwn(id, manifest?.main ?? '')))
      const trusted = [...folders].flatMap(([scope, { ready: served }]) =>
        [...served].map(([id, { manifest }]) =>
          mainOf(instanceKeyOf({ id, scope }), manifest, readTrusted(scope, id, manifest?.main ?? ''))
        )
      )
      return (await Promise.all([...own, ...trusted])).flat()
    },
    keyOf(id, environment) {
      if (ready.has(id)) return id
      const scope = scopeKnown(environment)
      return scope && servedIn(scope, id) ? instanceKeyOf({ id, scope }) : undefined
    },
    environmentOf: (key) => folders.get(key.split('.')[1] ?? '')?.root,
    manifestOf: (id, environment) => ready.get(id)?.manifest ?? servedIn(scopeKnown(environment), id)?.manifest,
    exemptionChanged() {
      for (const [scope, folder] of folders) {
        if (![...folder.ready.values()].some(({ exempt }) => exempt)) continue
        const ready = new Map([...folder.ready].filter(([, { exempt }]) => !exempt))
        folders.set(scope, { ...folder, ready })
        changed(folder.root)
      }
      // Aus den Nutzerdaten: Die Marke `development` stimmt erst nach der nächsten Lesung wieder.
      told(undefined)
    },
    shownManifests(environment) {
      const scope = scopeKnown(environment)
      const folder = scope ? folders.get(scope) : undefined
      const own = [...ready.values()]
      const trusted = (folder?.present ?? []).flatMap((id) => (ready.has(id) ? [] : (folder?.ready.get(id) ?? [])))
      return [...own, ...trusted].flatMap(({ manifest }) => (manifest ? [manifest] : []))
    },
    onChanged(listener) {
      const subscription = changes.on(listener)
      return () => subscription.dispose()
    },
    readyManifests: () =>
      // Je Ordner in der Folge der Liste (`present`), wie das Fenster sie einträgt: `served` füllt sich in der Folge,
      // in der die Lesungen fertig werden (erweiterungen/35, Folge der Anbieter einer Fähigkeit).
      [
        ...ready.values(),
        ...[...folders.values()].flatMap((folder) => folder.present.flatMap((id) => folder.ready.get(id) ?? []))
      ].flatMap(({ manifest }) => (manifest ? [manifest] : []))
  }

  /** Beide Orte, entschieden nach Vorrang, reservierten IDs und `minAppVersion` (Q16). */
  async function scanBoth(environment: AbsolutePath | undefined) {
    const [user, folder] = await Promise.all([
      scan(userFolder, ROOT_ENTRY, 'user'),
      environment ? scan(environment, IN_FOLDER, 'folder') : []
    ])
    return resolveExtensions([...user, ...folder], {
      reserved: [...reserved, SHARED_HOST],
      reservedFiles,
      appVersion
    })
  }
}

/** Was ein vertrauter Ordner ausliefert: Hash und Datei-Hashes der Lesung, dazu das Manifest für den Haupt-Teil. */
type Served = ExtensionContent & {
  readonly manifest?: ExtensionManifest | undefined
  /** Ohne Vertrauensfrage ausgeliefert (`exempt`, erweiterungen/32). */
  readonly exempt?: boolean
}

type Bytes = { readonly data: Uint8Array } | undefined

/** Die Marken einer Erweiterung aus dem Ordner: ihre Kennung, wenn bereit, und `development` im Entwicklungsordner. */
const marksOf = (scope: string | undefined, exempt: boolean) => ({
  ...(scope && { scope }),
  ...(exempt && { development: true as const })
})

/** Im abgesicherten Start: Was nicht schon fehlschlug, steht als `safe-mode`; nichts wird bereit (Q23). */
const withoutCode = (resolved: readonly UserExtension[]): UserExtension[] =>
  resolved.map((one) => (one.state.kind === 'failed' ? one : { ...one, state: { kind: 'safe-mode' } }))

/** Ein Bündel lädt als Modul aus einem fremden Ursprung (`app://minimap`, beim Entwickeln der Dev-Server): mit CORS. */
const headersOf = (type: string) => ({
  'Content-Type': type,
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-cache'
})
