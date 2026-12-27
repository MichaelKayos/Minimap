export declare function processAlive(pid: number): boolean
export declare function acquireLock(
  path: string,
  options?: {
    timeoutMs?: number
    pollMs?: number
    staleMs?: number
    isAlive?: (pid: number) => boolean
    now?: () => number
  }
): Promise<() => Promise<void>>
