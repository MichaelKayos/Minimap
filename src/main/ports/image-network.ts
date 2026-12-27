/** Genau ein GET auf das angegebene öffentliche Ziel. Keine Cookies und kein Folgen von Umleitungen. */
export type ImageNetwork = (
  address: string,
  limit: number
) => Promise<
  { data: Uint8Array; mimeType: string } | { redirect: string } | { reason: 'failed' | 'blocked' | 'too-large' }
>
