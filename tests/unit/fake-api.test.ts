import { describe, expect, it } from 'vitest'
import { contract } from '../../src/shared/contract'
import { remoteFailure } from '../../src/shared/failure'
import { createFakeApi } from './fake-api'

describe('FakeApi.answer (technik/171)', () => {
  it('beantwortet eine Anfrage über den Vertrag; die Funktion der API zählt den Aufruf', async () => {
    const api = createFakeApi()
    api.answer(contract.app.environment, () => ({ name: 'Polarstern', path: '/p/Polarstern' }))

    expect(await api.app.environment()).toEqual({ name: 'Polarstern', path: '/p/Polarstern' })
    expect(api.app.environment).toHaveBeenCalledOnce()
  })

  it('lehnt die Anfrage ab, wenn die Antwort nicht zum Schema passt', async () => {
    const api = createFakeApi()
    api.answer(contract.app.environment, () => ({ name: 'Polarstern' }) as never)

    const rejected: unknown = await api.app.environment().catch((error: unknown) => error)
    expect(remoteFailure(rejected)?.message).toContain('Ergebnis app.environment passt nicht zum Vertrag: path')
  })
})
