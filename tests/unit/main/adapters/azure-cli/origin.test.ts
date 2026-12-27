import { expect, it, vi } from 'vitest'
import { originUrl } from '@src/main/adapters/azure-cli/origin'

it('nennt die erste Adresse von origin, sonst keine (azure-devops/02)', async () => {
  const pushUrls = vi.fn()
  const read = originUrl({ pushUrls })
  pushUrls.mockResolvedValueOnce({ exitCode: 0, stdout: 'https://dev.azure.com/n/p/_git/r\r\nzweite\r\n', stderr: '' })
  expect(await read('/repo')).toBe('https://dev.azure.com/n/p/_git/r')
  expect(pushUrls).toHaveBeenCalledWith('/repo', 'origin', false)
  pushUrls.mockResolvedValueOnce({ exitCode: 2, stdout: '', stderr: 'error: No such remote' })
  expect(await read('/repo')).toBeUndefined()
  pushUrls.mockResolvedValueOnce({ reason: 'missing' })
  expect(await read('/repo')).toBeUndefined()
})
