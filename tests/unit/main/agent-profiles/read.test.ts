import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { readAgentProfile } from '@src/main/agent-profiles'
import { readProfile } from '@src/shared/agent-profiles/read'
import { agentProfileFile, profileOpenResultSchema } from '@src/shared/agent-profiles/files'
import { profileIdSchema } from '@src/shared/agent-profiles/model'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import * as v from 'valibot'

// Agentenprofile gehören zum Kern (erweiterungen/08, Entscheidung des Nutzers): Workflows und Autopilot lesen sie
// auch ohne Inbox. Ordner, Format und Antwort bleiben, wie sie unter der Inbox waren.
const reviewer = [
  '---',
  'schema_version: 1',
  'id: reviewer',
  'name: Prüfung',
  'activation: addressed',
  'allowed_targets: [human:owner]',
  'capability_profile: read-only',
  '---',
  'Prüft Änderungen.',
  ''
].join('\n')

describe('Agentenprofile im Kern', () => {
  let temp: string
  let root: AbsolutePath

  beforeEach(async () => {
    temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-agent-profiles-')))
    root = absolutePath(join(temp, 'project'))
    await mkdir(join(root, '.minimap', 'agents'), { recursive: true })
  })

  afterEach(async () => {
    await rm(temp, { recursive: true, force: true })
  })

  it('liest ein Profil aus .minimap/agents mit Version, wie es der Kanal liefert', async () => {
    await writeFile(join(root, '.minimap', 'agents', 'reviewer.md'), reviewer)
    const read = await readAgentProfile(environmentFiles, root, 'reviewer')
    expect(read).toMatchObject({ ok: true, profile: { id: 'reviewer', name: 'Prüfung', activation: 'addressed' } })
    expect(v.is(profileOpenResultSchema, read)).toBe(true)
  })

  it('ohne passendes Profil: geöffnet ohne `profile`; fehlt die Datei oder ist die ID ungültig, ein Grund', async () => {
    await writeFile(join(root, '.minimap', 'agents', 'reviewer.md'), reviewer.replace('id: reviewer', 'id: other'))
    expect(await readAgentProfile(environmentFiles, root, 'reviewer')).not.toHaveProperty('profile')
    expect(await readAgentProfile(environmentFiles, root, 'missing')).toEqual({ reason: 'missing' })
    expect(await readAgentProfile(environmentFiles, root, '../reviewer')).toEqual({ reason: 'invalid-fields' })
  })

  it('liest den alten Profilnamen `edit` als `workspace`, in Version 1 und 2 (cli-aufrufe/28, Q10)', () => {
    const old = reviewer.replace('capability_profile: read-only', 'capability_profile: edit')
    expect(readProfile(old)).toMatchObject({ id: 'reviewer', capabilityProfile: 'workspace' })
    const second = old.replace('schema_version: 1', 'schema_version: 2\nprovider: claude-code')
    expect(readProfile(second)).toMatchObject({ id: 'reviewer', capabilityProfile: 'workspace' })
  })

  it('Pfad, ID und Lesen des Formats kommen aus dem Kern', () => {
    expect(agentProfileFile('reviewer')).toBe('.minimap/agents/reviewer.md')
    expect(v.is(profileIdSchema, 'code-pruefer')).toBe(true)
    expect(v.is(profileIdSchema, 'Code Prüfer')).toBe(false)
    expect(readProfile(reviewer)).toMatchObject({ id: 'reviewer', body: 'Prüft Änderungen.' })
    expect(readProfile('kein Frontmatter')).toEqual({ reason: 'invalid-frontmatter' })
  })
})
