import { expect, it } from 'vitest'
import { fitted } from '@src/renderer/src/phone/composer/shrink-image'

it.each([
  ['ein Foto im Querformat', { width: 4032, height: 3024 }, { width: 2000, height: 1500 }],
  ['ein hohes Bildschirmfoto', { width: 1206, height: 2622 }, { width: 920, height: 2000 }],
  ['ein kleines bleibt, wie es ist', { width: 300, height: 200 }, { width: 300, height: 200 }],
  ['ein Strich', { width: 9000, height: 1 }, { width: 2000, height: 1 }]
])('%s', (_name, size, result) => expect(fitted(size, 2000)).toEqual(result))
