/**
 * Jeder Weg aus dem Prompt-Inventar (`.scratch/cli-aufrufe/research/prompt-inventar.md`) hat eine Aufzeichnung des
 * heutigen Texts unter `fixtures/prompts/<weg>/` (cli-aufrufe/14), und dort liegt kein Ordner ohne Weg.
 */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { GOLDEN_ROOT } from '@tests/unit/shared/prompts/golden'

/** Zeile des Inventars → Ordner der Aufzeichnungen. */
const INVENTORY: Record<string, readonly string[]> = {
  'Claude-Chat nativ': ['claude-chat'],
  'Abgeschlossene Prüfung': ['sealed-review'],
  'Anbieter-Turn': ['provider-turn'],
  Inbox: ['inbox-managed', 'inbox-legacy'],
  Autopilot: ['autopilot'],
  'claude --bg Start / Antwort': ['claude-bg', 'bg-reply'],
  'Codex turn/start': ['codex-turn'],
  'Codex-Terminal': ['codex-terminal'],
  'agy interaktiv': ['agy-interactive'],
  Ollama: ['ollama'],
  'Sitzungs- und Einstiegsvorlagen': ['session-templates'],
  'Setup-Vorlagen und Init-Session': ['setup-templates'],
  'Commit-Vorschlag': ['commit-suggest'],
  'Studio Clickdummy/Recherche/Interview': ['studio-clickdummy', 'studio-research', 'studio-interview'],
  'Workflow-Assistent': ['workflow-assistant'],
  'Unabhängige Prüfung': ['independent-review'],
  'Dokument-Prüfprompt': ['review-prompt'],
  'Rat / Mail': ['mail-summary'],
  'Gedanke eines Minimap-Agenten': ['agent-thought'],
  'PTY-Übergabe': ['pty-delivery'],
  'Workflow-Auftrag': ['workflow'],
  'Übernahme aus einer Session': ['handover'],
  Werkzeugergebnisse: ['tool-results']
}

/** Ordner ohne Weg: die Dateien `prompts.json` für die Tests des Lesens (cli-aufrufe/15). */
const NOT_A_PATH = ['prompts-json']

it('jeder Weg des Inventars hat Aufzeichnungen, und jeder Ordner gehört zu einem Weg', () => {
  const folders = readdirSync(GOLDEN_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !NOT_A_PATH.includes(entry.name))
    .map((entry) => entry.name)
    .sort()
  expect(folders).toEqual(Object.values(INVENTORY).flat().sort())
  for (const folder of folders) expect(readdirSync(join(GOLDEN_ROOT, folder)).length).toBeGreaterThan(0)
})
