/**
 * Der Systemprompt der eigenen Schleife (G17): ein kurzer eingebauter Teil (Werkzeuge, Arbeitsordner, Sprache) und
 * `AGENTS.md` des Arbeitsordners, falls vorhanden; nie `CLAUDE.md`. Englisch wie die Werkzeugbeschreibungen: Er ist
 * kein Text der Oberfläche, sondern geht ans Modell. Er wird je Lauf neu gebaut und nicht im Kontext gespeichert.
 */
import { entryPath, type AbsolutePath } from '../../../shared/brands'
import type { EnvironmentFiles } from '../../ports/environment-files'

// Kleine Modelle haben wenig Kontext (G7): Ein großes AGENTS.md wird abgeschnitten, nicht weggelassen.
const AGENTS_LIMIT = 16_000

interface PromptInput {
  cwd: AbsolutePath
  /** Die Namen der angebotenen Werkzeuge; leer bei einem Modell ohne Werkzeuge (G6). */
  tools: readonly string[]
  /** Ob Schreiben angeboten ist: nur im Profil mit Einzelfreigabe. */
  writes: boolean
}

function builtIn({ cwd, tools, writes }: PromptInput): string {
  const lines = ['You are a coding assistant inside Minimap, running on a local model.', `Working folder: ${cwd}`]
  if (!tools.length) lines.push('You have no tools in this session. Answer from the conversation only.')
  else {
    lines.push(`Tools: ${tools.join(', ')}. Paths are relative to the working folder; nothing outside it is reachable.`)
    lines.push(
      writes
        ? 'Every file change waits for the user to approve it. If a change is declined, do not repeat it unasked.'
        : 'You can only read in this session; you cannot change files.'
    )
    lines.push('Read only what you need: prefer search and short excerpts over whole files.')
  }
  lines.push('Answer in the language the user writes in. Be brief.')
  return lines.join('\n')
}

/** `AGENTS.md` im Arbeitsordner, gekürzt; fehlt sie oder ist sie unlesbar, nichts. */
async function agentsFile(files: Pick<EnvironmentFiles, 'readText'>, cwd: AbsolutePath): Promise<string | undefined> {
  const read = await files.readText(cwd, entryPath('AGENTS.md'), { maxBytes: 1_000_000 }).catch(() => undefined)
  if (!read || 'reason' in read || !read.text.trim()) return undefined
  return read.text.length > AGENTS_LIMIT ? read.text.slice(0, AGENTS_LIMIT) + '\n[…]' : read.text
}

export async function systemPrompt(files: Pick<EnvironmentFiles, 'readText'>, input: PromptInput): Promise<string> {
  const agents = await agentsFile(files, input.cwd)
  const base = builtIn(input)
  return agents ? `${base}\n\nProject instructions (AGENTS.md):\n${agents.trim()}` : base
}
