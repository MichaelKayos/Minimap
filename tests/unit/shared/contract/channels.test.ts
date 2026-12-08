import { describe, expect, it } from 'vitest'
import { contract } from '../../../../src/shared/contract/index'
import { leaveRequested } from '../../../../src/shared/contract/app'

const channels = [...Object.values(contract).flatMap((section) => Object.values(section)), leaveRequested].map((entry) => entry.channel)

describe('Kanalnamen im Vertrag (A7)', () => {
  it('jeder Name hat die Form bereich.eintrag, beide in kebab-case', () => {
    expect(channels.length).toBeGreaterThan(50)
    expect(channels.filter((channel) => !/^[a-z]+(-[a-z]+)*(\.[a-z0-9-]+)+$/.test(channel))).toEqual([])
  })

  it('kein Name kommt zweimal vor', () => {
    expect(channels.filter((channel, index) => channels.indexOf(channel) !== index)).toEqual([])
  })
})
