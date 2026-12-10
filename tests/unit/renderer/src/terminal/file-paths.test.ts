import { describe, expect, it } from 'vitest'
import { entriesOf, entryOfFileUri, pathOfFileUri, type PathContext } from '@src/renderer/src/terminal/file-paths'

const unix: PathContext = { root: '/home/a/app', cwd: '/home/a/app/packages/web', platform: 'posix' }
const windows: PathContext = { root: 'C:\\Projekte\\App', cwd: 'C:\\Projekte\\App', platform: 'win32' }

describe('entriesOf', () => {
  it('löst einen relativen Pfad zuerst gegen den Arbeitsordner, dann gegen die Wurzel auf', () => {
    expect(entriesOf('src/foo.ts', unix)).toEqual(['packages/web/src/foo.ts', 'src/foo.ts'])
  })

  it('fragt die Wurzel nur einmal, wenn der Arbeitsordner die Wurzel ist', () => {
    expect(entriesOf('src\\foo.ts', windows)).toEqual(['src/foo.ts'])
  })

  it('löst ohne bekannten Arbeitsordner nur absolute Pfade auf: Es könnte eine Session im Worktree sein', () => {
    expect(entriesOf('./src/foo.ts', { ...unix, cwd: undefined })).toEqual([])
    expect(entriesOf('/home/a/app/src/foo.ts', { ...unix, cwd: undefined })).toEqual(['src/foo.ts'])
  })

  it('löst .. auf, solange der Pfad in der Umgebung bleibt', () => {
    expect(entriesOf('../shared/x.ts', unix)).toEqual(['packages/shared/x.ts'])
  })

  it('kennt keinen Eintrag für einen Pfad, der über .. aus der Umgebung führt', () => {
    expect(entriesOf('../../../etc/passwd', unix)).toEqual([])
    expect(entriesOf('..\\Anderes\\x.ts', windows)).toEqual([])
  })

  it('nimmt einen absoluten Pfad in der Umgebung relativ zur Wurzel, mit / und \\', () => {
    expect(entriesOf('/home/a/app/src/foo.ts', unix)).toEqual(['src/foo.ts'])
    expect(entriesOf('c:\\projekte\\app\\Src\\Foo.ts', windows)).toEqual(['Src/Foo.ts'])
    expect(entriesOf('C:/Projekte/App/src/foo.ts', windows)).toEqual(['src/foo.ts'])
  })

  it('kennt keinen Eintrag für einen absoluten Pfad außerhalb der Umgebung', () => {
    expect(entriesOf('C:\\Users\\a\\.claude\\settings.json', windows)).toEqual([])
    expect(entriesOf('/tmp/x', unix)).toEqual([])
    expect(entriesOf('/home/a/app-2/x.ts', unix)).toEqual([])
  })

  it('kennt für die Wurzel selbst keinen Eintrag', () => {
    expect(entriesOf('/home/a/app', unix)).toEqual([])
    expect(entriesOf('.', { ...unix, cwd: unix.root })).toEqual([])
  })

  it('löst in einer Session im Worktree nichts auf: Ihr Arbeitsordner liegt außerhalb der Umgebung', () => {
    const worktree: PathContext = { ...unix, cwd: '/home/a/app.worktrees/feature' }
    expect(entriesOf('src/foo.ts', worktree)).toEqual([])
    expect(entriesOf('/home/a/app.worktrees/feature/src/foo.ts', worktree)).toEqual([])
  })
})

describe('pathOfFileUri', () => {
  it('liest Pfade unter Windows und Unix, ohne Prozentzeichen', () => {
    expect(pathOfFileUri('file:///C:/Projekte/App/src/foo.ts')).toBe('C:/Projekte/App/src/foo.ts')
    expect(pathOfFileUri('file:///home/a/app/mit%20Leerzeichen.md')).toBe('/home/a/app/mit Leerzeichen.md')
    expect(pathOfFileUri('file://localhost/home/a/x.md')).toBe('/home/a/x.md')
    expect(pathOfFileUri('file://server/share/x.md')).toBe('//server/share/x.md')
  })

  it('kennt nur file:, und keine kaputten Adressen', () => {
    expect(pathOfFileUri('https://example.com/a.md')).toBeUndefined()
    expect(pathOfFileUri('kein link')).toBeUndefined()
    expect(pathOfFileUri('file:///C:/a%E0.md')).toBeUndefined()
  })
})

describe('entryOfFileUri', () => {
  it('gibt den Eintrag in der Umgebung, außerhalb keinen', () => {
    expect(entryOfFileUri('file:///C:/Projekte/App/src/foo.ts', windows)).toBe('src/foo.ts')
    expect(entryOfFileUri('file:///C:/Windows/win.ini', windows)).toBeUndefined()
    expect(entryOfFileUri('file:///home/a/app/README.md', unix)).toBe('README.md')
    expect(entryOfFileUri('https://example.com/README.md', unix)).toBeUndefined()
  })
})
