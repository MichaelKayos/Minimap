import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { readEditableInboxProfile, saveInboxProfile } from '@src/main/agent-inbox/profile-writer'
import { profileWriteSchema, type InboxProfileFields } from '@src/shared/agent-inbox/profile-edit'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import * as v from 'valibot'

const fields: InboxProfileFields = {
  name: 'Code Prüfer',
  description: 'Prüft Frontmatter: sicher',
  body: 'Prüft Änderungen.\n---\nZweite Zeile.',
  activation: 'addressed',
  capabilityProfile: 'read-only',
  model: 'sonnet',
  effort: 'default',
  template: 'review',
  allowedTargets: ['human:owner']
}

describe('Agentenprofile schreiben', () => {
  let temp: string
  let root: AbsolutePath
  let profile: string

  beforeEach(async () => {
    temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-profile-')))
    root = absolutePath(join(temp, 'project'))
    await mkdir(root)
    profile = join(root, '.minimap', 'agents', 'code-pruefer.md')
  })

  afterEach(async () => {
    await rm(temp, { recursive: true, force: true })
  })

  it('legt ein Profil exklusiv an und liest die deklarierten Felder wieder', async () => {
    const saved = await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })
    expect(saved).toEqual({ ok: true, id: 'code-pruefer' })
    const loaded = await readEditableInboxProfile(environmentFiles, root, 'code-pruefer')
    expect(loaded).toMatchObject({
      ok: true,
      profile: { ...fields, provider: 'claude-code', id: 'code-pruefer' }
    })
    expect(await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })).toEqual({ reason: 'exists' })
    expect(await readFile(profile, 'utf8')).toContain('capability_profile: read-only')
  })

  it('behält beim Umbenennen die ID und lehnt einen veralteten Stand ab', async () => {
    await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })
    const opened = await readEditableInboxProfile(environmentFiles, root, 'code-pruefer')
    expect(opened).toHaveProperty('version')
    if (!('version' in opened)) return

    const command = {
      kind: 'edit' as const,
      id: 'code-pruefer',
      version: opened.version,
      fields: { ...fields, name: 'Redaktion' }
    }
    expect(await saveInboxProfile(environmentFiles, root, command)).toEqual({ ok: true, id: 'code-pruefer' })
    expect(await saveInboxProfile(environmentFiles, root, command)).toEqual({ reason: 'changed' })
    expect(await readEditableInboxProfile(environmentFiles, root, 'code-pruefer')).toMatchObject({
      profile: { id: 'code-pruefer', name: 'Redaktion' }
    })
  })

  it('folgt weder einem verlinkten Profilordner noch einer verlinkten Profildatei', async () => {
    const metadata = join(root, '.minimap')
    const agents = join(metadata, 'agents')
    const foreign = join(temp, 'foreign')
    await mkdir(metadata)
    await mkdir(foreign)
    await symlink(foreign, agents, 'junction')
    expect(await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })).toEqual({ reason: 'outside' })
    await rm(agents)
    await mkdir(agents)
    const file = join(foreign, 'other.md')
    await writeFile(file, 'bleibt erhalten')
    await symlink(foreign, profile, 'junction')
    expect(await readEditableInboxProfile(environmentFiles, root, 'code-pruefer')).toEqual({ reason: 'outside' })
    expect(await readFile(file, 'utf8')).toBe('bleibt erhalten')
  })

  it('weist unbekannte Felder und Rechte, doppelte Ziele und fremde ID-Pfade zurück', () => {
    for (const invalid of [
      { ...fields, credential: 'Beispiel' },
      { ...fields, model: '--custom' },
      { ...fields, effort: 'impossible' },
      { ...fields, capabilityProfile: 'any' },
      { ...fields, allowedTargets: ['human:owner', 'human:owner'] }
    ])
      expect(v.is(profileWriteSchema, { kind: 'new', fields: invalid })).toBe(false)
    expect(v.is(profileWriteSchema, { kind: 'edit', id: '../other', version: 'v', fields })).toBe(false)
  })

  it('weist eine Selbstadressierung und zu viele UTF-8-Bytes beim Schreiben zurück', async () => {
    expect(
      await saveInboxProfile(environmentFiles, root, {
        kind: 'new',
        fields: { ...fields, allowedTargets: ['agent:code-pruefer'] }
      })
    ).toEqual({ reason: 'invalid-fields' })
    expect(
      await saveInboxProfile(environmentFiles, root, { kind: 'new', fields: { ...fields, body: 'ß'.repeat(40_000) } })
    ).toEqual({ reason: 'too-large' })
  })
})
