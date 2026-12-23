/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Codex-Chat, die Eingabeelemente von `turn/start` aus
 * `codexInputs` (`adapters/codex/context.ts`): Verweise als JSON mit `\n`, Bilder als Data-URL, Skills als
 * `skill`-Element und `/name` als `$name`.
 */
import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { codexInputs } from '@src/main/adapters/codex/context'
import type { Rpc } from '@src/main/adapters/codex/rpc'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const cwd = 'C:/code'
const skillPath = 'C:/code/.agents/skills/review/SKILL.md'
const rpc = {
  call: async () => ({ value: { data: [{ cwd, skills: [{ enabled: true, name: 'review', path: skillPath }] }] } })
} as unknown as Rpc
const config = { cwd, model: 'default', effort: null, profile: 'read-only' }

async function items(patch: object) {
  const input = parse(nativeStart, {
    sessionId: '8205d849-41ed-46ae-b51c-d64d21359215',
    runId: 'lauf',
    config,
    references: [],
    ...patch
  })
  const result = await codexInputs(input, rpc, new Map([['review', skillPath]]))
  expect(result).toHaveProperty('value')
  return 'value' in result ? result.value : undefined
}

it('nur Nutzertext', async () => {
  expectGolden('codex-turn/text.en.json', await items({ prompt: 'Fasse die Änderungen zusammen.\n--model other' }))
})

it('mit Verweis, Bild und Skill, /review wird $review', async () => {
  const references = [
    { kind: 'file', entry: 'README.md' },
    { kind: 'lines', entry: 'src/a.ts', from: 2, to: 3 },
    { kind: 'attachment', name: 'bild.png' },
    { kind: 'skill', id: 'review' }
  ]
  const contents = [
    { index: 0, text: '# Projekt\n' },
    { index: 1, text: 'const a = 1\nconst b = 2\n' },
    { index: 2, text: 'data:image/png;base64,iVBORw0KGgo=' }
  ]
  expectGolden(
    'codex-turn/verweis-bild-skill.en.json',
    await items({ prompt: '/review Prüfe den Anhang.', references, contents })
  )
})

it('Skill ohne Nennung im Text steht vorn', async () => {
  expectGolden(
    'codex-turn/skill-vorn.en.json',
    await items({ prompt: 'Prüfe den Anhang.', references: [{ kind: 'skill', id: 'review' }] })
  )
})

it('Zitat und Prüfzeile ohne Inhalt, der Blick als Bild, leeres Bild als JSON', async () => {
  const references = [
    { kind: 'quote', text: 'Zitat' },
    {
      kind: 'review-line',
      sequence: 4,
      entry: 'src/a.ts',
      side: 'diff',
      version: 'v1',
      line: 7,
      text: 'const a = 1'
    },
    { kind: 'glance' },
    { kind: 'attachment', name: 'leer.png' }
  ]
  const contents = [
    { index: 2, text: 'data:image/png;base64,iVBORw0KGgo=' },
    { index: 3, text: '' }
  ]
  expectGolden(
    'codex-turn/zitat-blick-leeres-bild.en.json',
    await items({ prompt: 'Was zeigt der Blick?', references, contents })
  )
})

it('zwei Skills zwischen Verweisen, einer genannt, /other ohne Skill bleibt', async () => {
  const references = [
    { kind: 'file', entry: 'README.md' },
    { kind: 'skill', id: 'review' },
    { kind: 'lines', entry: 'src/a.ts', from: 1, to: 1 },
    { kind: 'skill', id: 'plan' }
  ]
  const contents = [
    { index: 0, text: '# Projekt\n' },
    { index: 2, text: 'const a = 1\n' }
  ]
  const twoSkills = {
    call: async () => ({
      value: {
        data: [
          {
            cwd,
            skills: [
              { enabled: true, name: 'review', path: skillPath },
              { enabled: true, name: 'plan', path: 'C:/code/.agents/skills/plan/SKILL.md' }
            ]
          }
        ]
      }
    })
  } as unknown as Rpc
  const input = parse(nativeStart, {
    sessionId: '8205d849-41ed-46ae-b51c-d64d21359215',
    runId: 'lauf',
    config,
    prompt: 'Erst /plan, dann /other\tund a/plan.',
    references,
    contents
  })
  const known = new Map([
    ['review', skillPath],
    ['plan', 'C:/code/.agents/skills/plan/SKILL.md']
  ])
  const result = await codexInputs(input, twoSkills, known)
  expectGolden('codex-turn/zwei-skills.en.json', 'value' in result ? result.value : result)
})
