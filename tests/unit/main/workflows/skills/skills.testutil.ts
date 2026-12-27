/**
 * Gemeinsamer Aufbau der Tests der Skill-Ordner (workflows/31): der Fake der Umgebungsdateien hinter
 * einem Wrapper, der Fehler und Verweise einspielt und schreibende Aufrufe zählt.
 */
import { absolutePath } from '@src/shared/brands'
import type { Language } from '@src/shared/i18n'
import type { SkillStatus, SkillTargetStatus, SkillWriteResult } from '@src/shared/workflows/skill'
import { createWorkflowSkills } from '@src/main/workflows/skills'
import { memoryFiles, type MemoryFiles } from '@tests/fakes/memory-files'
import lang from '@fixtures/workflows/skill/lang/definition.json'

export const ROOT = absolutePath('/projekt')
export const NAME = 'grosses-review'
const MUTATING = ['writeText', 'update', 'createExclusive', 'makeFolder', 'remove', 'removeEmptyFolder']

/** Dateien anderer, die nach jedem Schritt Byte für Byte gleich bleiben. */
export const OTHERS = {
  '.claude/settings.json': '{ "permissions": {} }\n',
  '.claude/skills/eigener/SKILL.md': '---\nname: eigener\ndescription: "Von Hand."\n---\n\nText\n',
  '.agents/README.md': 'Notizen\r\n',
  'AGENTS.md': '# Agenten\n'
}

export type Definition = Record<string, unknown>

interface Options {
  entries?: Record<string, string>
  /** Ein Aufruf des Ports, der scheitern soll (Methode, Eintrag). */
  fail?: (method: string, entry: string) => boolean
  /** Ein Eintrag, der als Verweis erscheint. */
  link?: string
}

/** Der Fake, hinter einem Wrapper, der Fehler und Verweise einspielt und schreibende Aufrufe zählt. */
function wrap(files: MemoryFiles, options: Options, calls: string[]): MemoryFiles {
  return new Proxy(files, {
    get(target, property, receiver) {
      const value: unknown = Reflect.get(target, property, receiver)
      if (typeof value !== 'function') return value
      const method = String(property)
      return (...args: unknown[]) => {
        const entry = String(args[1])
        if (MUTATING.includes(method)) calls.push(`${method} ${entry}`)
        if (options.fail?.(method, entry)) return Promise.resolve({ reason: 'denied' })
        if (method === 'kind' && entry === options.link) return Promise.resolve('link')
        const result = (value as (...all: unknown[]) => unknown).apply(target, args)
        return method === 'list' ? linked(result, entry, options.link) : result
      }
    }
  })
}

/** `list` meldet den Eintrag `link` als Verweis, wie der Node-Adapter. */
async function linked(result: unknown, folder: string, link: string | undefined): Promise<unknown> {
  const entries = await result
  if (!Array.isArray(entries)) return entries
  return entries.map((item: { name: string }) => (`${folder}/${item.name}` === link ? { ...item, kind: 'link' } : item))
}

export function setup(options: Options = {}) {
  const raw = memoryFiles({ ...OTHERS, ...options.entries })
  const calls: string[] = []
  const files = wrap(raw, options, calls)
  let definition: Definition | undefined = { ...lang }
  /** Frühere Fassungen nach ihrem Namen; sonst liefert jede Anfrage die zuletzt veröffentlichte. */
  const earlier = new Map<string, Definition>()
  const published = async (_id: string, version: string) => earlier.get(version) ?? definition
  const skills = createWorkflowSkills({ files, published }, ROOT)
  const request: { id: string; version: string; language: Language } = { id: 'wf-lang', version: '3', language: 'de' }
  const text = (path: string) => {
    const bytes = raw.contents().get(path)
    return bytes && new TextDecoder().decode(bytes)
  }
  const others = () => Object.fromEntries(Object.keys(OTHERS).map((path) => [path, text(path)]))
  const own = (prefix: string) => [...raw.contents().keys()].filter((path) => path.startsWith(prefix)).sort()
  return {
    raw,
    calls,
    skills,
    request,
    text,
    others,
    own,
    publish: (next: Definition | undefined) => {
      definition = next
    },
    /** Hält eine Fassung unter ihrem Namen fest, etwa bevor eine neuere veröffentlicht wird. */
    keep: (kept: Definition) => earlier.set(String(kept['version']), kept),
    state: async (over: Partial<typeof request> = {}) => targets(await skills.status({ ...request, ...over }))
  }
}

export function targets(status: SkillStatus): Record<string, SkillTargetStatus> {
  if ('reason' in status) throw new Error(status.reason)
  return Object.fromEntries(status.targets.map((target) => [target.target, target]))
}

export const tokens = (state: Record<string, SkillTargetStatus>, only?: string) =>
  Object.values(state)
    .filter((target) => !only || target.target === only)
    .map(({ target, token }) => ({ target, token }))

export const results = (result: SkillWriteResult) => {
  if ('reason' in result) throw new Error(result.reason)
  return Object.fromEntries(result.results.map((item) => [item.target, 'ok' in item ? 'ok' : item.reason]))
}
