import { expect, it } from 'vitest'
import { invitationIn, safariAddress } from '@src/renderer/src/phone/pairing/invitation'

const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)', maxTouchPoints: 5 }
const ipad = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }
const mac = { ...ipad, maxTouchPoints: 0 }
const android = { userAgent: 'Mozilla/5.0 (Linux; Android 15)', maxTouchPoints: 5 }

it('fragt nur auf iPhone und iPad, bevor der Code eingelöst wird', () => {
  expect(invitationIn('#123456', iphone)).toEqual({ code: '123456', ask: true })
  expect(invitationIn('#123456', ipad).ask).toBe(true)
  expect(invitationIn('#123456', mac).ask).toBe(false)
  expect(invitationIn('#123456', android).ask).toBe(false)
})

it('fragt in Safari nicht noch einmal', () => {
  const hash = new URL(safariAddress('192.168.0.2:47831', '123456')).hash
  expect(invitationIn(hash, iphone)).toEqual({ code: '123456', ask: false })
})

it('nimmt nur sechs Ziffern als Code', () => {
  for (const hash of ['', '#', '#12345', '#1234567', '#abcdef', '#123456-chrome'])
    expect(invitationIn(hash, iphone)).toEqual({ code: '', ask: false })
})
