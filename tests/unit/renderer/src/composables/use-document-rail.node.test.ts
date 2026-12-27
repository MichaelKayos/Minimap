import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useDocumentRail } from '@src/renderer/src/composables/use-document-rail'

function setup(options: { available?: boolean } = {}) {
  const reading = ref(true)
  const rail = useDocumentRail({ reading: () => reading.value, available: () => options.available ?? true })
  return { rail, reading }
}

describe('useDocumentRail: Stand der Leiste neben dem Dokument (infrastructure/27)', () => {
  it('folgt Messen, Umschalten und Schließen', () => {
    const { rail } = setup()
    rail.measured(true, true)
    expect(rail.expanded.value).toBe(true)
    rail.toggle()
    expect(rail.railOpen.value).toBe(false)
    rail.measured(true, true)
    expect(rail.railOpen.value).toBe(false)
    rail.toggle(true)
    expect(rail.reviewOpen.value).toBe(true)
    rail.closeRail()
    expect(rail.railOpen.value).toBe(false)
  })

  it('Wahl und Darüberliegen lassen sich von außen setzen', () => {
    const { rail, reading } = setup({ available: false })
    rail.overlay.value = true
    expect(rail.railOpen.value).toBe(false)
    rail.review.value = true
    expect(rail.reviewOpen.value).toBe(true)
    reading.value = false
    expect(rail.railOpen.value).toBe(false)
  })
})
