import { it, expect, vi } from 'vitest'
import { coreFields } from '@src/main/ipc/plugins/core-fields'

it('liest nur die benannten Ports einschließlich verschachtelter Bündel', () => {
  const hidden = vi.fn()
  const source = {
    ports: {
      needed: vi.fn(),
      get sibling() {
        return hidden()
      }
    },
    get secret() {
      return hidden()
    }
  }
  const one = coreFields(source, { ports: { needed: true } })
  const two = coreFields(source, { ports: { sibling: true } })
  expect(Object.keys(one)).toEqual(['ports'])
  expect(Object.keys(one.ports)).toEqual(['needed'])
  expect(Object.keys(two.ports)).toEqual(['sibling'])
  expect(one.ports.needed).toBe(source.ports.needed)
  expect(hidden).not.toHaveBeenCalled()
  void two.ports.sibling
  expect(hidden).toHaveBeenCalledOnce()
  source.ports.needed = vi.fn()
  expect(one.ports.needed).toBe(source.ports.needed)
  expect(Reflect.set(one.ports, 'sibling', null)).toBe(false)
  expect(coreFields(source)).toEqual({})
})

it('erfindet keine fehlenden optionalen oder geerbten Dienste', () => {
  class Service {
    inherited() {
      return 'fremd'
    }
  }
  expect(coreFields(new Service(), { inherited: true, absent: true })).toEqual({})
  expect(coreFields({ port: undefined }, { port: { read: true } })).toEqual({ port: undefined })
})
