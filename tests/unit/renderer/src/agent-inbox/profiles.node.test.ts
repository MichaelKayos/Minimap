import { describe, expect, it } from 'vitest'
import { preparedFields, profileCommand, requestedFields } from '@src/renderer/src/agent-inbox/profiles'
import { editableProfile } from '@src/shared/agent-inbox/profile-fields'
import { useInboxProfileMessages } from '@src/renderer/src/composables/use-inbox-profile-messages'
import type { InboxGrant } from '@src/shared/agent-inbox/access'

const presets = () => useInboxProfileMessages().value.inboxProfile.presets

describe('Profil anlegen: Felder und Befehl (infrastructure/27)', () => {
  it('ein angefragtes Postfach ist aus und schreibt nur an den Menschen', () => {
    const requested = { actor: 'agent:post', name: 'Post', capabilities: ['lesen'] } as NonNullable<
      InboxGrant['requested']
    >
    expect(requestedFields(requested)).toMatchObject({
      name: 'Post',
      provider: 'mailbox',
      activation: 'disabled',
      capabilities: ['lesen'],
      allowedTargets: ['human:owner']
    })
  })

  it('ohne Name und Vorlage geht es nicht weiter; mit Name bleibt alles, wie es ist', () => {
    expect(preparedFields(editableProfile(), '', presets())).toBeUndefined()
    const named = { ...editableProfile(), name: ' Planer ' }
    expect(preparedFields(named, '', presets())).toEqual(named)
  })

  it('eine Vorlage füllt Name, Beschreibung, Anweisung, Fähigkeiten und Rechte; ein eigener Name bleibt', () => {
    const [label, prompt] = presets().implementation
    expect(preparedFields(editableProfile(), 'implementation', presets())).toMatchObject({
      name: label,
      description: label,
      body: prompt,
      capabilities: ['implementer', 'implementation'],
      capabilityProfile: 'workspace'
    })
    expect(preparedFields({ ...editableProfile(), name: 'Bau' }, 'review', presets())).toMatchObject({
      name: 'Bau',
      capabilityProfile: 'read-only'
    })
  })

  it('ein externes Postfach bleibt aus, liest nur und hat keine Anweisung, auch mit Vorlage', () => {
    const mailbox = { ...editableProfile(), name: 'Post', provider: 'mailbox' as const }
    expect(preparedFields(mailbox, 'implementation', presets())).toMatchObject({
      activation: 'disabled',
      capabilityProfile: 'read-only',
      body: ''
    })
  })

  it('der Befehl legt an oder ändert, mit Kopie der Felder; in der Liste oder ohne Namen keiner', () => {
    const fields = { ...editableProfile(), name: 'Planer' }
    expect(profileCommand({ kind: 'list' }, fields, undefined)).toBeUndefined()
    expect(profileCommand({ kind: 'new' }, { ...fields, name: ' ' }, undefined)).toBeUndefined()
    const edit = profileCommand({ kind: 'edit', id: 'planer', version: 'v1' }, fields, undefined)
    expect(edit).toEqual({ kind: 'edit', id: 'planer', version: 'v1', fields })
    expect(edit?.fields).not.toBe(fields)
    expect(profileCommand({ kind: 'new' }, fields, 'agent:post')).toMatchObject({ kind: 'new', id: 'post' })
  })
})
