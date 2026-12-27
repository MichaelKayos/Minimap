import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useInboxProfileMessages } from '@src/renderer/src/composables/use-inbox-profile-messages'
import { useInboxProfileEditor, type ProfileServices } from '@src/renderer/src/composables/use-inbox-profile-editor'
import type { InboxGrant } from '@src/shared/agent-inbox/access'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import type { InboxProfileOpenResult, InboxProfilePreview } from '@src/shared/agent-inbox/profile-edit'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const approval = 'a'.repeat(64)
const profile: AgentProfile = {
  id: 'tester',
  name: 'Tester',
  provider: 'claude-code',
  description: 'Prüft Änderungen',
  body: 'Nur prüfen',
  activation: 'manual',
  capabilityProfile: 'workspace',
  allowedTargets: ['human:owner'],
  model: 'default',
  effort: 'default',
  maxConcurrentRuns: 1
}

type Inputs = Parameters<typeof useInboxProfileEditor>[0]

function setup(inputs: Inputs = { initial: 'new' }) {
  const services = {
    open: vi.fn(async (): Promise<InboxProfileOpenResult> => ({ ok: true, version: 'v1', profile })),
    preview: vi.fn(async (): Promise<InboxProfilePreview> => ({ ok: true, id: 'bau', markdown: '---' })),
    save: vi.fn(async () => ({ ok: true as const, id: 'bau' })),
    marks: vi.fn(() => ({ alt: { symbol: '◆', accent: 'neutral' } }) as ReturnType<ProfileServices['marks']>),
    rememberMarks: vi.fn(),
    close: vi.fn(),
    focus: vi.fn(async () => undefined)
  }
  const editor = useInboxProfileEditor(inputs, services as unknown as ProfileServices)
  return { editor, services }
}

describe('useInboxProfileEditor: Agentenprofile anlegen und bearbeiten (infrastructure/24)', () => {
  it('füllt die Felder aus einer Vorlage und geht vom ersten Schritt zu den Feldern', async () => {
    const { editor, services } = setup()
    expect(editor.prep.value).toBe(true)
    expect(editor.canContinue.value).toBe(false)
    editor.preset.value = 'review'
    await editor.save()
    const [label, prompt] = useInboxProfileMessages().value.inboxProfile.presets.review
    expect(editor.fields.value).toMatchObject({ name: label, description: label, body: prompt })
    expect(editor.prep.value).toBe(false)
    expect(services.focus).toHaveBeenCalled()
    expect(services.save).not.toHaveBeenCalled()
  })

  it('isoliert ein externes Postfach: aus, nur lesen, ohne Anweisungen', async () => {
    const { editor } = setup()
    editor.fields.value.name = 'Post'
    editor.fields.value.provider = 'mailbox'
    editor.fields.value.body = 'Text'
    await editor.save()
    expect(editor.fields.value).toMatchObject({ activation: 'disabled', capabilityProfile: 'read-only', body: '' })
  })

  it('fragt erst nach den Rechten, wenn die Vorschau eine Freigabe braucht, und speichert dann mit ihr', async () => {
    const { editor, services } = setup()
    editor.fields.value.name = 'Bau'
    await editor.save()
    services.preview.mockResolvedValueOnce({ ok: true, id: 'bau', markdown: '---', approval })
    await editor.save()
    expect(editor.review.value).toBe(true)
    expect(services.save).not.toHaveBeenCalled()
    expect(editor.busy.value).toBe(false)
    await editor.save()
    expect(services.save).toHaveBeenCalledWith(expect.objectContaining({ kind: 'new', approval }))
    expect(services.rememberMarks).toHaveBeenCalledWith(
      expect.objectContaining({ alt: expect.anything(), bau: expect.anything() })
    )
    expect(services.close).toHaveBeenCalled()
  })

  it('verwirft eine Vorschau, wenn sich die Felder währenddessen ändern', async () => {
    const { editor, services } = setup()
    editor.fields.value.name = 'Bau'
    await editor.save()
    const answer = deferred<InboxProfilePreview>()
    services.preview.mockReturnValueOnce(answer.promise)
    editor.setPreviewOpen(true)
    editor.fields.value.description = 'Neu'
    answer.resolve({ ok: true, id: 'bau', markdown: 'alt' })
    await answer.promise
    await nextTick()
    expect(editor.preview.value).toBeUndefined()
    editor.dispose()
  })

  it('zeigt eine Ablehnung beim Speichern, nimmt die Rückfrage zurück und gibt frei', async () => {
    const { editor, services } = setup({ initial: 'list' })
    await editor.editProfile('tester')
    services.save.mockResolvedValueOnce({ reason: 'changed' } as never)
    await editor.save()
    expect(editor.error.value).toBe('changed')
    expect(editor.review.value).toBe(false)
    expect(editor.busy.value).toBe(false)
    expect(services.close).not.toHaveBeenCalled()
  })

  it('kehrt nach dem Speichern aus der Liste dorthin zurück, statt zu schließen', async () => {
    const { editor, services } = setup({ initial: 'list' })
    await editor.editProfile('tester')
    expect(editor.dialog.value).toEqual({ kind: 'edit', id: 'tester', version: 'v1' })
    await editor.save()
    expect(services.save).toHaveBeenCalledWith(expect.objectContaining({ kind: 'edit', id: 'tester', version: 'v1' }))
    expect(editor.dialog.value).toEqual({ kind: 'list' })
    expect(services.close).not.toHaveBeenCalled()
  })

  it('zeigt einen Fehler beim Öffnen und bleibt in der Liste', async () => {
    const { editor, services } = setup({ initial: 'list' })
    services.open.mockResolvedValueOnce({ reason: 'missing' as const })
    await editor.editProfile('tester')
    expect(editor.error.value).toBe('missing')
    expect(editor.dialog.value).toEqual({ kind: 'list' })
  })

  it('übernimmt Name und Rechte eines angefragten Postfachs und speichert unter dessen ID', async () => {
    const grant = {
      requested: { actor: 'agent:extern', name: 'Extern', capabilities: [] }
    } as unknown as InboxGrant
    const { editor, services } = setup({ initial: 'new', grant })
    expect(editor.prep.value).toBe(false)
    expect(editor.fields.value).toMatchObject({ name: 'Extern', provider: 'mailbox', activation: 'disabled' })
    await editor.save()
    expect(services.save).toHaveBeenCalledWith(expect.objectContaining({ id: 'extern' }))
  })

  it('bricht erst die Rückfrage ab, dann den Dialog', async () => {
    const { editor, services } = setup()
    editor.fields.value.name = 'Bau'
    await editor.save()
    services.preview.mockResolvedValueOnce({ ok: true, id: 'bau', markdown: '---', approval })
    await editor.save()
    editor.cancel()
    expect(editor.review.value).toBe(false)
    expect(services.close).not.toHaveBeenCalled()
    editor.cancel()
    expect(services.close).toHaveBeenCalled()
  })

  describe('Bestätigung von `full` beim Speichern (cli-aufrufe/41)', () => {
    async function withFull(inputs: Inputs = { initial: 'new' }) {
      const made = setup(inputs)
      made.editor.fields.value.name = 'Bau'
      await made.editor.save()
      made.editor.fields.value.capabilityProfile = 'full'
      return made
    }

    it('fragt vor dem Speichern nach; ohne „Bestätigen“ schreibt nichts, auch nicht ein zweites „Speichern“', async () => {
      const { editor, services } = await withFull()
      await editor.save()
      expect(editor.fullPending.value).toBe(true)
      await editor.save()
      expect(services.preview).not.toHaveBeenCalled()
      expect(services.save).not.toHaveBeenCalled()
      await editor.confirmFull()
      expect(editor.fullPending.value).toBe(false)
      expect(services.save).toHaveBeenCalledWith(
        expect.objectContaining({ fields: expect.objectContaining({ capabilityProfile: 'full' }) })
      )
    })

    it('nach „Bestätigen“ folgt die Freigabe der Rechte, ohne erneut nach `full` zu fragen', async () => {
      const { editor, services } = await withFull()
      services.preview.mockResolvedValueOnce({ ok: true, id: 'bau', markdown: '---', approval })
      await editor.save()
      await editor.confirmFull()
      expect(editor.review.value).toBe(true)
      await editor.save()
      expect(editor.fullPending.value).toBe(false)
      expect(services.save).toHaveBeenCalledWith(expect.objectContaining({ approval }))
    })

    it('fragt auch beim erneuten Speichern eines Profils, das schon `full` hat', async () => {
      const { editor, services } = setup({ initial: 'list' })
      services.open.mockResolvedValueOnce({
        ok: true,
        version: 'v1',
        profile: { ...profile, capabilityProfile: 'full' }
      })
      await editor.editProfile('tester')
      await editor.save()
      expect(editor.fullPending.value).toBe(true)
      expect(services.save).not.toHaveBeenCalled()
    })

    it('„Abbrechen“ und jede Änderung an den Feldern lassen die Datei unberührt', async () => {
      const { editor, services } = await withFull()
      await editor.save()
      editor.cancel()
      expect(editor.fullPending.value).toBe(false)
      expect(services.close).not.toHaveBeenCalled()
      await editor.save()
      editor.fields.value.description = 'Neu'
      expect(editor.fullPending.value).toBe(false)
      await editor.confirmFull()
      expect(services.save).not.toHaveBeenCalled()
    })

    it('ein Postfach fragt nicht: es bleibt immer nur lesend', async () => {
      const { editor, services } = await withFull()
      editor.fields.value.provider = 'mailbox'
      await editor.save()
      expect(editor.fullPending.value).toBe(false)
      expect(services.save).toHaveBeenCalled()
    })

    it('ohne `full` speichert es ohne diese Frage', async () => {
      const { editor, services } = await withFull()
      editor.fields.value.capabilityProfile = 'workspace'
      await editor.save()
      expect(editor.fullPending.value).toBe(false)
      expect(services.save).toHaveBeenCalled()
    })
  })
})
