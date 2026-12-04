// Legt das nachgebaute `claude` so ab, wie eine Installation es täte, und gibt
// den Ordner für den PATH zurück. Unter Windows wie über npm: `claude.cmd` mit
// `node_modules/@anthropic-ai/claude-code/cli.js` (Befund D5); unter macOS ein
// ausführbares `claude`.
import { chmod, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const fake = resolve(import.meta.dirname, 'claude.cjs')

/** So legt npm (cmd-shim) `claude.cmd` an. */
const npmShim = `@ECHO off\r
GOTO start\r
:find_dp0\r
SET dp0=%~dp0\r
EXIT /b\r
:start\r
SETLOCAL\r
CALL :find_dp0\r
\r
IF EXIST "%dp0%\\node.exe" (\r
  SET "_prog=%dp0%\\node.exe"\r
) ELSE (\r
  SET "_prog=node"\r
  SET PATHEXT=%PATHEXT:;.JS;=;%\r
)\r
\r
endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r
`

export async function installFakeClaude(folder) {
  const bin = join(folder, 'bin')
  await mkdir(bin, { recursive: true })
  if (process.platform === 'win32') {
    const cli = join(bin, 'node_modules', '@anthropic-ai', 'claude-code')
    await mkdir(cli, { recursive: true })
    await writeFile(join(cli, 'cli.js'), `require(${JSON.stringify(fake)})\n`)
    await writeFile(join(bin, 'claude.cmd'), npmShim)
  } else {
    const file = join(bin, 'claude')
    await writeFile(file, `#!${process.execPath}\nrequire(${JSON.stringify(fake)})\n`)
    await chmod(file, 0o755)
  }
  return bin
}
