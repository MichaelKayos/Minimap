import { describe, expect, it } from 'vitest'
import { evidenceText, previewImages, publicAddress } from '@src/renderer/src/sessions/native-preview'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'

describe('publicAddress: lokale Adresse ohne Suche und Anker', () => {
  it('kürzt Suche und Anker und lässt fremde Adressen weg', () => {
    expect(publicAddress('http://localhost:3000/plan?token=geheim#oben')).toBe('http://localhost:3000/plan')
    expect(publicAddress('https://example.com/')).toBeUndefined()
    expect(publicAddress(undefined)).toBeUndefined()
  })
})

describe('previewImages: Bilder im Entwurf', () => {
  const capabilities = {
    features: { attachments: 'confirmed' },
    models: [{ id: 'sehend', images: true }, { id: 'blind' }]
  } as unknown as NativeCapabilities

  it('nur mit bestätigten Anhängen und einem Modell, das Bilder annimmt', () => {
    expect(previewImages(capabilities, 'sehend')).toBe(true)
    expect(previewImages(capabilities, 'blind')).toBe(false)
    expect(previewImages(undefined, 'sehend')).toBe(false)
  })
})

describe('evidenceText: Belege für den Entwurf', () => {
  it('setzt die Rückmeldung vor die Belege und lässt eine leere weg', () => {
    const data = { url: 'http://localhost:3000/', viewport: undefined, selection: undefined, output: undefined }
    expect(evidenceText(' Knopf fehlt ', 'Belege', data)).toBe(
      'Knopf fehlt\n\nBelege\n> {"url":"http://localhost:3000/"}'
    )
    expect(evidenceText('', 'Belege', data)).toBe('Belege\n> {"url":"http://localhost:3000/"}')
  })
})
