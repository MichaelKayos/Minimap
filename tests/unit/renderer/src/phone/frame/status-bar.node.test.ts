import { expect, it } from 'vitest'
import { leastTop } from '@src/renderer/src/phone/frame/status-bar'

it.each([
  ['iPhone, die Seite liegt unter der Statusleiste', { width: 402, height: 874, screen: 874 }, 62],
  ['iPhone 14, niedrigere Leiste neben der Kamera', { width: 390, height: 844, screen: 844 }, 47],
  ['unbekanntes neues iPhone', { width: 440, height: 990, screen: 990 }, 62],
  ['iPhone, die Seite beginnt darunter: nur der Verlauf', { width: 402, height: 812, screen: 874 }, 16],
  ['iPhone mit Home-Taste', { width: 375, height: 667, screen: 667 }, 20],
  ['iPhone quer', { width: 874, height: 402, screen: 874 }, 0],
  ['iPad quer', { width: 1180, height: 820, screen: 1180 }, 16]
])('%s', (_name, page, least) => expect(leastTop(page)).toBe(least))
