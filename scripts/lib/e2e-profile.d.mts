export declare function keepSeededProfile(root: string): Promise<void>
export declare function restoreSeededProfile(root: string): Promise<void>
export declare function resetProfile(
  root: string,
  steps: import('./e2e-start.mjs').EndSteps & { report: (message: string) => void }
): Promise<void>
