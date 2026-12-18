import * as v from 'valibot'
import { win32 } from 'node:path'
import { imageFile, skillId } from '../../../shared/sessions/native-context'
import type { NativeStart } from '../../../shared/sessions/native-provider'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { Rpc } from './rpc'

const catalog = v.object({
  data: v.array(
    v.object({
      cwd: v.string(),
      skills: v.array(v.object({ enabled: v.boolean(), name: v.string(), path: v.string() }))
    })
  )
})
export async function listSkills(rpc: Rpc, cwd: string): Promise<NativeReply<Map<string, string>>> {
  const result = await rpc.call('skills/list', { cwds: [cwd] })
  if ('reason' in result) return result
  const read = v.safeParse(catalog, result.value)
  if (!read.success) return { reason: 'invalid-result' }
  const value = new Map<string, string>()
  const repeated = new Set<string>()
  for (const group of read.output.data) {
    if (win32.relative(group.cwd, cwd) !== '') continue
    for (const { enabled, name, path } of group.skills) {
      if (!enabled || !v.is(skillId, name) || !win32.isAbsolute(path)) continue
      if (value.has(name)) repeated.add(name)
      value.set(name, path)
    }
  }
  for (const name of repeated) value.delete(name)
  return { value }
}

type Input =
  | { type: 'text'; text: string }
  | { type: 'skill'; name: string; path: string }
  | { type: 'image'; url: string }
function contextInputs(input: NativeStart): NativeReply<Input[]> {
  const value: Input[] = []
  const contents = new Map(input.contents?.map((item) => [item.index, item.text]))
  for (const [index, ref] of input.references.entries()) {
    if (ref.kind === 'skill') continue
    const text = contents.get(index)
    if (ref.kind !== 'quote' && ref.kind !== 'review-line' && text === undefined) return { reason: 'invalid-input' }
    if (ref.kind === 'attachment' && imageFile.test(ref.name) && text) {
      value.push({ type: 'text', text: JSON.stringify(ref) + '\n' }, { type: 'image', url: text })
    } else value.push({ type: 'text', text: JSON.stringify(text === undefined ? ref : { ...ref, text }) + '\n' })
  }
  return { value }
}

export async function codexInputs(
  input: NativeStart,
  rpc: Rpc,
  known: Map<string, string>
): Promise<NativeReply<Input[]>> {
  const context = contextInputs(input)
  if ('reason' in context) return context
  const { value } = context
  const names = input.references.filter((ref) => ref.kind === 'skill').map((item) => item.id)
  const missing = new Set(names)
  const prompt = input.prompt.replace(/(^|\s)\/([\w.-]+)(?=\s|$)/g, (token: string, space: string, name: string) => {
    if (!names.includes(name)) return token
    missing.delete(name)
    return space + '$' + name
  })
  value.push({ type: 'text', text: [...Array.from(missing, (name) => '$' + name), prompt].join(' ') })
  if (!names.length) return { value }
  // Wie im Protokollversuch: Nennung und strukturierter Eintrag im selben Auftrag.
  const current = await listSkills(rpc, input.config.cwd)
  if ('reason' in current) return current
  for (const name of names) {
    const path = current.value.get(name)
    if (!path || path !== known.get(name)) return { reason: 'unsupported' }
    value.push({ type: 'skill', name, path })
  }
  return { value }
}
