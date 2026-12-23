/**
 * Die eigenen Vorlagen einer Umgebung (agent-driven-interactions/23; Q41, Q43, Q48; auswahlseiten.md „Ein Team teilt
 * bewusst exportierte Vorlagen über das Repository. Fremde Vorlagen bekommen keine Sonderrechte“):
 *
 * - persönlich: in den App-Daten (`interaction-templates.json`, `personal`), für jede Umgebung;
 * - Projekt: in den App-Daten je Umgebung (`projects[<Umgebung>]`), nur auf diesem Rechner;
 * - Team: je Vorlage eine Datei `.minimap/templates/<name>.json` im Repository. Sie entsteht nur über `save` nach der
 *   Bereinigungsvorschau; was dort sonst liegt, ist ein Import.
 *
 * Jedes Lesen prüft jede Vorlage (`checkTemplate`): Auflisten, Holen und Verwenden lesen neu; eine Datei, die die
 * Prüfung nicht besteht, steht nur unter `rejected` mit ihrem Grund und ist für Agenten unsichtbar. Gelesen wird
 * ohne Agentenverbindung; die MCP-Werkzeuge des Katalogs fragen dieselbe Bibliothek.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { InteractionTemplate, UserTemplateScope } from '../../shared/interactions/templates'
import { checkTemplate, latestOf, MAX_USER_TEMPLATES } from '../../shared/interactions/templates/library'
import { isRecord } from '../../shared/util/as-object'
import type { ProfileDocument } from '../ports/interaction-profile'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Der Ordner der Teamvorlagen im Repository. */
const TEAM_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'templates')

/** Die Umgebung des Aufrufers als Wurzel der Dateien; ihr Pfad kommt aus dem Grant oder der Fensterumgebung. */
const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))
const rootOf = (environment: string): AbsolutePath | undefined => {
  const read = v.safeParse(rootSchema, environment)
  return read.success ? read.output : undefined
}

/** Höchstens so groß ist eine Datei einer Teamvorlage. */
const MAX_TEAM_BYTES = 256_000

/** Eine Teamdatei, die die Prüfung nicht bestand: ihr Name und der Grund, nie ihr Inhalt. */
interface RejectedTemplate {
  file: string
  reason: Refusal['reason']
  path?: string
}

/** Eine gelesene Teamvorlage mit ihrer Datei und deren Stand; nur so wird sie wieder entfernt (B24). */
interface TeamFile {
  file: EntryPath
  version: string
  template: InteractionTemplate
}

interface LibraryListing {
  templates: InteractionTemplate[]
  rejected: RejectedTemplate[]
}

interface LibraryParts {
  stored: ProfileDocument
  files: Pick<EnvironmentFiles, 'list' | 'readText' | 'makeFolder' | 'createExclusive' | 'remove'>
  /** Ob zwei Schreibweisen dieselbe Umgebung meinen. */
  sameEnvironment(stored: string, asked: string): boolean
}

type Stored = { personal: unknown[]; projects: Record<string, unknown[]> }

const asList = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : [])

function readStored(raw: unknown): Stored {
  if (!isRecord(raw)) return { personal: [], projects: {} }
  const projects = isRecord(raw['projects']) ? raw['projects'] : {}
  return {
    personal: asList(raw['personal']),
    projects: Object.fromEntries(Object.entries(projects).map(([key, list]) => [key, asList(list)]))
  }
}

/** Nur geprüfte Vorlagen; was nicht besteht, fällt weg (App-Daten sind eigene, aber nicht unverändert sicher). */
const checkedOf = (raw: readonly unknown[], origin: UserTemplateScope): InteractionTemplate[] =>
  raw.flatMap((entry) => {
    const checked = checkTemplate(entry, origin)
    return 'template' in checked ? [checked.template] : []
  })

/** Die Datei einer Teamvorlage; der Name kommt aus der geprüften ID (`slugOf`), also ohne `/` und `..`. */
const teamEntry = (template: InteractionTemplate): EntryPath | undefined =>
  childEntry(TEAM_FOLDER, `${template.id.slice('team.'.length)}-v${template.version}.json`)

export function createTemplateLibrary(parts: LibraryParts) {
  function stored(): Stored {
    try {
      return readStored(parts.stored.read())
    } catch {
      return readStored(undefined)
    }
  }

  const projectKey = (all: Stored, environment: string): string =>
    Object.keys(all.projects).find((key) => parts.sameEnvironment(key, environment)) ?? environment

  async function team(environment: string): Promise<LibraryListing> {
    const { files, rejected } = await teamFiles(environment)
    return { templates: files.map(({ template }) => template), rejected }
  }

  /** Die Teamdateien mit Namen und gelesenem Stand; der Name kommt aus dem Ordner, nie aus der ID. */
  async function teamFiles(environment: string): Promise<{ files: TeamFile[]; rejected: RejectedTemplate[] }> {
    const root = rootOf(environment)
    if (!root) return { files: [], rejected: [] }
    const entries = await parts.files.list(root, TEAM_FOLDER)
    if (!Array.isArray(entries)) return { files: [], rejected: [] }
    const files = entries
      .filter((entry) => entry.kind === 'file' && entry.name.endsWith('.json'))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    const read = await Promise.all(
      files.slice(0, MAX_USER_TEMPLATES).map(async ({ name }): Promise<TeamFile | RejectedTemplate> => {
        const entry = childEntry(TEAM_FOLDER, name)
        const text = entry && (await parts.files.readText(root, entry, { maxBytes: MAX_TEAM_BYTES }))
        if (!entry || !text || 'reason' in text) return { file: name, reason: 'unavailable' as const }
        let raw: unknown
        try {
          raw = JSON.parse(text.text)
        } catch {
          return { file: name, reason: 'invalid_input' as const }
        }
        const checked = checkTemplate(raw, 'team')
        if ('template' in checked) return { file: entry, version: text.version, template: checked.template }
        return { file: name, reason: checked.reason, ...(checked.path !== undefined && { path: checked.path }) }
      })
    )
    return {
      files: read.filter((entry): entry is TeamFile => 'template' in entry),
      rejected: read.filter((entry): entry is RejectedTemplate => 'reason' in entry)
    }
  }

  /** Alle eigenen Vorlagen der Umgebung, geprüft, jede ID in ihrer neuesten Fassung; dazu abgewiesene Teamdateien. */
  async function list(environment: string): Promise<LibraryListing> {
    const all = stored()
    const own = [
      ...checkedOf(all.personal, 'personal'),
      ...checkedOf(all.projects[projectKey(all, environment)] ?? [], 'project')
    ]
    const shared = await team(environment)
    return { templates: [...latestOf(own), ...latestOf(shared.templates)], rejected: shared.rejected }
  }

  /** Alle Fassungen der eigenen Vorlagen, geprüft; für get_template und create_from_template mit genauer Fassung. */
  async function versionsOf(environment: string): Promise<InteractionTemplate[]> {
    const all = stored()
    return [
      ...checkedOf(all.personal, 'personal'),
      ...checkedOf(all.projects[projectKey(all, environment)] ?? [], 'project'),
      ...(await team(environment)).templates
    ]
  }

  /**
   * Die nächste Fassung für eine ID: eins über der höchsten vorhandenen. Trägt eine vorhandene Fassung einen anderen
   * Namen, der nur dieselbe ID ergibt (`slugOf`), ist das `conflict`, nie still eine neue Fassung (I6).
   */
  async function nextVersion(
    environment: string,
    { id, title }: Pick<InteractionTemplate, 'id' | 'title'>
  ): Promise<number | Refusal<'conflict'>> {
    const known = (await versionsOf(environment)).filter((template) => template.id === id)
    if (known.some((template) => template.title !== title)) return refuse('conflict', '/name')
    return Math.max(0, ...known.map((template) => template.version)) + 1
  }

  function saveOwn(
    environment: string,
    template: InteractionTemplate,
    origin: 'personal' | 'project'
  ): true | Refusal<'limit_exceeded' | 'unavailable'> {
    let result: true | Refusal<'limit_exceeded'> = true
    try {
      parts.stored.update((current) => {
        const all = readStored(current)
        const key = projectKey(all, environment)
        const list = origin === 'personal' ? all.personal : (all.projects[key] ?? [])
        if (list.length >= MAX_USER_TEMPLATES) {
          result = refuse('limit_exceeded')
          return undefined
        }
        const next = [...list, template]
        return origin === 'personal'
          ? { personal: next, projects: all.projects }
          : { personal: all.personal, projects: { ...all.projects, [key]: next } }
      })
    } catch {
      return refuse('unavailable')
    }
    return result
  }

  /** Speichert eine bereinigte und geprüfte Vorlage; eine Teamvorlage als neue Datei im Repository, nie darüber. */
  async function save(
    environment: string,
    template: InteractionTemplate
  ): Promise<true | Refusal<'limit_exceeded' | 'unavailable' | 'conflict' | 'invalid_input' | 'unsupported'>> {
    // Q95: `own` tragen nur die Definitionen des Agenten (Ticket 59), nie eine Vorlage.
    const origin = USER_ORIGINS.find((one) => one === template.origin)
    if (!origin) return refuse('unsupported', '/origin')
    const checked = checkTemplate(template, origin)
    if (!('template' in checked)) return refuse('invalid_input')
    if (origin !== 'team') return saveOwn(environment, template, origin)
    const root = rootOf(environment)
    const target = teamEntry(template)
    if (!root || !target) return refuse('unavailable')
    const folder = await parts.files.makeFolder(root, TEAM_FOLDER, { parents: true })
    if (typeof folder !== 'string') return refuse('unavailable')
    const made = await parts.files.createExclusive(root, target, `${JSON.stringify(template, null, 2)}\n`)
    if ('reason' in made) return made.reason === 'exists' ? refuse('conflict') : refuse('unavailable')
    return true
  }

  /**
   * Entfernt alle Fassungen einer eigenen Vorlage. Teamdateien nur über `files.remove`, nie ein Ordner: genau die
   * gelesene Datei und nur in dem gelesenen Stand (`expect`), damit nie eine andere Vorlage mitgeht (B24).
   */
  async function remove(environment: string, id: string): Promise<true | Refusal<'unavailable' | 'invalid_input'>> {
    const origin = USER_ORIGINS.find((one) => id.startsWith(`${one}.`))
    if (!origin) return refuse('invalid_input', '/id')
    if (origin === 'team') {
      const found = (await teamFiles(environment)).files.filter(({ template }) => template.id === id)
      const root = rootOf(environment)
      for (const { file, version } of found) {
        const gone = root ? await parts.files.remove(root, file, { expect: { version } }) : undefined
        if (gone !== 'removed') return refuse('unavailable')
      }
      return true
    }
    try {
      parts.stored.update((current) => {
        const all = readStored(current)
        const keep = (entry: unknown) => !isRecord(entry) || entry['id'] !== id
        const key = projectKey(all, environment)
        return origin === 'personal'
          ? { personal: all.personal.filter(keep), projects: all.projects }
          : { personal: all.personal, projects: { ...all.projects, [key]: (all.projects[key] ?? []).filter(keep) } }
      })
    } catch {
      return refuse('unavailable')
    }
    return true
  }

  return { list, versionsOf, nextVersion, save, remove }
}

const USER_ORIGINS = ['personal', 'project', 'team'] as const satisfies readonly UserTemplateScope[]

export type TemplateLibrary = ReturnType<typeof createTemplateLibrary>
