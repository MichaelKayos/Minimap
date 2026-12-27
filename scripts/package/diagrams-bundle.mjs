// `npm run diagrams:build`: schreibt das Bündel neben den Skill `explain-system`.
import { writeFile } from 'node:fs/promises'
import { BUNDLE, bundleDiagrams } from '../diagrams/bundle.mjs'

await writeFile(BUNDLE, await bundleDiagrams())
