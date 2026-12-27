import { describe, expect, it } from 'vitest'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { memoryAppData } from '@tests/fakes/app-data'
import { memorySettings } from '@tests/fakes/settings-store'

describe.each([
  { name: 'JSON', open: () => jsonSettings(memoryAppData().appData) },
  { name: 'Speicherersatz', open: memorySettings }
])('$name', ({ open }) => {
  it('ändert und entfernt einzelne Werte ohne benachbarte Einstellungen zu ersetzen', async () => {
    const store = open()
    expect(await store.save({ key: 'language', value: 'de' })).toBeUndefined()
    expect(await store.save({ key: 'workflowTicketSession', value: true })).toBeUndefined()
    expect(await store.save({ key: 'workflowTicketSession', value: undefined })).toBeUndefined()
    const result = store.load()
    if ('reason' in result) throw Error(result.reason)
    expect(result.values.language).toBe('de')
    expect(result.values.workflowTicketSession).toBeUndefined()
  })
})
