// Ticket 55, Q89: Datenmodell als Baustein im App-Rahmen ohne Gast. Beziehung und beide Schlüssel stehen als Text in
// einem per Tastatur erreichbaren Bereich, ein ungültiger oder belegter Name sperrt das Senden, und die SQL-Vorschau
// ist nur Text: Nichts verbindet sich mit einer Datenbank.
import database from '@fixtures/agent-driven-interactions/quick/database.json'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const fetchSpy = vi.fn()

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('fetch', fetchSpy)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  fetchSpy.mockReset()
})

function databaseItem(
  values?: ComposeValues,
  content: Parameters<typeof quickFrameOf>[0] = database.example.content
): FrameItem {
  const frame = quickFrameOf(content)!
  return {
    interactionId: 'i-database',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'database',
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}

function mountFrame(item: FrameItem) {
  const fake = createFakeApi()
  let values: ComposeValues = { ...item.values }
  fake.answer(interactions.open, () => ({ local: true }))
  fake.answer(interactions.select, (input) => {
    if ('leafId' in input) values = { ...values, [input.leafId]: input.value }
    return { ...item, values, shownHere: true }
  })
  const mounted = mountWithApp(InteractionFrame, { props: { item }, attach: true, api: fake })
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: { ...item, values } })
  }
  return { ...mounted, sync }
}

type Mounted = ReturnType<typeof mountFrame>
const sendDisabled = (wrapper: Mounted['wrapper']) =>
  wrapper.get('[data-test="send"]').attributes('disabled') !== undefined

describe('Baustein database im App-Rahmen', () => {
  it('zeigt Beziehung und beide Schlüssel als Text in einem fokussierbaren Bereich, ohne Vorauswahl', async () => {
    const { wrapper, api: fake } = mountFrame(databaseItem())
    await flushPromises()
    expect(wrapper.get('.frame-surface').attributes('aria-label')).toBe('Datenmodell')
    const schema = wrapper.get('[data-test="database-schema"]')
    const region = schema.get('[role="region"]')
    expect(region.attributes('tabindex')).toBe('0')
    const rows = schema.findAll('tbody tr').map((row) => row.text())
    expect(rows[0]).toContain('id · Primärschlüssel')
    expect(rows[0]).toContain('1 : n import_rows')
    expect(rows[1]).toContain('Fremdschlüssel → imports.id')
    expect(rows[1]).toContain('n : 1 imports')
    expect(schema.findAll('tbody button')).toHaveLength(0)
    expect(wrapper.get('[data-field="column"] label').text()).toBe('Neue Spalte in imports')
    expect(wrapper.findAll('[data-test="database-type"] input:checked')).toHaveLength(0)
    expect(wrapper.findAll('[data-test="database-required"] input:checked')).toHaveLength(0)
    expect(wrapper.find('[data-test="database-sql"]').exists()).toBe(false)
    expect(sendDisabled(wrapper)).toBe(true)
    expect(fake.interactions.select).not.toHaveBeenCalled()
  })

  it('sperrt die Übernahme bei ungültigem oder belegtem Namen und nennt den Zustand als Wort', async () => {
    const { wrapper, sync } = mountFrame(databaseItem({ type: 'TEXT', required: 'required' }))
    await flushPromises()
    for (const [name, word] of [
      ['1st', 'Ungültig'],
      ['id', 'Belegt']
    ] as const) {
      await wrapper.get('[data-field="column"] input').setValue(name)
      await sync()
      expect(wrapper.get('[data-test="database-column-state"]').text()).toBe(word)
      expect(sendDisabled(wrapper)).toBe(true)
      expect(wrapper.find('[data-test="database-sql"]').exists()).toBe(false)
    }
    await wrapper.get('[data-field="column"] input').setValue('source_name')
    await sync()
    expect(wrapper.get('[data-test="database-column-state"]').text()).toBe('Frei')
    expect(sendDisabled(wrapper)).toBe(false)
  })

  it('zeigt für TEXT und INTEGER andere Vorschläge und nimmt beim Wechsel zu optional den Füllwert zurück', async () => {
    const { wrapper, api: fake, sync } = mountFrame(databaseItem({ column: 'source_name' }))
    await flushPromises()
    await wrapper.get('[data-test="database-type"] input[value="TEXT"]').setValue(true)
    await wrapper.get('[data-test="database-required"] input[value="required"]').setValue(true)
    await sync()
    expect(wrapper.get('[data-test="database-facts"]').text()).toMatch(/Bestehende Zeilen\s*1\.240\s*Füllwert\s*''/)
    const text = wrapper.get('[data-test="database-sql"] pre').text()
    expect(text).toContain(`UPDATE "imports" SET "source_name" = '' WHERE "source_name" IS NULL;`)
    expect(text).toContain('SET NOT NULL;')
    expect(wrapper.get('[data-test="database-sql-state"]').text()).toBe('Nicht ausgeführt')
    expect(wrapper.findAll('[data-test="database-sample"] tbody tr')).toHaveLength(3)

    await wrapper.get('[data-test="database-type"] input[value="INTEGER"]').setValue(true)
    await sync()
    expect(wrapper.get('[data-test="database-sql"] pre').text()).toContain('= 0 WHERE')
    await wrapper.get('[data-test="database-required"] input[value="optional"]').setValue(true)
    await sync()
    expect(wrapper.get('[data-test="database-sql"] pre').text()).toBe(
      'ALTER TABLE "imports" ADD COLUMN "source_name" INTEGER;'
    )
    expect(wrapper.get('[data-test="database-facts"]').text()).toContain('NULL')
    expect(wrapper.get('[data-test="draft"]').text()).toContain('Pflicht: Optional · Füllwert: NULL')

    await wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(fake.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'send',
        values: { column: 'source_name', type: 'INTEGER', required: 'optional' }
      })
    )
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('legt die Spalte mit Angaben des Agenten in die Zieltabelle und sperrt deren belegte Namen', async () => {
    const content = { ...database.declared.content, targetTableId: 'rows' }
    const { wrapper, sync } = mountFrame(databaseItem({ type: 'TEXT', required: 'optional' }, content))
    await flushPromises()
    expect(wrapper.get('[data-field="column"] label').text()).toBe('Neue Spalte in import_rows')
    const rows = wrapper.findAll('[data-test="database-schema"] tbody tr').map((row) => row.text())
    expect(rows[1]).toContain('import_id · Fremdschlüssel → imports.id')
    await wrapper.get('[data-field="column"] input').setValue('import_id')
    await sync()
    expect(wrapper.get('[data-test="database-column-state"]').text()).toBe('Belegt')
    expect(sendDisabled(wrapper)).toBe(true)
    await wrapper.get('[data-field="column"] input').setValue('created_at')
    await sync()
    expect(wrapper.get('[data-test="database-column-state"]').text()).toBe('Frei')
    expect(wrapper.get('[data-test="database-sql"] pre').text()).toBe(
      'ALTER TABLE "import_rows" ADD COLUMN "created_at" TEXT;'
    )
  })
})
