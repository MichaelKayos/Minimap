// native-agent-sessions/47: Eine Interaktion steht als Block im Verlauf und trägt nur ID, Fassung und Art.
import blocks from '@fixtures/native-agent-sessions/interaction-blocks.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { nativeBlock, readNativeBlock } from '@src/shared/sessions/native-blocks'

describe('Interaktionsblock', () => {
  it('liest je Zweck einen Block mit derselben ID und Fassung wie die Übersicht', () => {
    for (const raw of [blocks.guided, blocks.decision, blocks.quiz, blocks.report]) {
      const read = readNativeBlock(raw)
      expect(read).toMatchObject({
        type: 'interaction',
        kind: raw.kind,
        interactionId: raw.interactionId,
        interactionVersion: raw.interactionVersion
      })
      expect(v.safeParse(nativeBlock, raw).success).toBe(true)
    }
  })

  it('nimmt keine Antwort im Block an: Ein zusätzliches Feld fällt auf die Textalternative zurück', () => {
    expect(v.safeParse(nativeBlock, blocks.withAnswer).success).toBe(false)
    expect(readNativeBlock(blocks.withAnswer)).toMatchObject({ type: 'unsupported', alt: blocks.withAnswer.alt })
  })

  it('weist eine ungültige ID oder Fassung ab', () => {
    expect(readNativeBlock({ ...blocks.quiz, interactionVersion: 0 })).toMatchObject({ type: 'unsupported' })
    expect(readNativeBlock({ ...blocks.quiz, interactionId: '../x' })).toMatchObject({ type: 'unsupported' })
  })
})
