/**
 * Ein Bild in der Antwort einer Operation (agenten-zugriff/09): im Wert stehen nur Format und Maße, die Bytes gehen
 * daneben als Inhalt `image` hinaus (`McpImage`, `src/shared/mcp/tool-content.ts`), auf der CLI an den Ort aus
 * `--out`. Für jede Operation mit Bild, nicht nur den Blick (etwa später Diagramme der Workflows). Rein.
 */
import * as v from 'valibot'

/** Die Formate, die ein Bild der Agenten-API haben kann; `nativeImage` kodiert nur PNG (Spike 03). */
const IMAGE_MIME_TYPES = ['image/png', 'image/webp'] as const
export type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number]

const pixels = v.pipe(v.number(), v.integer(), v.minValue(1))

/** Format und Maße eines Bildes in Pixeln, wie sie im Wert der Antwort stehen. */
export const imageInfoSchema = v.strictObject({
  mimeType: v.picklist(IMAGE_MIME_TYPES),
  width: pixels,
  height: pixels
})
export type ImageInfo = v.InferOutput<typeof imageInfoSchema>
