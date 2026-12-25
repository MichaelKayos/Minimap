/**
 * Was ein Agenten-Turn mit dem Profil `workspace` nie ändert, gleich bei welchem Anbieter (agent-inbox/61): Dateien, die
 * Git, eine Shell, ein Paketmanager, ein Editor oder ein Agent später ausführt oder als eigene Regel liest, und die
 * Dateien der Inbox, aus denen Rechte und Aufträge entstehen. Die Liste folgt den „protected paths“ von Claude Code.
 *
 * Minimaps Werkzeuge prüfen dagegen selbst (`src/main/local-agent/protected-entries.ts`, für Codex und Ollama); Claude
 * bekommt dieselbe Liste als Regeln (`protectedRules`), denn seine eigene kennt weder die Inbox noch andere Agenten.
 */

/** Ordner an jeder Stelle des Projekts, mit allem darin; mehrere Namen heißen: in dieser Folge. */
export const PROTECTED_FOLDERS = [
  '.git',
  '.config/git',
  '.vscode',
  '.idea',
  '.husky',
  '.cargo',
  '.devcontainer',
  '.yarn',
  '.mvn',
  '.claude',
  '.codex',
  '.agents',
  '.gemini',
  '.minimap/agents',
  '.minimap/chats',
  '.minimap/templates'
] as const

/** Dateien an jeder Stelle des Projekts. */
export const PROTECTED_FILES = [
  '.gitconfig',
  '.gitmodules',
  '.bashrc',
  '.bash_profile',
  '.bash_login',
  '.bash_aliases',
  '.bash_logout',
  '.zshrc',
  '.zprofile',
  '.zshenv',
  '.zlogin',
  '.zlogout',
  '.profile',
  '.envrc',
  '.npmrc',
  '.yarnrc',
  '.yarnrc.yml',
  '.pnp.cjs',
  '.pnp.loader.mjs',
  '.pnpmfile.cjs',
  'bunfig.toml',
  '.bunfig.toml',
  '.bazelrc',
  '.bazelversion',
  '.bazeliskrc',
  '.pre-commit-config.yaml',
  'lefthook.yml',
  'lefthook.yaml',
  '.lefthook.yml',
  '.lefthook.yaml',
  'gradle-wrapper.properties',
  'maven-wrapper.properties',
  '.devcontainer.json',
  '.ripgreprc',
  'pyrightconfig.json',
  '.mcp.json',
  '.claude.json'
] as const

/** Ein Name ohne Bedeutung als Muster: Klammern, Stern und Fragezeichen gelten wörtlich. */
const literal = (entry: string): string => entry.replace(/[\\*?[\]{}!()]/g, '\\$&')

/**
 * Die Liste als Regeln für `permissions.deny` von Claude Code. `Edit(…)` gilt dort für jedes Werkzeug, das schreibt, auch
 * über Verweise, Kurznamen und eine andere Schreibung (gemessen mit 2.1.355 unter Windows). `hooks`: die Ordner aus
 * `core.hooksPath`, relativ zum Arbeitsordner.
 */
export const protectedRules = (hooks: readonly string[] = []): string[] =>
  [
    // Auch der Name selbst: In einem Worktree ist `.git` eine Datei.
    ...PROTECTED_FOLDERS.flatMap((folder) => [`**/${folder}`, `**/${folder}/**`]),
    ...PROTECTED_FILES.map((file) => `**/${file}`),
    ...hooks.map((folder) => `${literal(folder)}/**`)
  ].map((pattern) => `Edit(${pattern})`)
