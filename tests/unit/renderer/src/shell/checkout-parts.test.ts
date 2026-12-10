import { describe, expect, it } from 'vitest'
import { checkoutParts } from '../../../../../src/renderer/src/shell/checkout-parts'
import type { CheckoutStatus } from '../../../../../src/shared/git/checkout-status'
import { messagesFor } from '../../../../../src/shared/i18n'

const de = messagesFor('de').environment.view.checkout
const en = messagesFor('en').environment.view.checkout
const clean: CheckoutStatus = { changes: 0, conflicts: 0, ahead: null, behind: null, operation: null }
const shown = (status: Partial<CheckoutStatus>, texts = de) =>
  checkoutParts({ ...clean, ...status }, texts).map(({ kind, text, title }) =>
    title ? `${kind}:${text}|${title}` : `${kind}:${text}`
  )

describe('checkoutParts', () => {
  it('sauber, auch mit Upstream ohne Abstand', () => {
    expect(shown({})).toEqual(['clean:sauber'])
    expect(shown({ ahead: 0, behind: 0 })).toEqual(['clean:sauber'])
    expect(shown({}, en)).toEqual(['clean:clean'])
  })

  it('Änderungen in Einzahl und Mehrzahl', () => {
    expect(shown({ changes: 1 })).toEqual(['changes:1 Änderung'])
    expect(shown({ changes: 5 })).toEqual(['changes:5 Änderungen'])
    expect(shown({ changes: 5 }, en)).toEqual(['changes:5 changes'])
  })

  it('voraus und zurück als Pfeile, als Wort im Tooltip', () => {
    expect(shown({ ahead: 2, behind: 0 })).toEqual(['clean:sauber', 'ahead:↑2|2 voraus'])
    expect(shown({ changes: 1, ahead: 1, behind: 3 })).toEqual([
      'changes:1 Änderung',
      'ahead:↑1|1 voraus',
      'behind:↓3|3 zurück'
    ])
  })

  it('Konflikte statt „sauber“, laufende Operation zuerst', () => {
    expect(shown({ conflicts: 2, operation: 'rebase' })).toEqual(['operation:Rebase läuft', 'conflicts:2 Konflikte'])
    expect(shown({ conflicts: 1, changes: 3, operation: 'merge' }, en)).toEqual([
      'operation:Merge in progress',
      'conflicts:1 conflict',
      'changes:3 changes'
    ])
  })
})
