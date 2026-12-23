import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { createRoleAuthority } from '@src/main/agent-inbox/role-authority'
import { createAppData } from '@src/main/adapters/app-data'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { previewInboxProfile, saveInboxProfile } from '@src/main/agent-inbox/profile-writer'
import { readAgentProfile } from '@src/main/agent-profiles'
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

  it('bindet den Anbieterwechsel an Profilversion und Entscheidung über offene Aufträge', async () => {
    const id = 'code-pruefer'
    const roles = createRoleAuthority(
      jsonInbox(createAppData((...parts) => absolutePath(join(temp, 'data', ...parts))))
    )
    await saveInboxProfile(environmentFiles, root, { kind: 'new', fields: { ...fields, provider: 'mailbox' } })
    const previous = await readAgentProfile(environmentFiles, root, id)
    if ('reason' in previous || !previous.profile) throw new Error('Profil fehlt')
    const pending = await roles.review(environmentFiles, root, 'inbox', () => true)
    if ('reason' in pending) throw new Error('Prüfung fehlt')
    await roles.review(environmentFiles, root, 'inbox', () => true, {
      id,
      token: pending.value[0]!.token,
      includeOpen: true
    })
    const edit = { kind: 'edit', id, version: previous.version, fields: { ...fields, provider: 'claude-code' } }
    const preview = await previewInboxProfile(environmentFiles, root, edit)
    if ('reason' in preview) throw new Error('Vorschau fehlt')
    expect(await saveInboxProfile(environmentFiles, root, edit)).toEqual({ reason: 'denied' })
    expect(await saveInboxProfile(environmentFiles, root, { ...edit, approval: preview.approval })).toEqual({
      ok: true,
      id
    })
    const next = await readAgentProfile(environmentFiles, root, id)
    if ('reason' in next || !next.profile) throw new Error('Profil fehlt')
    expect(next.profile.provider).toBe('claude-code')
    expect(await roles.allowed('inbox', root, next.profile)).toBe(false)
    const review = await roles.review(environmentFiles, root, 'inbox', () => true)
    if ('reason' in review) throw new Error('Prüfung fehlt')
    expect(review.value[0]).toMatchObject({
      before: { profile: { provider: 'mailbox' } },
      after: { profile: { provider: 'claude-code' } }
    })
    await roles.review(environmentFiles, root, 'inbox', () => true, {
      id,
      token: review.value[0]!.token,
      includeOpen: true
    })
    expect(await roles.allowed('inbox', root, next.profile)).toBe(true)
  })
  it('bindet die Zustimmung an den wirksamen Vorlagentext und alle Kontakte', async () => {
    const id = 'code-pruefer'
    let template = 'Lies die Unterlagen.'
    const roles = createRoleAuthority(
      jsonInbox(createAppData((...parts) => absolutePath(join(temp, 'data', ...parts)))),
      async () => template
    )
    await saveInboxProfile(environmentFiles, root, { kind: 'new', fields: { ...fields, provider: 'claude-code' } })
    const edit = await readAgentProfile(environmentFiles, root, id)
    if ('reason' in edit || !edit.profile) throw new Error('Profil fehlt')
    const pending = await roles.review(environmentFiles, root, 'inbox', () => true)
    if ('reason' in pending) throw new Error('Prüfung fehlt')
    await roles.review(environmentFiles, root, 'inbox', () => true, {
      id,
      token: pending.value[0]!.token,
      includeOpen: true
    })
    expect(await roles.allowed('inbox', root, edit.profile)).toBe(true)
    expect(
      await roles.allowed('inbox', root, { ...edit.profile, allowedTargets: ['human:owner', 'agent:other'] })
    ).toBe(false)
    template = 'Andere Arbeit'
    expect(await roles.allowed('inbox', root, edit.profile)).toBe(false)
  })

  it('legt ein V2-Postfach ohne Ausführung an und gibt dieselbe Vorschau wieder', async () => {
    const command = {
      kind: 'new',
      fields: { ...fields, provider: 'mailbox', activation: 'disabled', capabilities: ['review'] }
    }
    const preview = await previewInboxProfile(environmentFiles, root, command)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.markdown).toContain('schema_version: 2')
    expect(preview.markdown).toContain('activation: mailbox')
    expect(await saveInboxProfile(environmentFiles, root, command)).toEqual({ ok: true, id: 'code-pruefer' })
    expect(await readFile(profile, 'utf8')).toBe(preview.markdown)
    expect(await readAgentProfile(environmentFiles, root, 'code-pruefer')).toMatchObject({
      profile: { id: 'code-pruefer', activation: 'disabled', provider: 'mailbox', capabilities: ['review'] }
    })
  })

  it('bindet die Freigabe erweiterter Rechte an die aktuelle Fassung und alle Ziele', async () => {
    const create = { kind: 'new', fields: { ...fields, provider: 'claude-code', activation: 'manual' } }
    expect(await saveInboxProfile(environmentFiles, root, create)).toHaveProperty('ok')
    const before = await readAgentProfile(environmentFiles, root, 'code-pruefer')
    if ('reason' in before) throw new Error(before.reason)
    const update = {
      kind: 'edit',
      id: 'code-pruefer',
      version: before.version,
      fields: { ...create.fields, capabilityProfile: 'workspace', allowedTargets: ['human:owner', 'agent:architekt'] }
    }
    expect(await saveInboxProfile(environmentFiles, root, update)).toEqual({ reason: 'denied' })
    const review = await previewInboxProfile(environmentFiles, root, update)
    if ('reason' in review) throw new Error(review.reason)
    expect(review.approval).toBeTruthy()
    expect(
      await saveInboxProfile(environmentFiles, root, {
        ...update,
        approval: review.approval,
        fields: { ...update.fields, capabilityProfile: 'full' }
      })
    ).toEqual({ reason: 'denied' })
    expect(await saveInboxProfile(environmentFiles, root, { ...update, approval: review.approval })).toHaveProperty(
      'ok'
    )
    expect(await saveInboxProfile(environmentFiles, root, { ...update, approval: review.approval })).toEqual({
      reason: 'changed'
    })
  })

  it('schreibt `full` nur mit Freigabe; ohne sie bleibt die Datei unverändert (cli-aufrufe/41)', async () => {
    const create = { kind: 'new', fields: { ...fields, provider: 'claude-code', capabilityProfile: 'full' } }
    expect(await saveInboxProfile(environmentFiles, root, create)).toEqual({ reason: 'denied' })
    await expect(readFile(profile, 'utf8')).rejects.toThrow()
    expect(
      await saveInboxProfile(environmentFiles, root, {
        ...create,
        fields: { ...create.fields, capabilityProfile: 'read-only' }
      })
    ).toHaveProperty('ok')
    const before = await readFile(profile, 'utf8')
    const opened = await readAgentProfile(environmentFiles, root, 'code-pruefer')
    if ('reason' in opened) throw new Error(opened.reason)
    const update = { kind: 'edit', id: 'code-pruefer', version: opened.version, fields: create.fields }
    expect(await saveInboxProfile(environmentFiles, root, update)).toEqual({ reason: 'denied' })
    expect(await readFile(profile, 'utf8')).toBe(before)
  })

  it('ein Postfach bleibt nur lesend, auch wenn `full` ankommt (cli-aufrufe/41)', async () => {
    const command = { kind: 'new', fields: { ...fields, provider: 'mailbox', capabilityProfile: 'full' } }
    expect(await saveInboxProfile(environmentFiles, root, command)).toHaveProperty('ok')
    expect(await readFile(profile, 'utf8')).toContain('capability_profile: read-only')
  })

  it('legt ein Profil exklusiv an und liest die deklarierten Felder wieder', async () => {
    const saved = await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })
    expect(saved).toEqual({ ok: true, id: 'code-pruefer' })
    const loaded = await readAgentProfile(environmentFiles, root, 'code-pruefer')
    expect(loaded).toMatchObject({
      ok: true,
      profile: { ...fields, provider: 'claude-code', id: 'code-pruefer' }
    })
    expect(await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })).toEqual({ reason: 'exists' })
    expect(await readFile(profile, 'utf8')).toContain('capability_profile: read-only')
  })

  it('verlangt vor Änderung einer automatischen Rolle eine neue Freigabe', async () => {
    await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })
    const loaded = await readAgentProfile(environmentFiles, root, 'code-pruefer')
    if ('reason' in loaded) throw new Error(loaded.reason)
    const update = {
      kind: 'edit',
      id: 'code-pruefer',
      version: loaded.version,
      fields: { ...fields, body: 'Andere Aufgabe' }
    }
    expect(await saveInboxProfile(environmentFiles, root, update)).toEqual({ reason: 'denied' })
    expect(await previewInboxProfile(environmentFiles, root, update)).toMatchObject({ approval: expect.any(String) })
  })

  it('erhält fremde Felder und die Version, ohne ein externes Postfach zu aktivieren', async () => {
    await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })
    const current = (await readFile(profile, 'utf8'))
      .replace('schema_version: 1', 'schema_version: 2\nextra: unverändert\ncapabilities: [review]')
      .replace('provider: claude-code', 'provider: mailbox')
    await writeFile(profile, current)
    const opened = await readAgentProfile(environmentFiles, root, 'code-pruefer')
    expect(opened).toHaveProperty('version')
    if (!('version' in opened)) return
    const saved = await saveInboxProfile(environmentFiles, root, {
      kind: 'edit',
      id: 'code-pruefer',
      fields: { ...fields, name: 'Geändert' },
      version: opened.version
    })
    expect(saved).toEqual({ ok: true, id: 'code-pruefer' })
    expect(await readFile(profile, 'utf8')).toContain('extra: unverändert')
    expect(await readAgentProfile(environmentFiles, root, 'code-pruefer')).toMatchObject({
      profile: {
        name: 'Geändert',
        schemaVersion: 2,
        provider: 'mailbox',
        activation: 'disabled',
        capabilities: ['review']
      }
    })
  })

  it('überschreibt ein Profil einer unbekannten Version auch bei passender Dateiversion nicht', async () => {
    await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })
    const future = (await readFile(profile, 'utf8')).replace('schema_version: 1', 'schema_version: 88')
    await writeFile(profile, future)
    const opened = await readAgentProfile(environmentFiles, root, 'code-pruefer')
    expect(opened).toHaveProperty('version')
    if (!('version' in opened)) return
    const result = await saveInboxProfile(environmentFiles, root, {
      kind: 'edit',
      id: 'code-pruefer',
      fields,
      version: opened.version
    })
    expect(result).toHaveProperty('reason')
    expect(await readFile(profile, 'utf8')).toEqual(future)
  })

  it('behält beim Umbenennen die ID und lehnt einen veralteten Stand ab', async () => {
    await saveInboxProfile(environmentFiles, root, { kind: 'new', fields })
    const opened = await readAgentProfile(environmentFiles, root, 'code-pruefer')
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
    expect(await readAgentProfile(environmentFiles, root, 'code-pruefer')).toMatchObject({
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
    expect(await readAgentProfile(environmentFiles, root, 'code-pruefer')).toEqual({ reason: 'outside' })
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
