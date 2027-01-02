/**
 * Sucht die Stellen, die am Session-Dienst vorbei arbeiten (sessions/103, ADR 0066); `session-wege-erlaubt.ts` führt sie,
 * `session-wege.test.ts` vergleicht. Gesucht wird mit den Typen des Compilers, nicht mit Namen: `change`, `open` und
 * `close` heißen viele Funktionen. Darum zählen auch ein umbenannter Import, ein Aufruf über `src/main/sessions/index.ts`,
 * ein zerlegtes Objekt und das Weiterreichen ohne Aufruf (`trackSession: sessionRegister.terminal`).
 *
 * Wer das Register hinter einer eigenen, engeren Schnittstelle nimmt (`register: { forget(id): boolean }`), zählt auch:
 * Wo das Register an eine solche Stelle geht, gelten deren Methoden ebenfalls als seine.
 *
 * Grenzen: Ein Cast über `unknown`, ein Zugriff mit berechnetem Namen und bei Starts und Halten eine eigene Schnittstelle
 * des Empfängers fallen nicht auf. Ein neuer Aufruf in einer Datei, die denselben Weg schon führt, auch nicht. Die
 * Anbindungen unter `adapters/` stehen hinter den Ports und starten im Auftrag; sie zählen nur beim Register.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import ts from 'typescript'

export interface Way {
  /** Pfad unter `src/main`. */
  readonly file: string
  readonly call: string
}
export type Kind = 'register' | 'start' | 'stop'
export type Ways = Readonly<Record<Kind, readonly Way[]>>

const MAIN = resolve('src/main')

/** Nur diese Glieder des Registers lesen; jedes andere, auch ein neues, schreibt. */
const READS = new Set(['get', 'snapshot', 'subscribe', 'processState', 'fenceFloor', 'writable'])

interface Target {
  readonly kind: Kind
  readonly file: string
  /** Eine Funktion, ein Typ oder ein Wert aus `file`. */
  readonly name: string
  /** Die Glieder, die zählen, bei einer Funktion die ihres Ergebnisses; ohne zählt die Funktion selbst. */
  readonly members?: readonly string[] | 'writes'
}

const TARGETS: readonly Target[] = [
  { kind: 'register', file: 'sessions/session-register.ts', name: 'SessionRegister', members: 'writes' },
  { kind: 'register', file: 'ports/app-data.ts', name: 'APP_FILES', members: ['sessionRegister'] },
  { kind: 'start', file: 'sessions/new-session.ts', name: 'startNewSession' },
  { kind: 'start', file: 'sessions/direct-start.ts', name: 'launchDirect' },
  { kind: 'start', file: 'sessions/resume.ts', name: 'resumeSession' },
  { kind: 'start', file: 'sessions/resume.ts', name: 'resumeWithPrompt' },
  { kind: 'start', file: 'sessions/start-native.ts', name: 'startNative' },
  { kind: 'start', file: 'ipc/routes/start-direct.ts', name: 'startDirect' },
  { kind: 'start', file: 'ports/harness-turn.ts', name: 'harnessTurn' },
  {
    kind: 'start',
    file: 'sessions/native-sessions.ts',
    name: 'NativeSessions',
    members: ['open', 'openLinked', 'fork', 'sendTurn']
  },
  {
    kind: 'start',
    file: 'sessions/native-conversation.ts',
    name: 'NativeConversation',
    members: ['start', 'resume', 'acceptLogin']
  },
  {
    kind: 'start',
    file: 'ports/agent-provider.ts',
    name: 'AgentSessions',
    members: ['startInBackground', 'resumeInBackground']
  },
  { kind: 'start', file: 'ports/agent-provider.ts', name: 'BackgroundTurnControl', members: ['resume'] },
  { kind: 'start', file: 'sessions/native-handoff.ts', name: 'createHandoffs', members: ['send'] },
  { kind: 'start', file: 'sessions/native-team.ts', name: 'createNativeTeam', members: ['launch'] },
  { kind: 'start', file: 'sessions/native-mail.ts', name: 'createNativeMail', members: ['command'] },
  { kind: 'start', file: 'sessions/native-automations.ts', name: 'createNativeAutomations', members: ['command'] },
  { kind: 'stop', file: 'sessions/stop-terminal.ts', name: 'stopRunning' },
  { kind: 'stop', file: 'sessions/archive.ts', name: 'archiveSession' },
  { kind: 'stop', file: 'sessions/native-conversation.ts', name: 'NativeConversation', members: ['close', 'stop'] },
  { kind: 'stop', file: 'sessions/native-sessions.ts', name: 'NativeSessions', members: ['deleteHistory'] }
]

/** Hier steht ein Weg nur beim Namen. */
const NAMING = [ts.isImportDeclaration, ts.isExportDeclaration, ts.isInterfaceDeclaration, ts.isTypeAliasDeclaration]

interface Goal {
  readonly kind: Kind
  readonly call: string
  /** Hier ist der Weg selbst gebaut; dort zählt er nicht. */
  readonly home: string
  /** Der Typ, zu dem das Glied gehört. */
  readonly owner?: ts.Type
}
type Goals = Map<ts.Node, Goal>

/** Löst nur Dateien des Projekts auf: Ohne Bibliotheken bleibt das Programm klein, und keine Stelle hängt an ihnen. */
function hostWith(probes: ReadonlyMap<string, string>, options: ts.CompilerOptions): ts.CompilerHost {
  const host = ts.createCompilerHost(options, true)
  const read = (path: string) =>
    probes.get(resolve(path)) ?? (existsSync(path) ? readFileSync(path, 'utf8') : undefined)
  const has = (path: string) => probes.has(resolve(path)) || ts.sys.fileExists(path)
  return {
    ...host,
    fileExists: has,
    readFile: read,
    getSourceFile(path, language) {
      const text = read(path)
      return text === undefined ? undefined : ts.createSourceFile(path, text, language, true)
    },
    resolveModuleNameLiterals: (names, from) =>
      names.map(({ text }) => {
        const base = text.startsWith('.') ? resolve(dirname(from), text) : undefined
        const path =
          base && [`${base}.ts`, resolve(base, 'index.ts'), base].find((one) => /\.ts$/.test(one) && has(one))
        return {
          resolvedModule: path ? { resolvedFileName: path.split(sep).join('/'), extension: ts.Extension.Ts } : undefined
        }
      })
  }
}

function programWith(probes: ReadonlyMap<string, string>): ts.Program {
  const options: ts.CompilerOptions = {
    strict: true,
    exactOptionalPropertyTypes: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    target: ts.ScriptTarget.ES2023,
    lib: ['lib.es2023.d.ts'],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler
  }
  const files = ts.sys.readDirectory(MAIN, ['.ts'], [], ['**/*.ts'])
  return ts.createProgram([...files, ...probes.keys()], options, hostWith(probes, options))
}

/** Steht `node` für einen Wert, nicht nur für den Namen hinter einem Punkt? */
function isValue(node: ts.Node): node is ts.Identifier | ts.PropertyAccessExpression {
  if (ts.isPropertyAccessExpression(node)) return true
  return ts.isIdentifier(node) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)
}

class Search {
  private readonly checker: ts.TypeChecker
  private readonly files: readonly ts.SourceFile[]
  private readonly goals: Goals = new Map()
  private readonly names = new Set<string>()
  private readonly shapes = new Map<ts.Declaration, { goal: Goal | undefined }>()

  constructor(program: ts.Program) {
    this.checker = program.getTypeChecker()
    this.files = program.getSourceFiles().filter(({ fileName }) => resolve(fileName).startsWith(MAIN + sep))
    for (const target of TARGETS) this.aim(target)
  }

  private aim({ kind, file, name, members }: Target): void {
    const source = this.files.find(({ fileName }) => resolve(fileName) === resolve(MAIN, file))
    const symbol =
      source &&
      this.checker.getExportsOfModule(this.checker.getSymbolAtLocation(source)!).find((one) => one.name === name)
    if (!source || !symbol) throw new Error(`${file} führt ${name} nicht mehr: Ziel in session-wege.ts nachziehen.`)
    if (!members) return this.add(symbol, { kind, call: name, home: source.fileName })
    const type = this.typeOf(symbol)
    const found = this.checker
      .getPropertiesOfType(type)
      .filter((one) => (members === 'writes' ? this.writes(one) : members.includes(one.name)))
    const missing =
      members === 'writes'
        ? found.length
          ? []
          : ['Schreibwege']
        : members.filter((one) => !found.some((has) => has.name === one))
    if (missing.length)
      throw new Error(`${name} hat ${missing.join(', ')} nicht mehr: Ziel in session-wege.ts nachziehen.`)
    for (const one of found) this.add(one, { kind, call: `${name}.${one.name}`, home: source.fileName, owner: type })
  }

  private writes(symbol: ts.Symbol): boolean {
    return !READS.has(symbol.name) && this.checker.getTypeOfSymbol(symbol).getCallSignatures().length > 0
  }

  private typeOf(symbol: ts.Symbol): ts.Type {
    if (!(symbol.flags & ts.SymbolFlags.Value)) return this.checker.getDeclaredTypeOfSymbol(symbol)
    const type = this.checker.getTypeOfSymbol(symbol)
    return type.getCallSignatures()[0]?.getReturnType() ?? type
  }

  private add(symbol: ts.Symbol, goal: Goal): void {
    for (const declaration of symbol.declarations ?? []) this.goals.set(declaration, goal)
    this.names.add(symbol.name)
  }

  private goalOf(symbol: ts.Symbol | undefined): Goal | undefined {
    if (!symbol) return undefined
    const real = symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol
    for (const declaration of real.declarations ?? []) {
      const goal = this.goals.get(declaration) ?? this.lookalike(real.name, declaration)
      if (goal) return goal
    }
    return undefined
  }

  /**
   * Eine eigene Schnittstelle, auf die das Ziel passt (`interface FolderItem { entry; running(); close() }`), meint das
   * Ziel. Unter vier Gliedern passt zu vieles, etwa jedes `{ close(): void }`.
   */
  private lookalike(name: string, declaration: ts.Declaration): Goal | undefined {
    // Ein ganzes Modul (`import * as …`) hat nichts über sich.
    const shape = declaration.parent as ts.Node | undefined
    if (!shape || (!ts.isInterfaceDeclaration(shape) && !ts.isTypeLiteralNode(shape))) return undefined
    if (shape.members.length < 4) return undefined
    const known = this.shapes.get(declaration)
    if (known) return known.goal
    const type = this.checker.getTypeAtLocation(shape)
    const goal = [...this.goals.values()].find(
      ({ call, owner }) => owner && call.endsWith(`.${name}`) && this.checker.isTypeAssignableTo(owner, type)
    )
    this.shapes.set(declaration, { goal })
    return goal
  }

  /** Die Schreibwege des Registers, die der Wert von `node` mitbringt. */
  private writesAt(node: ts.Expression): readonly { name: string; goal: Goal }[] {
    const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node))
    return this.checker.getPropertiesOfType(type).flatMap((one) => {
      const goal = this.names.has(one.name) ? this.goalOf(one) : undefined
      return goal?.call.startsWith('SessionRegister.') ? [{ name: one.name, goal }] : []
    })
  }

  /** Geht das Register an einen Empfänger mit eigener Schnittstelle, gelten deren Methoden auch. */
  private follow(node: ts.Node): boolean {
    if (!isValue(node)) return false
    const writes = this.writesAt(node)
    const wanted = writes.length ? this.checker.getContextualType(node) : undefined
    if (!wanted) return false
    const receiver = this.checker.getNonNullableType(wanted)
    const fresh = writes.flatMap(({ name, goal }) => {
      const taken = this.checker.getPropertyOfType(receiver, name)
      return taken?.declarations && !this.goalOf(taken) ? [{ taken, goal }] : []
    })
    for (const { taken, goal } of fresh) this.add(taken, { ...goal, home: '' })
    return fresh.length > 0
  }

  /** `const { change: anders } = register`: das Glied, das die Zerlegung nimmt. */
  private takenApart(node: ts.BindingElement): Goal | undefined {
    const key = node.propertyName ?? node.name
    if (!ts.isIdentifier(key) || !this.names.has(key.text)) return undefined
    const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node.parent))
    return this.goalOf(this.checker.getPropertyOfType(type, key.text))
  }

  private at(node: ts.Node): Goal | undefined {
    if (ts.isBindingElement(node)) return ts.isObjectBindingPattern(node.parent) ? this.takenApart(node) : undefined
    if (ts.isIdentifier(node) && ts.isShorthandPropertyAssignment(node.parent))
      return this.goalOf(this.checker.getShorthandAssignmentValueSymbol(node.parent))
    const named = ts.isIdentifier(node) || (ts.isStringLiteral(node) && ts.isElementAccessExpression(node.parent))
    return named ? this.goalOf(this.checker.getSymbolAtLocation(node)) : undefined
  }

  /** Die Namen, unter denen ein Ziel in `file` stehen kann: die echten und die umbenannten Importe. */
  private namesIn(file: ts.SourceFile): ReadonlySet<string> {
    const names = new Set(this.names)
    for (const statement of file.statements) {
      const bound = ts.isImportDeclaration(statement) ? statement.importClause?.namedBindings : undefined
      if (bound && ts.isNamedImports(bound))
        for (const { name, propertyName } of bound.elements)
          if (propertyName && this.names.has(propertyName.text)) names.add(name.text)
    }
    return names
  }

  find(): Ways {
    const walk = (visit: (node: ts.Node, file: ts.SourceFile) => void) => {
      for (const file of this.files) {
        const step = (node: ts.Node): void => {
          // Typen und Importe nennen einen Weg nur; erst der Gebrauch zählt.
          if (ts.isTypeNode(node) || NAMING.some((is) => is(node))) return
          visit(node, file)
          ts.forEachChild(node, step)
        }
        step(file)
      }
    }
    const holders = new Set(this.files.filter(({ text }) => /[sS]essionRegister|session-register/.test(text)))
    for (let grown = true; grown;) {
      grown = false
      walk((node, file) => {
        if (holders.has(file) && this.follow(node)) grown = true
      })
    }
    const ways: Record<Kind, Map<string, Way>> = { register: new Map(), start: new Map(), stop: new Map() }
    const names = new Map(this.files.map((file) => [file, this.namesIn(file)]))
    walk((node, file) => {
      if ((ts.isIdentifier(node) || ts.isStringLiteral(node)) && !names.get(file)!.has(node.text)) return
      const goal = this.at(node)
      if (!goal || resolve(goal.home) === resolve(file.fileName)) return
      const path = relative(MAIN, file.fileName).split(sep).join('/')
      if (goal.kind !== 'register' && path.startsWith('adapters/')) return
      ways[goal.kind].set(`${path} ${goal.call}`, { file: path, call: goal.call })
    })
    const sorted = (kind: Kind) => [...ways[kind].keys()].sort().map((key) => ways[kind].get(key)!)
    return { register: sorted('register'), start: sorted('start'), stop: sorted('stop') }
  }
}

/** Alle Wege im Code, dazu die in `probes`: Pfad unter `src/main` und Quelltext einer Datei, die es nur im Test gibt. */
export function waysPastTheService(probes: Readonly<Record<string, string>> = {}): Ways {
  const virtual = new Map(Object.entries(probes).map(([path, text]) => [resolve(MAIN, path), text]))
  return new Search(programWith(virtual)).find()
}
