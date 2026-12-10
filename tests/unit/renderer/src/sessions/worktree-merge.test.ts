import { describe, expect, it } from 'vitest'
import { mergeRequest, mergeSubject } from '../../../../../src/renderer/src/sessions/worktree-merge'
import { fillPrompt } from '../../../../../src/shared/workflow/prompt'
import { builtinTemplates } from '../../../../../src/shared/workflow/builtin-templates'
import { defaultConfig } from '../../../../../src/shared/workflow/config'

describe('„Zusammenführen …“ an einem Worktree (worktree-management/10)', () => {
  it('füllt die Vorlage mit Name, Branch und Basis des Worktrees', () => {
    expect(mergeSubject('/repo.worktrees/terminal-35', { branch: 'minimap/terminal-35', base: 'main' })).toEqual({
      kind: 'worktree',
      worktree: { name: 'terminal-35', branch: 'minimap/terminal-35', base: 'main' }
    })
  })

  it('lässt Branch und Basis leer, wenn sie fehlen oder der Reiter den Worktree nicht mehr kennt', () => {
    expect(mergeSubject('C:\\repo.worktrees\\w', { branch: null, base: null }).worktree).toEqual({
      name: 'w',
      branch: '',
      base: ''
    })
    expect(mergeSubject('/repo.worktrees/w', undefined).worktree).toEqual({ name: 'w', branch: '', base: '' })
  })

  it('startet im vorhandenen Worktree mit der gemerkten Wahl, ohne einen neuen anzulegen', () => {
    expect(
      mergeRequest({ folder: '', model: 'opus' }, '/repo.worktrees/w', 'Worktree zusammenführen', 'Auftrag')
    ).toEqual({
      folder: '',
      model: 'opus',
      name: 'Worktree zusammenführen',
      prompt: 'Auftrag',
      worktree: { kind: 'existing', path: '/repo.worktrees/w' }
    })
  })

  it('hängt den Absatz „merge nicht selbst“ nicht an den Auftrag', () => {
    const config = defaultConfig(
      {
        inbox: 'Eingang',
        clarify: 'Klären',
        ready: 'Bereit',
        build: 'Bauen',
        verify: 'Nachprüfen',
        closed: 'Geschlossen'
      },
      'P',
      'F',
      'B'
    )
    const template = builtinTemplates('de', config).find(({ id }) => id === 'worktree-zusammenfuehren')!
    const subject = mergeSubject('/repo.worktrees/w', { branch: 'minimap/w', base: 'main' })
    const request = mergeRequest(
      { folder: '' },
      '/repo.worktrees/w',
      template.name,
      fillPrompt(template.prompt, subject, config, 'de')
    )
    expect(request.prompt).toContain('Branch: minimap/w')
    expect(request.prompt).toContain('Basis: main')
    expect(request.prompt).not.toContain('merge nicht selbst')
  })
})
