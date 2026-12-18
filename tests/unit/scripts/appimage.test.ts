// Das AppImage für Prüfung und Starttest entpacken (release-workflow/02), mit einem nachgebauten AppImage.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { extractAppImage, isAppImage } from '../../../scripts/lib/appimage.mjs'

describe('isAppImage', () => {
  it('erkennt das AppImage an der Endung, den entpackten Ordner nicht', () => {
    expect(isAppImage('/x/Minimap-0.1.0-ci.3-abc-x86_64.AppImage')).toBe(true)
    expect(isAppImage('/x/linux-unpacked')).toBe(false)
  })
})

describe('extractAppImage', () => {
  skipAllIf(process.platform === 'win32', 'nicht unter Windows: Das Skript braucht sh und Ausführrechte')
  const fake = (body: string): string => {
    const dir = mkdtempSync(join(tmpdir(), 'minimap-fake-appimage-'))
    const file = join(dir, 'Minimap.AppImage')
    // Ohne Ausführrecht: Das Entpacken muss es selbst setzen.
    writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o644 })
    return file
  }

  it('entpackt mit --appimage-extract nach squashfs-root in einem eigenen Ordner', ({ onTestFinished }) => {
    const appImage = fake('[ "$1" = --appimage-extract ] && mkdir -p squashfs-root/resources')
    const extracted = extractAppImage(appImage)
    onTestFinished(() => {
      if ('remove' in extracted) extracted.remove()
      rmSync(join(appImage, '..'), { recursive: true, force: true })
    })
    expect(extracted).toMatchObject({ root: expect.stringMatching(/squashfs-root$/) })
    if (!('root' in extracted)) return
    expect(existsSync(join(extracted.root, 'resources'))).toBe(true)
    extracted.remove()
    expect(existsSync(extracted.root)).toBe(false)
  })

  it('meldet ein AppImage, das sich nicht entpacken lässt', ({ onTestFinished }) => {
    const appImage = fake('exit 3')
    onTestFinished(() => rmSync(join(appImage, '..'), { recursive: true, force: true }))
    expect(extractAppImage(appImage)).toEqual({ problem: expect.stringContaining(appImage) })
  })
})
