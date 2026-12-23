import * as v from 'valibot'
import { blockText, defineBlock } from './envelope'

/** Eine Formel in TeX. Ohne sichere Darstellung bleibt der Quelltext stehen. */
export const mathBlock = defineBlock('math', {
  tex: v.pipe(
    blockText(8192),
    v.check((tex) => !tex.includes('$$'))
  )
})
