/**
 * Skill-Ordner (workflows/31, S5): Zwei Workflows, deren Namen denselben Skill-Namen ergeben. Der
 * zweite bekommt einen festen Namen mit acht Hexziffern seiner ID und bleibt dabei, auch wenn der
 * erste seinen Skill entfernt. Ein Ordner ohne Marker gleichen Namens bleibt fremd.
 */
import { describe, expect, it } from 'vitest'
import lang from '@fixtures/workflows/skill/lang/definition.json'
import { createWorkflowSkills } from '@src/main/workflows/skills'
import { alternateSkillName } from '@src/shared/workflows/skill'
import { memoryFiles } from '@tests/fakes/memory-files'
import { NAME, ROOT, results, targets, tokens } from './skills.testutil'

const first = { id: 'wf-lang', version: '3', language: 'de' as const }
const second = { id: 'wf-zweites', version: '1', language: 'de' as const }
const ALTERNATE = alternateSkillName(NAME, second.id)

function setup(entries: Record<string, string> = {}) {
  const raw = memoryFiles(entries)
  const definitions = new Map<string, unknown>([
    [first.id, { ...lang }],
    [second.id, { ...lang, id: second.id, version: second.version }]
  ])
  const skills = createWorkflowSkills({ files: raw, published: async (id) => definitions.get(id) }, ROOT)
  const own = (prefix: string) => [...raw.contents().keys()].filter((path) => path.startsWith(prefix)).sort()
  return { raw, skills, own, state: async (request: typeof first) => targets(await skills.status(request)) }
}

describe('Gleicher abgeleiteter Name', () => {
  it('der zweite Workflow schreibt unter einem festen Namen mit seiner ID, der erste bleibt unberührt', async () => {
    const { skills, state, own } = setup()
    await skills.write({ ...first, replace: false, targets: tokens(await state(first)) })
    const before = own(`.claude/skills/${NAME}/`)
    const shown = await state(second)
    expect(shown['claude']?.folder).toBe(ALTERNATE)
    expect(shown['agents']?.folder).toBe(ALTERNATE)
    expect(shown['claude']?.status).toEqual({ state: 'missing' })
    expect(shown['claude']?.errors).toEqual([])
    const result = await skills.write({ ...second, replace: false, targets: tokens(shown) })
    expect(results(result)).toEqual({ claude: 'ok', agents: 'ok' })
    expect(own(`.claude/skills/${NAME}/`)).toEqual(before)
    expect((await state(first))['claude']?.status).toEqual({ state: 'current' })
    expect((await state(second))['agents']?.status).toEqual({ state: 'current' })
  })

  it('entfernt der erste seinen Skill, bleibt der zweite unter seinem Namen aktuell (S5)', async () => {
    const { skills, state } = setup()
    await skills.write({ ...first, replace: false, targets: tokens(await state(first)) })
    await skills.write({ ...second, replace: false, targets: tokens(await state(second)) })
    const removal = Object.values(await state(first)).map(({ target, folder, removeToken }) => ({
      target,
      folder,
      token: removeToken
    }))
    expect(results(await skills.remove({ id: first.id, replace: false, targets: removal }))).toEqual({
      claude: 'ok',
      agents: 'ok'
    })
    const now = await state(second)
    expect(now['claude']?.folder).toBe(ALTERNATE)
    expect(now['claude']?.status).toEqual({ state: 'current' })
    expect(now['claude']?.rename).toBeNull()
  })

  it('ein Ordner ohne Marker gleichen Namens bleibt fremd und wird nie geschrieben', async () => {
    const { state } = setup({ [`.agents/skills/${NAME}/SKILL.md`]: '---\nname: grosses-review\n---\nvon Hand\n' })
    const shown = await state(second)
    expect(shown['agents']?.folder).toBe(NAME)
    expect(shown['agents']?.status).toEqual({ state: 'foreign', reason: 'unmarked' })
  })
})
