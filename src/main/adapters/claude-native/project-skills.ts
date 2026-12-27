import { join } from 'node:path'
import { is } from 'valibot'
import { parse } from 'yaml'
import { entryPath, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import { skillId } from '../../../shared/sessions/native-context'
import { isRecord } from '../../../shared/util/as-object'
import type { NativeStart } from '../../../shared/sessions/native-provider'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { SkillCatalog } from '../../ports/native-agent-provider'

export type SkillFiles = Pick<EnvironmentFiles, 'readText' | 'resolve' | 'list'>
const directory = entryPath('.claude', 'skills')

type Reading = { kind: 'text'; body: string } | { kind: 'unreadable' } | { kind: 'refused' }
const refused = { kind: 'refused' } as const

function yaml(text: string): unknown {
  try {
    return parse(text, { maxAliasCount: 0 })
  } catch {
    return undefined
  }
}

/**
 * Der Kopf als Felder. Wie die CLI nimmt auch der Chat eine einzeilige Beschreibung mit „: “ an, die strenges YAML als
 * verschachtelte Angabe abweist (workflows/69). Nur diese Zeile wird dafür als Text gelesen; Hooks und die übrigen
 * Felder prüft weiter YAML.
 */
function header(front: string) {
  const strict = yaml(front)
  if (strict !== undefined) return strict
  return yaml(
    front.replace(/^description: (?!["'|>])(.+)$/mu, (_, value: string) => `description: ${JSON.stringify(value)}`)
  )
}

// Nur vom Nutzer ausgewählte, statische Projektanweisungen. Es wird kein
// Skill-Interpreter gestartet. Hooks, Shell-Platzhalter und Hilfsprogramme
// dürfen die Einzelfreigaben des Chats nicht umgehen.
function instructions(text: string): Reading {
  if (text.includes('!\x60')) return refused
  const front = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!front) return text.startsWith('---') ? { kind: 'unreadable' } : { kind: 'text', body: text.trim() }
  const meta = header((front[1] ?? '').replaceAll('\r\n', '\n'))
  if (!isRecord(meta)) return { kind: 'unreadable' }
  if (meta['user-invocable'] === false || meta['hooks'] || meta['context'] === 'fork') return refused
  return { kind: 'text', body: text.slice(front[0].length).trim() }
}
async function ordinary(files: SkillFiles, cwd: AbsolutePath, path: EntryPath) {
  const info = await files.resolve(cwd, path)
  return info.kind === 'entry' && info.target === info.path && info.path === join(cwd, path)
}
async function read(files: SkillFiles, cwd: AbsolutePath, id: string) {
  const path = entryPath(directory, id, 'SKILL.md')
  if (!(await ordinary(files, cwd, path))) return
  const data = await files.readText(cwd, path, { maxBytes: 65536 })
  if ('reason' in data) return
  const result = instructions(data.text)
  if (result.kind === 'unreadable') return result
  if (result.kind === 'text' && result.body) return { ...result, version: data.version }
}

export function projectSkills(cwd: AbsolutePath, files: SkillFiles | undefined) {
  async function list(): Promise<SkillCatalog> {
    if (!files) return { reason: 'unsupported' }
    const catalog = new Map<string, string>()
    const unreadable: string[] = []
    if (!(await ordinary(files, cwd, directory))) return { value: [] }
    const items = await files.list(cwd, directory)
    if ('reason' in items) return { reason: 'unavailable' }
    for (const item of items.slice(0, 256)) {
      if (item.kind !== 'folder' || !is(skillId, item.name)) continue
      const result = await read(files, cwd, item.name)
      if (result?.kind === 'unreadable') unreadable.push(item.name)
      else if (result) catalog.set(item.name, result.version)
    }
    return {
      value: [...catalog.keys()].sort(),
      versions: Array.from(catalog, ([id, version]) => ({ id, version })),
      ...(unreadable.length ? { unreadable: unreadable.sort() } : {})
    }
  }
  async function resolve(refs: NativeStart['references']) {
    const result = new Map<string, string>()
    for (const ref of refs) {
      if (ref.kind !== 'skill') continue
      if (!files || !ref.version || !is(skillId, ref.id)) return
      const current = await read(files, cwd, ref.id)
      if (current?.kind !== 'text' || ref.version !== current.version) return
      result.set(ref.id, current.body)
    }
    return result
  }
  return { list, resolve }
}
