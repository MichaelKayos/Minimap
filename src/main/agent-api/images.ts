/**
 * Ein Bild als Teil einer Antwort der Agenten-API (agenten-zugriff/09), für jede Operation mit Bild: im Wert Format und
 * Maße (`imageInfoSchema`), die Bytes base64 als Inhalt `image` daneben (`McpImage`). Größer als die Obergrenze einer
 * Antwort (`MCP_REPLY_MAX_BYTES`) wird es nicht geschickt, sondern `reply-too-large`; die Gesichter prüfen die ganze
 * Antwort danach noch einmal (`agentApiReply`).
 */
import type { ImageInfo, ImageMimeType } from '../../shared/agent-api/image'
import type { PixelSize } from '../../shared/agent-api/glance'
import { MCP_REPLY_MAX_BYTES, type McpImage } from '../../shared/mcp/tool-content'

export function imageAnswer(
  bytes: Uint8Array,
  size: PixelSize,
  mimeType: ImageMimeType = 'image/png'
): { info: ImageInfo; images: McpImage[] } | { reason: 'reply-too-large' } {
  // base64 macht aus 3 Byte 4 Zeichen; so lässt sich die Größe vor dem Kodieren prüfen.
  if (Math.ceil(bytes.byteLength / 3) * 4 > MCP_REPLY_MAX_BYTES) return { reason: 'reply-too-large' }
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')
  return { info: { mimeType, width: size.width, height: size.height }, images: [{ mimeType, data }] }
}
