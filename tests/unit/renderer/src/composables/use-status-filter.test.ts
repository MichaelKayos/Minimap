import { computed, nextTick, shallowRef } from 'vue'
import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import type { Session } from '../../../../../src/shared/session'
import { useStatusFilter } from '../../../../../src/renderer/src/composables/use-status-filter'
import { statusCounts } from '../../../../../src/renderer/src/sessions/status-filter'

const review = session({ id: 'a', status: 'needs-you', location: 'background' })
const busy = session({ id: 'b', status: 'running', location: 'background' })
const idle = session({ id: 'c', status: 'free', location: 'terminal' })

describe('useStatusFilter', () => {
  function setup(initial: Session[]) {
    const sessions = shallowRef(initial)
    const counts = computed(() => statusCounts(sessions.value, sessions.value))
    return { filter: useStatusFilter(() => counts.value), sessions }
  }

  it('Klick, zweiter Klick, „Alle zeigen“ sagt, welcher Filter es war', () => {
    const { filter } = setup([review, busy])
    filter.toggle('needs-you')
    expect(filter.filter.value).toBe('needs-you')
    expect(filter.filteredOut(busy)).toBe(true)
    expect(filter.filteredOut(review)).toBe(false)
    filter.toggle('needs-you')
    expect(filter.filter.value).toBeUndefined()
    filter.toggle('running')
    expect(filter.clear()).toBe('running')
    expect(filter.filter.value).toBeUndefined()
    expect(filter.clear()).toBeUndefined()
  })

  it('hebt sich auf, sobald keine Session mehr den Status hat, sonst bleibt er', async () => {
    const { filter, sessions } = setup([review, busy])
    filter.toggle('needs-you')
    sessions.value = [review, busy, idle]
    await nextTick()
    expect(filter.filter.value).toBe('needs-you')
    sessions.value = [busy, idle]
    await nextTick()
    expect(filter.filter.value).toBeUndefined()
  })
})
