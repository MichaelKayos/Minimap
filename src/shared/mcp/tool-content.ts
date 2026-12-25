/**
 * Was ein Werkzeug über MCP mehr sagen kann als Text (agenten-zugriff/06): Bilder in der Antwort, Hinweise zum Werkzeug
 * in `tools/list` (`annotations`) und die Obergrenze je Antwort. Geteilt vom HTTP-Host des Endpunkts und dem
 * stdio-Server, damit beide dieselbe Form ausgeben.
 */

/** Ein Bild in der Antwort, base64; es geht als Inhalt `type: "image"` nach dem Textblock hinaus. */
export interface McpImage {
  readonly mimeType: 'image/png' | 'image/webp'
  readonly data: string
}

/** Ein Bild aus einer Datei des Nutzers (`view_image`, agent-inbox/17): auch die Formate, die Minimap nicht selbst erzeugt. */
export interface McpFileImage {
  readonly mimeType: McpImage['mimeType'] | 'image/jpeg' | 'image/gif'
  readonly data: string
}

/** Die Hinweise der MCP-Spezifikation zu einem Werkzeug; ein Server ohne sie lässt das Feld weg. */
export interface McpToolAnnotations {
  readonly readOnlyHint?: boolean
  readonly destructiveHint?: boolean
  readonly idempotentHint?: boolean
  readonly openWorldHint?: boolean
}

/**
 * So viele Byte darf eine Antwort tragen (Text, strukturierter Wert und Bilder in base64 zusammen). Darüber schickt
 * der Host sie nicht, sondern `reply-too-large`: Ein Bildschirmfoto eines Fensters bleibt darunter, und die Grenze
 * liegt unter den 5 MB, die ein Modell je Bild annimmt.
 */
export const MCP_REPLY_MAX_BYTES = 4 * 1024 * 1024

/** Warum der Host eine Antwort nicht schickt, als geschlossene Menge. */
export type McpReplyReason = 'reply-too-large'

const encoder = new TextEncoder()

/** Die Größe einer Antwort in Byte; base64 ist ASCII, ein Zeichen ein Byte. */
export function replyBytes(reply: {
  readonly text: string
  readonly structured?: unknown
  readonly images?: readonly McpImage[]
}): number {
  const structured = reply.structured === undefined ? 0 : encoder.encode(JSON.stringify(reply.structured)).byteLength
  const images = (reply.images ?? []).reduce((sum, image) => sum + image.data.length + image.mimeType.length, 0)
  return encoder.encode(reply.text).byteLength + structured + images
}

/** Die Inhalte einer Antwort in der Form von MCP: zuerst der Text, danach die Bilder. */
export function mcpContent(text: string, images: readonly McpFileImage[] = []) {
  return [
    { type: 'text' as const, text },
    ...images.map((image) => ({ type: 'image' as const, mimeType: image.mimeType, data: image.data }))
  ]
}
