import { spawn } from 'node:child_process'

/** Startet einen Prozess ohne Eingabe und sammelt stdout und stderr zu einem Text. */
export const runChild = (file, args, options) =>
  new Promise((done) => {
    const child = spawn(file, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (out += d))
    child.on('close', (code) => done({ code, out }))
  })
