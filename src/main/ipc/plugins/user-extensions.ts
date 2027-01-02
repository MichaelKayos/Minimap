/**
 * Der Lader der Nutzer-Erweiterungen im Hauptprozess (erweiterungen/10, Q16, Architektur §7): findet je Ort die
 * Ordner mit `extension.json` (Nutzerdaten `userData/extensions/<id>/`, im Ordner `.minimap/extensions/<id>/`), liest
 * die Manifeste und entscheidet mit `resolveExtensions` über Vorrang, reservierte IDs und `minAppVersion`. Code der
 * Erweiterungen läuft hier nicht (Q17).
 *
 * Eine Erweiterung startet erst, wenn ihr vertraut wird, gebunden an den Hash über ihren Inhalt (`./extension-trust.ts`,
 * Q7): aus einem Ordner je Umgebung (erweiterungen/11), aus den Nutzerdaten für das ganze Profil (erweiterungen/97,
 * E227), auch ohne Fenster. Sonst steht sie als „nicht vertraut“, mit „neu“ oder „geändert“, wenn dem Ort schon vertraut
 * wurde. Eine vertraute aus einem Ordner bekommt die Kennung ihrer Umgebung (`scope`) für ihre Adressen.
 *
 * Das Protokoll `minimap-extension:` (`respond`) liefert Dateien nur von Erweiterungen, die bereit sind, aus der
 * letzten Lesung: aus den Nutzerdaten (`<id>`) und aus vertrauten Ordnern (`<id>.<scope>`), und nur Dateien, deren
 * Bytes noch den Hash der Lesung haben. In Bündeln biegt es die Importe von `vue`, `pinia` und
 * `@minimap/extension-api` auf die Module des Hosts um (Q14).
 *
 * Den Haupt-Teil (`main` im Manifest) startet der Erweiterungs-Host-Prozess (erweiterungen/12): `mainParts` gibt ihm
 * den Code der bereiten von beiden Orten, nur Bytes mit dem Hash der Lesung.
 * Im abgesicherten Start (`safeMode`, Q23) läuft von Nutzern nichts: Die Liste zeigt sie als `safe-mode`, das Protokoll
 * liefert ihre Dateien nicht, und es gibt keinen Haupt-Teil.
 *
 * Ein Ordner zählt nur, solange ein Fenster ihn zeigt: `release` beim Schließen vergisst seine Kennung und seine
 * vertrauten Erweiterungen (das Protokoll liefert nichts mehr, der Host beendet ihre Haupt-Teile beim nächsten
 * Abgleich); eine Lesung ohne Fenster (`remember: false`, Werkzeuge) legt nichts an. Nimmt der Nutzer das Vertrauen
 * zurück oder gibt es, während eine Lesung läuft, schreibt sie ihren alten Stand nicht zurück (Generation je Ort).
 *
 * Ausnahme von der Vertrauensfrage (erweiterungen/13, Q36; seit erweiterungen/32 die Fähigkeit `trust-exemption`
 * über `exempt`): Eine Erweiterung, deren Ordner sie deckt (der Entwicklungsordner, genau dieser, nie einer darunter),
 * trägt die Marke `development` und ist ohne Vertrauensfrage bereit, denn nach jedem Bau ändert sich ihr Hash. Sonst bleibt alles gleich: Gelesen wird wie sonst, und das Protokoll liefert nur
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
import { trustState, USER_DATA, type TrustedHashes, type TrustOwner } from '../../../shared/extension-api/trust'
import { CORE_OWNER } from '../../../shared/setting-definitions/key'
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
  /** Wo das Vertrauen je Ordner und für die Nutzerdaten steht (erweiterungen/11, 97). */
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
  /** Nur die Lesesicht am Tor. Keine Auslieferung, Anmeldung oder Meldung an Beobachter. */
  readonly inspect?: boolean
}

export interface UserExtensions {
  /** Liest beide Orte neu, ohne `environment` nur die Nutzerdaten. Code läuft dafür nicht. */
  list(environment?: AbsolutePath, options?: ListOptions): Promise<UserExtension[]>
  /** Das letzte Fenster der Umgebung ist zu: Ihr Ordner liefert nichts mehr und hat keine Haupt-Teile. */
  release(environment: AbsolutePath): void
  /** Die Antwort des Schemas `minimap-extension:`. */
  respond(url: string): Promise<SchemeResponse>
  /** Vertraut dem Ordner einer Umgebung oder den Nutzerdaten mit den bestätigten Hashes der Liste (erweiterungen/11, 97). */
  trust(owner: TrustOwner, confirmed: TrustedHashes): SaveResult
  /**
   * Nimmt das Vertrauen für den Ordner oder die Nutzerdaten zurück; ihre Dateien liefert das Protokoll sofort nicht mehr. Lässt sich das
   * nicht speichern, bleibt alles, wie es war. Code, den ein Fenster schon lud, endet erst mit dessen Neuladen: Die
   * Route ruft dies darum über `PageReload` (`windows/reload-pages.ts`, erweiterungen/96).
   */
  revokeTrust(owner: TrustOwner): SaveResult
  /**
   * Die Haupt-Teile der letzten Lesungen für den Erweiterungs-Host-Prozess (erweiterungen/12): aus den Nutzerdaten
   * und jedem gelesenen Ordner jede vertraute mit `main`, nur mit Bytes vom Hash der Lesung.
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
  /** Was die Nutzerdaten nach der letzten Lesung ausliefern, je `id` in der Folge der Liste, und alle dort. */
  let ready: ReadonlyMap<string, Served> = new Map()
  let userPresent: readonly string[] = []
  /** Lesungen beginnen in der Folge der Nummern; eine ältere, die später fertig wird, gilt nicht mehr. */
  let readings = 0
  let newest = 0
  /** Je Umgebung ihre Kennung in den Adressen, vergeben beim ersten Lesen; nie zweimal dieselbe. */
  const scopes = new Map<AbsolutePath, string>()
  let lastScope = 0
  /** Je Ort, wie oft sich sein Vertrauen änderte: Eine Lesung von vorher schreibt nichts zurück. */
  const generations = new Map<TrustOwner, number>()
  const changed = (owner: TrustOwner) => generations.set(owner, (generations.get(owner) ?? 0) + 1)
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

  /**
   * Die Erweiterungen eines Orts nach dem Vertrauen: bereit nur mit vertrautem Hash (Q7), was sie ausliefern in der
   * Folge der Liste. Die des anderen Orts bleiben, wie sie sind.
   */
  async function judged(at: Place, resolved: readonly UserExtension[]) {
    const trusted = trust.trusted(at.owner)
    const pairs = await Promise.all(
      resolved.map(async (one): Promise<{ one: UserExtension; served?: Served }> => {
        if (one.place !== at.place || one.state.kind !== 'untrusted') return { one }
        const folder = childEntry(at.folder, one.id)
        const content = folder && (await trust.contentOf(at.root, folder))
        if (!content) return { one: { ...one, state: { kind: 'failed', reason: 'load-failed' } } }
        // Im Entwicklungsordner ohne Frage (Q36); gelesen und ausgeliefert wird wie sonst.
        const exempt = covers(one.id, at.environment)
        const state = exempt ? ({ kind: 'ready' } as const) : trustState(one.id, content.hash, trusted)
        const marks = marksOf(state.kind === 'ready' ? at.scope : undefined, exempt)
        const listed = { ...one, state, hash: content.hash, ...marks }
        return state.kind === 'ready'
          ? { one: listed, served: { ...content, manifest: one.manifest, exempt } }
          : { one: listed }
      })
    )
    return {
      listed: pairs.map(({ one }) => one),
      served: new Map(pairs.flatMap(({ one, served }) => (served ? [[one.id, served] as const] : [])))
    }
  }

  const presentAt = (place: ExtensionPlace, listed: readonly UserExtension[]) =>
    listed.filter((one) => one.place === place).map(({ id }) => id)

  /** Die Nutzerdaten nach dem Vertrauen des Profils (erweiterungen/97); mit oder ohne Fenster gleich. */
  async function withUserTrust(resolved: readonly UserExtension[], reading: number): Promise<UserExtension[]> {
    const generation = generations.get(USER_DATA)
    const at: Place = { place: 'user', owner: USER_DATA, root: userFolder, folder: ROOT_ENTRY }
    const { listed, served } = await judged(at, resolved)
    // Inzwischen vertraut, zurückgenommen oder die Ausnahme geändert: noch einmal mit dem neuen Stand.
    if (generations.get(USER_DATA) !== generation) return withUserTrust(resolved, reading)
    if (reading > newest) {
      newest = reading
      ready = served
      userPresent = presentAt('user', listed)
    }
    return listed
  }

  /** Dazu die des Ordners nach seinem Vertrauen. */
  async function withTrust(
    environment: AbsolutePath,
    resolved: readonly UserExtension[],
    remember: boolean
  ): Promise<UserExtension[]> {
    const generation = generations.get(environment)
    const scope = remember ? scopeOf(environment) : scopeKnown(environment)
    const at: Place = { place: 'folder', owner: environment, root: environment, folder: IN_FOLDER, environment, scope }
    const { listed, served } = await judged(at, resolved)
    // Inzwischen vertraut oder zurückgenommen: noch einmal mit dem neuen Stand, solange ein Fenster den Ordner zeigt.
    if (generations.get(environment) !== generation)
      return scopes.has(environment) ? withTrust(environment, resolved, remember) : listed
    if (scope) folders.set(scope, { root: environment, ready: served, present: presentAt('folder', listed) })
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

  /** Eine Datei einer bereiten Erweiterung an ihrem Ort: nur, wenn ihre Bytes noch den Hash der Lesung haben. */
  async function readServed(root: AbsolutePath, at: EntryPath, id: string, served: Served | undefined, entry: string) {
    const digest = served?.digests.get(entry)
    const path = digest && childEntry(at, id, ...entry.split('/'))
    const read = path && (await files.readBytes(root, path, FILE_BYTES))
    return read && !('reason' in read) && (await digestOf(read.data)) === digest ? read : undefined
  }

  /** Aus einem vertrauten Ordner. */
  async function readTrusted(scope: string, id: string, entry: string) {
    const folder = folders.get(scope)
    return folder && readServed(folder.root, IN_FOLDER, id, folder.ready.get(id), entry)
  }

  /** Aus den Nutzerdaten. */
  const readOwn = (id: string, entry: string) => readServed(userFolder, ROOT_ENTRY, id, ready.get(id), entry)

  async function mainOf(key: string, manifest: ExtensionManifest | undefined, read: Promise<Bytes>) {
    const bytes = manifest?.main ? await read : undefined
    return manifest && bytes ? [{ key, id: manifest.id, manifest, code: new TextDecoder().decode(bytes.data) }] : []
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
    async list(environment, { remember = true, inspect = false } = {}) {
      if (safeMode) return withoutCode(await scanBoth(environment))
      if (inspect) {
        const profile = await judged(
          { place: 'user', owner: USER_DATA, root: userFolder, folder: ROOT_ENTRY },
          await scanBoth(environment)
        )
        if (!environment) return profile.listed
        const at: Place = {
          place: 'folder',
          owner: environment,
          root: environment,
          folder: IN_FOLDER,
          environment,
          scope: scopeKnown(environment)
        }
        return (await judged(at, profile.listed)).listed
      }
      const reading = ++readings
      const own = await withUserTrust(await scanBoth(environment), reading)
      return told(environment ? await withTrust(environment, own, remember) : own)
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
    trust(owner, confirmed) {
      changed(owner)
      const present = owner === USER_DATA ? userPresent : folders.get(scopeOf(owner))?.present
      return told(trust.trust(owner, confirmed, present ?? []))
    },
    revokeTrust(owner) {
      const saved = trust.revoke(owner)
      if ('reason' in saved) return saved
      changed(owner)
      if (owner === USER_DATA) ready = new Map()
      else folders.delete(scopeOf(owner))
      return told(saved)
    },
    async mainParts() {
      const own = [...ready].map(([id, { manifest }]) => mainOf(id, manifest, readOwn(id, manifest?.main ?? '')))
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
      // Auch ohne ausgelieferte: Eine Lesung, die gerade läuft, rechnete noch mit der alten Ausnahme.
      changed(USER_DATA)
      ready = asked(ready)
      for (const [scope, folder] of folders) {
        changed(folder.root)
        folders.set(scope, { ...folder, ready: asked(folder.ready) })
      }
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
      reserved: [...reserved, SHARED_HOST, CORE_OWNER],
      reservedFiles,
      appVersion
    })
  }
}

/** Was eine bereite Erweiterung ausliefert: Hash und Datei-Hashes der Lesung, dazu das Manifest für den Haupt-Teil. */
type Served = ExtensionContent & {
  readonly manifest?: ExtensionManifest | undefined
  /** Ohne Vertrauensfrage ausgeliefert (`exempt`, erweiterungen/32). */
  readonly exempt?: boolean
}

/** Ohne die, die nur die Ausnahme von der Vertrauensfrage bereit machte. */
const asked = (served: ReadonlyMap<string, Served>) => new Map([...served].filter(([, { exempt }]) => !exempt))

/** Ein Ort mit dem, wofür sein Vertrauen gilt; `scope` nur für einen Ordner, den ein Fenster zeigt. */
interface Place {
  readonly place: ExtensionPlace
  readonly owner: TrustOwner
  readonly root: AbsolutePath
  readonly folder: EntryPath
  readonly environment?: AbsolutePath
  readonly scope?: string | undefined
}

type Bytes = { readonly data: Uint8Array } | undefined

/** Die Marken einer Erweiterung: die Kennung ihres Ordners, wenn bereit, und `development` im Entwicklungsordner. */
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
