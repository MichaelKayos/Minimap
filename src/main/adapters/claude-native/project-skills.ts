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

// Nur vom Nutzer ausgewählte, statische Projektanweisungen. Es wird kein
// Skill-Interpreter gestartet. Hooks, Shell-Platzhalter und Hilfsprogramme
// dürfen die Einzelfreigaben des Chats nicht umgehen.
function instructions(text: string) {
  if (text.includes('!\x60')) return
  const front = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!front) return text.startsWith('---') ? undefined : text.trim()
  try {
    const meta: unknown = parse(front[1] ?? '', { maxAliasCount: 0 })
    if (!isRecord(meta) || meta['user-invocable'] === false || meta['hooks'] || meta['context'] === 'fork') return
    return text.slice(front[0].length).trim()
  } catch {
    return
  }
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
  const body = instructions(data.text)
  if (body) return { body, version: data.version }
}

export function projectSkills(cwd: AbsolutePath, files: SkillFiles | undefined) {
  async function list(): Promise<SkillCatalog> {
    if (!files) return { reason: 'unsupported' }
    const catalog = new Map<string, string>()
    if (!(await ordinary(files, cwd, directory))) return { value: [] }
    const items = await files.list(cwd, directory)
    if ('reason' in items) return { reason: 'unavailable' }
    for (const item of items.slice(0, 256)) {
      if (item.kind !== 'folder' || !is(skillId, item.name)) continue
      const result = await read(files, cwd, item.name)
      if (result) catalog.set(item.name, result.version)
    }
    return { value: [...catalog.keys()].sort(), versions: Array.from(catalog, ([id, version]) => ({ id, version })) }
  }
  async function resolve(refs: NativeStart['references']) {
    const result = new Map<string, string>()
    for (const ref of refs) {
      if (ref.kind !== 'skill') continue
      if (!files || !ref.version || !is(skillId, ref.id)) return
      const current = await read(files, cwd, ref.id)
      if (!current || ref.version !== current.version) return
      result.set(ref.id, current.body)
    }
    return result
  }
  return { list, resolve }
}
