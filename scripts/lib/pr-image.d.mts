// Typen für tests/unit/scripts/pr-image.test.ts (tsc liest .mjs ohne allowJs nicht).
export interface Run {
  ok: boolean
  out: string
  err: string
}
export type Git = (args: string[], input?: string | Buffer) => Run
export type Published = { ok: true; markdown: string } | { ok: false; message: string }

export declare const MAX_BYTES: number
export declare function imageType(data: Buffer): string | undefined
export declare function repositoryOf(url: string): string | undefined
export declare function publishImage(
  git: Git,
  image: { file: string; data: Buffer; id?: string | undefined; alt?: string }
): Published
