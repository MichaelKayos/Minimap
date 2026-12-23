// Statischer Zusatz zur Modulprüfung. Keine Änderung der Arbeitskopie.
// Prüft lokale Imports, Re-Exports und Imports mit wörtlichem Pfad, auch in Vue-Skripten.
const { execFileSync } = require('node:child_process')
const path = require('node:path').posix
const ts = require('typescript')
const git = (args, input) => execFileSync('git', args, { input, maxBuffer: 64000000 })
const commits = [
  '1d784d2ecd18f7654c0748d70cfdf367f115c303',
  'edf0eb4920072320398a4852e079a8327c1d23d2',
  'c7474ec88823467d11b70cda32883de41a8f67bf'
]
const candidate = process.argv[2]
if (candidate && !/^[a-f0-9]{40}$/.test(candidate)) throw Error('Vollständige Commit-ID angeben')
function unit(file) {
  return /^src\/(?:main\/ipc|shared|renderer\/src)\/plugins\/([^/]+)\//.exec(file)?.[1]
}
function classify(file, target) {
  const from = unit(file),
    to = unit(target + '/')
  if (/^src\/main\/(?!app\/|index\.ts$)/.test(file) && target.startsWith('src/main/app/')) return 'Rückgriff auf App'
  if (file.startsWith('src/extension-host/') && target.startsWith('src/main/')) return 'Host importiert Hauptprozess'
  if (from && target.startsWith('src/main/adapters/')) return 'Plugin importiert Adapter'
  if (!to || to === from || /\/plugins\/index\.ts$/.test(file)) return
  // Ein einzelner Dateiname direkt unter plugins/ bezeichnet noch keinen Plugin-Ordner.
  if (!unit(target) && !folders.has(target)) return
  return from ? 'Fremdes Plugin' : 'Zugriff außerhalb der Liste'
}
const folders = new Set()
for (const ref of candidate ? [candidate] : commits) {
  const files = git(['ls-tree', '-r', '--name-only', ref, '--', 'src'])
    .toString()
    .trim()
    .split('\n')
    .filter((f) => /\.(ts|vue|js|mjs)$/.test(f))
  folders.clear()
  for (const f of files) {
    const dir = f.match(/^src\/(?:main\/ipc|shared|renderer\/src)\/plugins\/[^/]+\//)?.[0]
    if (dir) folders.add(dir.slice(0, -1))
  }
  const raw = git(['cat-file', '--batch'], files.map((p) => ref + ':' + p + '\n').join(''))
  let offset = 0,
    issues = 0
  for (const file of files) {
    const end = raw.indexOf(10, offset)
    const len = Number(raw.toString('utf8', offset, end).split(' ').at(-1))
    const data = raw.toString('utf8', end + 1, end + 1 + len)
    offset = end + 2 + len
    const sections = file.endsWith('.vue')
      ? [...data.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => ({
          src: m[1],
          start: m.index + m[0].indexOf('>') + 1
        }))
      : [{ src: data, start: 0 }]
    for (const { src, start } of sections) {
      for (const { fileName, pos } of ts.preProcessFile(src, true, true).importedFiles) {
        const target = fileName.startsWith('.')
          ? path.join(path.dirname(file), fileName)
          : fileName.replace(/^@src\//, 'src/')
        const reason = classify(file, target)
        if (!reason) continue
        issues++
        console.log(reason, file + ':' + data.slice(0, start + pos).split('\n').length, '→', target)
      }
    }
  }
  console.log(ref.slice(0, 9), { files: files.length, issues })
  if (candidate && issues) process.exitCode = 1
}
