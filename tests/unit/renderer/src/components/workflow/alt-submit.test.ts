import { describe, expect, it } from 'vitest'
import { createAltSubmit } from '../../../../../../src/renderer/src/components/workflow/alt-submit'

describe('createAltSubmit', () => {
  it('merkt Alt vom Klick und gibt es einmal her', () => {
    const alt = createAltSubmit()
    alt.mark({ altKey: true })
    expect(alt.take()).toBe(true)
    expect(alt.take()).toBe(false)
  })

  it('merkt einen Klick ohne Alt als nein, und der letzte Klick gilt', () => {
    const alt = createAltSubmit()
    alt.mark({ altKey: true })
    alt.mark({ altKey: false })
    expect(alt.take()).toBe(false)
  })

  it('ist ohne Klick (Strg+Enter) nein', () => {
    expect(createAltSubmit().take()).toBe(false)
  })
})
