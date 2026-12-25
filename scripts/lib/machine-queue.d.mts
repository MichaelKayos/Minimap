// Typen für tests/unit/scripts/machine-queue.test.ts (tsc liest .mjs ohne allowJs nicht).
export type Need = { gb: number; cpu: number }
export type Claim = Need & { room?: number }
export type Env = Record<string, string | undefined>
export declare const NEEDS: Record<string, Need>
export declare function isSmallMachine(env?: Env, bytes?: number): boolean
export declare function queues(env: Env): boolean
export declare function fits(need: Need, earlier: Claim[], totalGb: number): boolean
export declare function takeTurn(
  name: string,
  options?: { env?: Env; need?: Need | undefined; pollMs?: number; beatMs?: number }
): Promise<() => void>
export declare function whileLocked(change: () => void, options?: { tries?: number; waitMs?: number }): Promise<boolean>
