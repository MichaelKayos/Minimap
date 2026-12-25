export function findBrowser(
  platform?: NodeJS.Platform,
  env?: Record<string, string | undefined>,
  exists?: (path: string) => boolean
): string | undefined
export function writePng(
  browser: string,
  picture: { svg: string; width: number; height: number },
  out: string
): Promise<boolean>
export function writePdf(browser: string, html: string, out: string): Promise<boolean>
