import * as v from 'valibot'
import { win32 } from 'node:path'
import { codexTurnItems, type CodexItem } from '../../../shared/prompts/encode/codex'
import { lacksContent, wireReferences } from '../../../shared/prompts/encode/references'
import { skillId } from '../../../shared/sessions/native-context'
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

/**
 * Die Elemente von `turn/start` über den Kodierer `codex`. Vor jedem Aufruf: ein Verweis ohne nötigen Inhalt oder
 * Überlänge ergibt `invalid-input`; Steuerzeichen im Text entfernt der Kodierer. Gewählte Skills prüft `skills/list`
 * gegen die bekannten Pfade.
 */
export async function codexInputs(
  input: NativeStart,
  rpc: Rpc,
  known: Map<string, string>
): Promise<NativeReply<CodexItem[]>> {
  if (lacksContent(input.references, input.contents)) return { reason: 'invalid-input' }
  const prompt = { text: input.prompt, references: [], images: [], skills: [] }
  const encoded = codexTurnItems(prompt, wireReferences(input.references, input.contents), known)
  if ('reason' in encoded && encoded.reason !== 'invalid-reference') return { reason: 'invalid-input' }
  const names = input.references.filter((ref) => ref.kind === 'skill').map((item) => item.id)
  if (names.length) {
    // Wie im Protokollversuch: Nennung und strukturierter Eintrag im selben Auftrag.
    const current = await listSkills(rpc, input.config.cwd)
    if ('reason' in current) return current
    for (const name of names) {
      const path = current.value.get(name)
      if (!path || path !== known.get(name)) return { reason: 'unsupported' }
    }
  }
  // Ein Skill ohne bekannten Pfad hat die Prüfung oben schon abgewiesen.
  return 'reason' in encoded ? { reason: 'unsupported' } : { value: encoded.items }
}
