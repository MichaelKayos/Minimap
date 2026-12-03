import { afterEach, expect, it, vi } from 'vitest'
import { watchActivity } from './activity'

afterEach(() => {
  vi.useRealTimers()
})

it.each([
  { duration: 100, next: 2_000 },
  { duration: 6_000, next: 8_000 }
])('starts the next poll at $next ms after a $duration ms query', async ({ duration, next }) => {
  vi.useFakeTimers()
  const runClaude = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, duration))
    return { exitCode: 0, stdout: '[]', stderr: '' }
  })

  watchActivity({ runClaude, claudeDir: () => '' }, () => true, vi.fn(), () => false, () => false)

  await vi.advanceTimersByTimeAsync(next - 1)
  expect(runClaude).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(runClaude).toHaveBeenCalledTimes(2)
})
