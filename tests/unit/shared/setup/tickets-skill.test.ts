import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '@src/shared/i18n'
import { checkSkill, readSkillMarker, SKILL_TARGETS, verifySkill } from '@src/shared/workflows/skill'
import { readFrontmatter } from '@src/shared/workflows/skill/frontmatter'
import { TICKETS_SKILL_ID, TICKETS_SKILL_NAME, ticketsSkill } from '@src/shared/setup/tickets-skill'

const values = { project: 'Beispiel', tickets: '.scratch', agentFile: 'AGENTS.md' } as const
const skillMd = (files: { path: string; text: string }[]) => files.find((file) => file.path === 'SKILL.md')?.text ?? ''

describe('Standard-Skill minimap-tickets (setup-onboarding/07)', () => {
  it.each(LANGUAGES)('besteht die Prüfung aus workflows/30 ohne Formfehler in beiden Zielen (%s)', (language) => {
    const files = ticketsSkill(language, values)
    for (const target of SKILL_TARGETS) {
      const check = checkSkill({ files, target, folder: TICKETS_SKILL_NAME })
      expect(check.errors).toEqual([])
      expect(check.writable).toBe(true)
    }
  })

  it.each(LANGUAGES)('trägt den Marker und einen passenden Fingerabdruck (%s)', (language) => {
    const files = ticketsSkill(language, values)
    expect(files.map((file) => file.path)).toEqual(['SKILL.md'])
    expect(readSkillMarker(skillMd(files))).toEqual({ workflow: TICKETS_SKILL_ID, version: '1' })
    expect(verifySkill(files)).toBe(true)
    expect(skillMd(files)).not.toContain('disable-model-invocation')
  })

  it.each(LANGUAGES)('verlinkt Agenten-Datei und docs/agents/, statt sie zu kopieren (%s)', (language) => {
    const text = skillMd(ticketsSkill(language, values))
    expect(text).toContain('](../../../AGENTS.md)')
    expect(text).toContain('](../../../docs/agents/issue-tracker.md)')
    expect(text).toContain('](../../../docs/agents/triage-labels.md)')
    // Kein Abschnitt der Anleitung steht darin.
    expect(text).not.toContain('### Felder, die das Board verwaltet')
    expect(text).not.toContain('### Fields the board manages')
    expect(text).not.toContain('{{')
    expect(text).toContain('`.scratch/`')
  })

  it('nimmt Ticket-Ordner und Agenten-Datei der Einrichtung', () => {
    const text = skillMd(ticketsSkill('en', { project: 'P', tickets: 'tickets', agentFile: 'CLAUDE.md' }))
    expect(text).toContain('](../../../CLAUDE.md)')
    expect(text).not.toContain('AGENTS.md')
    expect(text).toContain('`tickets/<feature>/issues/<NN>-<slug>.md`')
  })

  it('schreibt jede Sprache in ihrer Sprache, die Schlüsselwörter der Tickets gleich', () => {
    const de = skillMd(ticketsSkill('de', values))
    const en = skillMd(ticketsSkill('en', values))
    expect(de).toContain('Prüfspalte')
    expect(en).toContain('review column')
    for (const text of [de, en]) expect(text).toContain('  - Beleg: <art> · <text> · <commit>')
    expect(de).not.toBe(en)
  })

  it.each(LANGUAGES)(
    'verträgt Anführungszeichen und Backslash im Ticket-Ordner und Zeilenumbrüche im Namen (%s)',
    (language) => {
      const odd = { project: 'Pro\nje"kt', tickets: 'ti"ck\\ets', agentFile: 'AGENTS.md' } as const
      const files = ticketsSkill(language, odd)
      const text = skillMd(files)
      const description = readFrontmatter(text)?.entries.get('description')
      expect(typeof description === 'string' && description.includes('ti"ck\\ets/')).toBe(true)
      expect(text).toContain('`ti"ck\\ets/`')
      expect(text).toContain('# Tickets in Pro je"kt\n')
      expect(verifySkill(files)).toBe(true)
      for (const target of SKILL_TARGETS)
        expect(checkSkill({ files, target, folder: TICKETS_SKILL_NAME }).errors).toEqual([])
    }
  )
})
