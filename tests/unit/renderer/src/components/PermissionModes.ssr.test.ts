import { describe, expect, it } from 'vitest'
import PermissionModes from '../../../../../src/renderer/src/components/PermissionModes.vue'
import { renderHtml } from './render.testutil'

const options = [
  { value: '' as const, label: 'Standard' },
  { value: 'plan' as const, label: 'Nur planen' },
  { value: 'bypassPermissions' as const, label: 'Alles erlauben', warning: '– Vorsicht', explanation: 'Fragt nie.' }
]

describe('PermissionModes', () => {
  it('kreuzt die gewählte Stufe an und färbt „Alles erlauben“', async () => {
    const html = await renderHtml(PermissionModes, { modelValue: 'plan', options })
    expect(html).toContain('<input type="radio" name="permission-mode" value="">')
    expect(html).toContain('<input checked type="radio" name="permission-mode" value="plan">')
    expect(html).toContain(
      '<label class="danger">\n<input type="radio" name="permission-mode" value="bypassPermissions">\n<span class="mode">\n' +
        '<span class="mode-name">Alles erlauben <code>bypassPermissions</code>\n<span>– Vorsicht</span>\n</span>\n' +
        '<small class="mode-explanation">Fragt nie.</small>\n</span>\n</label>'
    )
  })
})
