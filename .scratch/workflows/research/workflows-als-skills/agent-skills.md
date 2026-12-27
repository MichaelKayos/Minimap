# Agent Skills: Best Practices (Stand Ende 2026), Primärquellen

Recherche vom **2026-12-20**. Alle Seiten wurden an diesem Tag abgerufen. Ein Datum oder eine Version steht nur dort, wo die Quelle selbst eines nennt. Was keine Primärquelle bestätigt, ist mit **⚠ nicht bestätigt** markiert.

Zweck: Grundlage für eine Funktion, die aus Workflow-Definitionen Projekt-Skills erzeugt.

---

## 1. Das Format: SKILL.md und der offene Standard

### 1.1 Offener Standard: agentskills.io

- **Spezifikation:** https://agentskills.io/specification. Die Seite trägt keine Versionsnummer. Repo: https://github.com/agentskills/agentskills (Code Apache-2.0, Doku CC-BY-4.0). Letzter Commit auf `main` am 2026-11-04T19:47Z, laut GitHub-API.
- **Herkunft:** „originally developed by Anthropic, released as an open standard“ (https://agentskills.io/home).
- **Governance:** `GOVERNANCE.md` wurde am **4. November 2026** angenommen. Das Projekt wird „Agent Skills a Series of LF Projects, LLC“, also ein Projekt unter dem Dach der Linux Foundation. Lead Maintainers und Core Maintainers bilden ein TSC. Sitze gehören Personen, nicht Firmen. Erklärte Linie: „a small specification and a high bar for additions“. Quelle: https://github.com/agentskills/agentskills/blob/main/GOVERNANCE.md
- **Adoption:** Die Client-Showcase https://agentskills.io/clients rendert erst per JavaScript. Die Liste stammt deshalb aus der Quelldatei `docs/snippets/clients.jsx` im Repo (Stand Commit 2026-11-04). Sie nennt 46 Clients: Junie (JetBrains), ZeroClaw, Gemini CLI, Autohand Code CLI, OpenCode, OpenHands, Mux, Cursor, Amp, Letta, Firebender, Goose (Block), GitHub Copilot, VS Code, Claude Code, Claude, ChatGPT & Codex, Piebald, Factory, pi, Databricks Genie Code, Agentman, TRAE, Spring AI, Roo Code, Mistral AI Vibe, Command Code, Ona, VT Code, Qodo, Laravel Boost, Emdash, Snowflake Cortex Code, Kiro, Workshop, Google AI Edge Gallery, nanobot, fast-agent, bub, Tabnine, Vita, Superconductor, Deep Code, Pulumi Neo, Hermes Agent, OpenClaw. Google Antigravity steht nicht in der Liste, liest laut eigener Doku aber `.agents/skills/` (siehe Abschnitt 2).
- **Referenz-Validator:** `skills-ref validate ./my-skill` prüft Frontmatter und Namensregeln. Quelle: https://github.com/agentskills/agentskills/tree/main/skills-ref

### 1.2 Verzeichnisaufbau (Spezifikation)

```
skill-name/
├── SKILL.md      # Pflicht: Frontmatter + Anweisungen
├── scripts/      # optional: ausführbarer Code
├── references/   # optional: Doku, wird bei Bedarf geladen (REFERENCE.md, FORMS.md, domain.md …)
├── assets/       # optional: Vorlagen, Bilder, Daten, Schemas
└── …             # beliebige weitere Dateien
```

Dateiverweise stehen als relative Pfade ab der Skill-Wurzel. Verweise sollen **eine Ebene tief** bleiben, also keine Ketten von Verweis zu Verweis.

### 1.3 Frontmatter-Felder

**Spezifikation (agentskills.io)**

| Feld | Pflicht | Regeln |
|---|---|---|
| `name` | ja | 1–64 Zeichen. Nur `a-z`, `0-9` und `-`. Kein `-` am Anfang oder Ende, kein `--`. **Muss dem Namen des Elternordners entsprechen.** |
| `description` | ja | 1–1024 Zeichen, nicht leer. Sagt, *was* der Skill tut und *wann* er gilt, mit Schlüsselwörtern. |
| `license` | nein | Kurz: Lizenzname oder Verweis auf eine mitgelieferte Lizenzdatei |
| `compatibility` | nein | 1–500 Zeichen. Umgebungsvoraussetzungen (Produkt, Pakete, Netz). „Most skills do not need“ it |
| `metadata` | nein | Map von String auf String. Schlüssel möglichst eindeutig wählen, z. B. `author`, `version` |
| `allowed-tools` | nein | Leerzeichen-getrennt, z. B. `Bash(git:*) Read`. **Experimentell**, die Unterstützung variiert je Client |

**Anthropic-Plattform (API, claude.ai)** setzt zusätzlich: `name` und `description` dürfen keine XML-Tags enthalten, und `name` darf die reservierten Wörter `anthropic` und `claude` nicht enthalten. Quellen: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview und https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices. Außerhalb von Claude Code (claude.ai-Upload, Skills API) sind **nur** `name`, `description`, `license`, `compatibility`, `metadata` und `allowed-tools` erlaubt. Jeder andere Schlüssel ist ein harter Fehler, z. B. „Unexpected key(s) in SKILL.md frontmatter: argument-hint.“ (https://code.claude.com/docs/en/skills)

**Claude Code** (https://code.claude.com/docs/en/skills) macht alle Felder optional. Empfohlen wird nur `description`. Unbekannte Felder werden still ignoriert. Frontmatter wird nur erkannt, wenn `---` in der ersten Zeile steht. Die Erweiterungen:

- `name`: Befehlsname im `/`-Menü, Standard ist der Ordnername
- `description`: fehlt sie, gilt die erste nicht leere Zeile des Bodys
- `when_to_use`: Auslöser-Phrasen. Werden an `description` angehängt, beide zusammen sind im Listing auf **1.536 Zeichen** gekappt
- `argument-hint`, `arguments` (benannte Positionsargumente → `$name`)
- `disable-model-invocation: true`: nur der Nutzer startet den Skill. Er wird auch nicht in Subagenten vorgeladen und nicht von Scheduled Tasks ausgelöst
- `user-invocable: false`: nur Claude startet den Skill, er fehlt im `/`-Menü
- `allowed-tools`: Werkzeuge, die während des Skills ohne Rückfrage laufen. Getrennt durch Leerzeichen oder Komma, oder als YAML-Liste
- `disallowed-tools`
- `model`, `effort` (`low` … `max`)
- `context: fork`, `agent`, `background`: Ausführung in einem Subagenten
- `hooks`: Hooks, die an den Skill gebunden sind
- `paths`: Globs, bei denen der Skill aktiv wird
- `shell` (`bash`/`powershell`) für `` !`cmd` ``-Blöcke
- `metadata`, `license`, `compatibility`: werden akzeptiert, Claude Code wertet sie nicht aus

Ersetzungen: `$ARGUMENTS`, `$0`/`$ARGUMENTS[N]`, `$name`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_EFFORT}`. **Dynamischer Kontext:** `` !`git diff HEAD` `` oder ein ` ```! `-Block läuft *vor* dem Senden, die Ausgabe ersetzt den Platzhalter. Schlägt ein Befehl fehl, bricht der ganze Aufruf ab. Die Einstellung `disableSkillShellExecution` schaltet das ab (seit v2.1.91 vom 2. April 2026, laut Changelog).

**Andere Clients:**
- **Codex** dokumentiert nur `name` und `description` als Pflicht. UI und Policy stehen in einer optionalen Datei `agents/openai.yaml`: `interface.*`, `policy.allow_implicit_invocation`, `dependencies.tools` (https://learn.chatgpt.com/docs/build-skills).
- **GitHub Copilot:** `name`, `description`, `license` und `allowed-tools` (https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/create-skills).
- **VS Code:** `name`, `description`, `user-invocable`, `disable-model-invocation`. Seite vom 15.12.2026 (https://code.visualstudio.com/docs/copilot/customization/agent-skills).
- **Grok Build / Cursor-Pfade:** `name` (muss dem Ordner entsprechen), `description`, `paths`, `disable-model-invocation`, `icon`, `color`, `metadata`, als Altlast `globs`.
- **Antigravity:** `name` (optional), `description` (Pflicht), `disable-slash-command`.
- **Gemini CLI:** nur `name` und `description` dokumentiert.

> **Folgerung für einen Generator:** Der portable Kern ist `name`, `description`, `license`, `compatibility` und `metadata`. `allowed-tools` ist experimentell und je Client verschieden. `disable-model-invocation` lesen Claude Code, VS Code und Cursor/Grok (⚠ Cursor nur über die Grok-Build-Doku belegt). Antigravitys `disable-slash-command` ist kein Ersatz dafür, sondern das Gegenstück zu `user-invocable: false`: Der Skill fehlt im `/`-Menü, das Modell darf ihn weiter nutzen. Andere Erweiterungen machen einen Skill auf claude.ai und in der API ungültig.

### 1.4 Progressive Disclosure und Längen

| Stufe | Inhalt | Wann | Budget |
|---|---|---|---|
| 1 Metadaten | `name` + `description` | Start, für alle Skills | ~50–100 Token je Skill (Spezifikation: ~100) |
| 2 Anweisungen | ganzer SKILL.md-Body | bei Aktivierung | **< 5.000 Token empfohlen** |
| 3 Ressourcen | scripts/, references/, assets/ | nur bei Bedarf. Skripte werden *ausgeführt*, nur ihre Ausgabe kostet Kontext | variabel |

- „Keep your main `SKILL.md` under **500 lines**“ (Spezifikation, Anthropic-Best-Practices, Claude Code).
- Referenzdateien über 100 Zeilen bekommen ein Inhaltsverzeichnis am Anfang (Anthropic-Best-Practices).
- Claude Code: Der Inhalt eines Skills bleibt nach dem Aufruf im Kontext und wird **nicht neu gelesen**. Daher Anweisungen als stehende Regeln formulieren. Nach einer Kompaktierung werden je Skill nur die **ersten 5.000 Token** wieder angehängt, zusammen höchstens **25.000 Token**. Das Wichtigste gehört an den Anfang.
- Das Listing in Claude Code belegt etwa 1 % des Kontextfensters (`skillListingBudgetFraction`). Läuft es über, fallen zuerst die Beschreibungen der selten genutzten Skills weg.
- Codex (ab 0.176.0) listet standardmäßig nur Namen und Orte, keine Beschreibungen (`omit_skill_descriptions`). Budget: 2 % des Kontexts oder 8.000 Zeichen.
- Antigravity: 800 Zeilen oder 46.080 Byte je Lesezugriff, 24.000 Byte vorgeladener Body, 20.000 Token Gesamtbudget für Anpassungen.

### 1.5 Best Practices beim Schreiben

Quellen: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices und https://agentskills.io/skill-creation/best-practices, /optimizing-descriptions, /evaluating-skills, /using-scripts

- **Knapp schreiben.** „Claude is already very smart“: Nur aufnehmen, was der Agent nicht schon weiß. Prüffrage: „Would the agent get this wrong without this instruction?“
- **Beschreibung:** Sie sagt, was der Skill tut und wann er gilt, mit konkreten Schlüsselwörtern.
  - ⚠ Die beiden Quellen widersprechen sich im Stil. Anthropic verlangt **„Always write in third person“** („Processes Excel files…“, nicht „I can…“ oder „You can…“). agentskills.io empfiehlt **imperativ** („Use this skill when…“) und ausdrücklich „pushy“, zum Beispiel: „…even if they don't explicitly mention ‚CSV‘“.
  - Beides passt zusammen: Eine Tätigkeit in dritter Person, gefolgt von „Use when …“. Das ist auch das Muster in Anthropics eigenen Beispielen.
- **Benennung:** Anthropic empfiehlt die Gerundium-Form (`processing-pdfs`). Nominalphrasen und Aktionsformen sind auch in Ordnung. Zu meiden sind `helper`, `utils` und uneinheitliche Muster.
- **Freiheitsgrade:**
  - hoch: Textheuristiken, für Code-Review und Ähnliches
  - mittel: Pseudocode oder parametrisierte Skripte
  - niedrig: genaues Skript, „Do not modify the command“, für fragile oder destruktive Abläufe
  - Bild dazu: „narrow bridge vs open field“. Jeden Teil einzeln kalibrieren.
- **Standards statt Menüs:** Ein Standardweg mit Ausweichpfad, keine fünf gleichrangigen Optionen. Verfahren statt Einzelantworten.
- **Workflows und Checklisten:** Eine kopierbare `- [ ] Step …`-Checkliste für mehrstufige Abläufe.
- **Feedback-Schleifen:** Validator ausführen, Fehler beheben, wiederholen. „Only proceed when validation passes“. Für Batch-Operationen oder destruktive Schritte: plan → validate → execute, mit einer prüfbaren Zwischendatei wie `changes.json`.
- **Gotchas-Abschnitt** in SKILL.md (agentskills.io: oft der wertvollste Inhalt). Jede Korrektur, die man dem Agenten geben musste, kommt dort hinzu.
- **Keine zeitabhängigen Angaben** („before August 2025 …“). Veraltetes kommt in einen Abschnitt „Old patterns“ in `<details>`.
- **Einheitliche Begriffe.** Pfade immer mit `/`. Ausführen und Lesen klar trennen („Run X“ oder „See X for …“). MCP-Werkzeuge voll qualifiziert angeben (`Server:tool`). Abhängigkeiten nicht als installiert voraussetzen.
- **Skripte:** „Solve, don't punt“, also Fehler selbst behandeln. Keine „voodoo constants“. Weitere Regeln von agentskills.io:
  - nicht interaktiv, das ist harte Pflicht
  - `--help`, klare Fehlermeldungen
  - strukturierte Ausgabe auf stdout, Diagnose auf stderr
  - idempotent, `--dry-run`
  - sinnvolle Exit-Codes, begrenzte Ausgabegröße
  - versionsgepinnte Einzelbefehle (`npx eslint@9.0.0`, `uvx ruff@0.8.0`)
  - Inline-Abhängigkeiten (PEP 723 mit `uv run`, Deno `npm:`-Specifier)
- **Evals zuerst** (Anthropic: „Create evaluations BEFORE writing extensive documentation“):
  - drei Szenarien, Baseline ohne Skill messen
  - mit Haiku, Sonnet und Opus testen
  - Vorgehen „Claude A“ (schreibt) und „Claude B“ (testet)
- **Eval-Format von agentskills.io:** `evals/evals.json` mit `prompt`, `expected_output`, `files` und `assertions`. Läufe mit und ohne Skill, dazu `grading.json`, `timing.json`, `benchmark.json` (Delta bei Pass-Rate, Zeit, Token).
- **Auslöser-Evals:** ~20 Anfragen, die Hälfte soll auslösen, die Hälfte nicht. Dazu Beinahe-Treffer, 3 Läufe je Anfrage, Trennung 60/40 in Trainings- und Validierungsmenge gegen Überanpassung.
- **Werkzeuge dafür:**
  - Anthropics `skill-creator`-Skill (https://github.com/anthropics/skills/tree/main/skills/skill-creator) automatisiert Evals, Benchmark, blinden A/B-Vergleich und Feinschliff der Beschreibung.
  - In Claude Code: `claude plugin eval` mit einem `tool_used: Skill`-Grader, `claude plugin validate .claude/skills` (ab v2.1.233) und `/skill-doctor`.

---

## 2. Wo Agents Projekt-Skills finden

| Agent | Projekt | Benutzer | `.agents/skills/`? | Rangfolge / Hinweise |
|---|---|---|---|---|
| **Claude Code** ([Doku](https://code.claude.com/docs/en/skills)) | `.claude/skills/<n>/SKILL.md`, ab Startordner aufwärts bis zur Repo-Wurzel. Verschachtelt in `<subdir>/.claude/skills/`, lädt bei erstem Zugriff auf eine Datei dort. Altformat `.claude/commands/*.md` | `~/.claude/skills/`. Dazu Enterprise (managed), Plugin (`/plugin:skill`), claude.ai-Konto, `--add-dir` | **Nein, nicht dokumentiert.** Die Memory-Seite sagt sogar: für AGENTS.md wird „anything under a `.agents/` directory“ nicht gelesen. Ein Symlink je Skill-Eintrag ist erlaubt | Enterprise > persönlich > Projekt. Ein Skill schlägt einen gleichnamigen `.claude/commands/`-Eintrag. Plugins haben eigene Namensräume. In Worktrees endet die Suche an der Worktree-Wurzel. Ab v2.1.277 gelten die Skills des Haupt-Checkouts, wenn der Worktree kein `.claude/skills` hat. Live-Reload, sonst `/reload-skills` |
| **OpenAI Codex** ([Doku](https://learn.chatgpt.com/docs/build-skills), CLI 0.175/0.176) | `.agents/skills/` in **jedem Ordner vom CWD bis zur Repo-Wurzel** | `$HOME/.agents/skills`. Admin `/etc/codex/skills`, System (gebündelt: skill-creator, skill-installer) | **Ja, das ist der einzige dokumentierte Ort.** `~/.codex/skills` wird nicht erwähnt ⚠ | Gleichnamige Skills werden nicht zusammengeführt, beide erscheinen. Keine Rangfolge dokumentiert. Abschalten per `[[skills.config]] enabled=false` in `~/.codex/config.toml`. Aufruf: `$skill` oder `/skills` |
| **Gemini CLI** ([Doku](https://geminicli.com/docs/cli/skills/), Stand 30.04.2026) | `.gemini/skills/` oder Alias `.agents/skills/` | `~/.gemini/skills/` oder `~/.agents/skills/` | **Ja, als Alias** | Eingebaut < Erweiterung < Benutzer < Workspace. Innerhalb einer Ebene schlägt `.agents/skills/` `.gemini/skills/`. Jede Aktivierung über `activate_skill` braucht eine **Bestätigung durch den Nutzer**. ⚠ Laut Banner wurde Gemini CLI für Nutzer ohne Bezahlstufe und Google One am 18.06.2026 durch Antigravity CLI ersetzt |
| **Google Antigravity** ([Doku](https://antigravity.google/docs/skills.md), ohne Datum) | `<workspace>/.agents/skills/` und jeder Elternordner bis zur Repo-Wurzel. Altpfad `.agent/skills` (⚠ nur Such-Snippet). Manifest `.agents/skills.json` für weitere Ordner | `~/.gemini/config/skills/` (schlägt `~/.agents/skills/`), `~/.agents/skills/`. Nur CLI: `~/.gemini/antigravity-cli/skills/`, `~/.gemini/skills/` | **Ja, der Standard** | Unterstützt **versionierte Ordner** `<paket>/<SemVer>/SKILL.md`, löst den Kanal `stable` oder sonst die höchste SemVer-Version auf. Remote-Agents lesen `.agents/skills` aus angehängten GitHub-Repos |
| **GitHub Copilot** (CLI, Cloud-Agent, Code Review, VS Code/VS/JetBrains; [Konzept](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills), [Anleitung](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/create-skills)) | `.github/skills`, `.claude/skills` **oder** `.agents/skills` | `~/.copilot/skills` oder `~/.agents/skills`. Cloud: `.copilot/skills` im Dotfiles-Repo | **Ja** | „Supported locations depend on the surface“. Keine Rangfolge dokumentiert ⚠ |
| **Cursor** | `cursor.com/docs/context/skills` leitet (308) auf **docs.grok.com/build/agents-window/skills** weiter. Dort, in der Doku zu „Grok Build“: `.agents/skills/` und `.cursor/skills/` | `~/.agents/skills/`, `~/.cursor/skills/` | **Ja** | Zur Kompatibilität liest es auch `.claude/skills/`, `.codex/skills/` und die Gegenstücke unter `~`. Rekursiv, verschachtelte Ordner gelten für ihren Teilbaum. ⚠ Wie Cursor und Grok Build zusammenhängen, erklärt die Seite nicht. Ab 2.4: `/migrate-to-skills` wandelt Rules und Commands in Skills (`.cursor/skills/`) um. Commands bekommen dabei `disable-model-invocation: true` |
| **VS Code** ([Doku](https://code.visualstudio.com/docs/copilot/customization/agent-skills), 15.12.2026) | „Workspace“ (geteilt) | „User“ | ⚠ Die genauen Pfade stehen auf der Seite nicht, die Referenzseite gab 404 | Skills von MCP-Servern brauchen eine Freigabe |

**Konvention für Implementierer** (https://agentskills.io/client-implementation/adding-skills-support): Jeder Client soll seinen eigenen Ordner **und** `.agents/skills/` durchsuchen, auf Projekt- und auf Benutzerebene. Zitat: „The `.agents/skills/` paths have emerged as a widely-adopted convention for cross-client skill sharing“. Die Spezifikation selbst schreibt **keinen** Ort vor. Manche Clients lesen zusätzlich `.claude/skills/` „for pragmatic compatibility“. Bei Namenskollisionen gilt als „universal convention“: **Projekt schlägt Benutzer**. Auf derselben Ebene ist die Reihenfolge frei, aber deterministisch, und eine Warnung soll erscheinen. Laut `gh skill install` teilen sich „several agents“ projektweit `.agents/skills`.

> **Folgerung:** Kein einzelner Ort erreicht alle. `.agents/skills/` erreichen Codex, Gemini CLI, Antigravity, Copilot und Cursor (⚠ belegt nur über die Grok-Build-Doku, auf die cursor.com weiterleitet), aber **nicht Claude Code**. `.claude/skills/` erreichen Claude Code, Copilot und Cursor (gleicher Vorbehalt), aber nicht Codex und nicht Gemini. Für Claude Code braucht es also `.claude/skills/` (Kopie oder Symlink). Achtung: Symlinks auf Windows brauchen Developer Mode oder `core.symlinks`, siehe Abschnitt 3.

**Commands und Skills in Claude Code:** „Custom commands have been merged into skills.“ `.claude/commands/deploy.md` und `.claude/skills/deploy/SKILL.md` ergeben beide `/deploy`. Bei Namensgleichheit gewinnt der Skill. Command-Dateien kann Claude jetzt **auch selbst aufrufen**. Wer das nicht will, setzt `disable-model-invocation: true`. Command-Dateien nehmen dasselbe Frontmatter an, außer `name` und `paths`. Das Glossar nennt Skills den „recommended successor to custom commands“. ⚠ Version und Datum der Zusammenlegung fand ich nicht.

---

## 3. AGENTS.md

- **Was es ist:** https://agents.md, ohne Datum auf der Seite. „A README for agents“: offenes Markdown-Format ohne Pflichtfelder und ohne Schema, für Build- und Test-Befehle, Konventionen und Ähnliches.
- **Träger:** die **Agentic AI Foundation unter der Linux Foundation** („AGENTS.md a Series of LF Projects, LLC“).
- **Wer es liest** (Liste auf der Seite, die sich selbst als unvollständig bezeichnet): OpenAI Codex, Google Jules, Factory, Aider (`read: AGENTS.md`), goose, opencode, Zed, Warp, VS Code, Devin, UiPath, JetBrains Junie, Amp, Cursor, RooCode, Gemini CLI (per `.gemini/settings.json` umstellbar), Kilo Code, Phoenix, Semgrep, GitHub Copilot Coding Agent, Ona, Windsurf, Augment Code.
- **Verschachtelung:** Eine AGENTS.md je Teilprojekt ist möglich. „The closest AGENTS.md to the edited file wins; explicit user chat prompts override everything.“ Migration: alte Datei umbenennen und den alten Namen als Symlink anlegen.
- **Codex im Detail** (https://learn.chatgpt.com/docs/agent-configuration/agents-md, ohne Version):
  - Global: `~/.codex/AGENTS.override.md`, sonst `AGENTS.md`.
  - Projekt: Codex geht von der Repo-Wurzel **hinab** bis zum CWD. Je Ordner höchstens eine Datei, in der Reihenfolge `AGENTS.override.md` → `AGENTS.md` → `project_doc_fallback_filenames`.
  - Die Dateien werden ab der Wurzel aneinandergehängt. Spätere, also nähere, haben Vorrang.
  - Grenze: `project_doc_max_bytes` mit Standard **32 KiB**. Die Kette wird einmal pro Lauf aufgebaut.
- **Claude Code** (https://code.claude.com/docs/en/memory) liest AGENTS.md jetzt **selbst**, ab **v2.1.277**. Das macht ein eingebautes Plugin `cc-plugin-agents-md@builtin`.
  - Standard `claude-md-or-agents-md`: AGENTS.md wird nur gelesen, wenn im Arbeitsordner oder darüber **kein** `CLAUDE.md`, `.claude/CLAUDE.md` oder `CLAUDE.local.md` liegt. Achtung: Schon ein lokales `CLAUDE.local.md` schaltet AGENTS.md ab.
  - `claude-md-and-agents-md` lädt beide, je Ordner erst CLAUDE.md, dann AGENTS.md, ohne Duplikate. Einstellbar per `/config` oder in den Benutzer- oder Managed-Einstellungen, **nicht** in den Projekt-Einstellungen.
  - Gelesen werden `AGENTS.md` und `.claude/AGENTS.md` im CWD und darüber. AGENTS.md in Unterordnern lädt, sobald Claude dort eine Datei liest.
  - **Nicht** gelesen werden `AGENTS.local.md`, `AGENTS.override.md` und alles unter `.agents/`.
  - **Empfohlenes Muster**, wenn es auch eine CLAUDE.md gibt: `@AGENTS.md` als Import in CLAUDE.md, darunter die Claude-spezifischen Regeln. Ein Symlink `CLAUDE.md → AGENTS.md` geht auch, die Doku rät aber ab, sobald jemand auf **Windows** arbeitet: Ohne `core.symlinks` checkt Git den Link als einzeilige Textdatei aus.
  - `@`-Imports: Pfade relativ zur importierenden Datei, höchstens 4 Ebenen. Für Imports außerhalb des Arbeitsordners erscheint beim ersten Mal ein Freigabedialog.
  - Ziel: unter 200 Zeilen je CLAUDE.md. Mehrstufige Abläufe gehören in Skills oder in Regeln mit Pfadbezug (`.claude/rules/` mit `paths:`).
- Hinweis für dieses Projekt: Minimap nutzt bereits `CLAUDE.md` mit `@AGENTS.md`, das ist das dokumentierte Muster.

---

## 4. Sicherheit und Vertrauen

**Anthropic, Plattform** (https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview, Abschnitt „Security considerations“):
- „Use Skills only from trusted sources“.
- Alle mitgelieferten Dateien prüfen: SKILL.md, Skripte, Bilder.
- Externe URLs sind besonders riskant, weil abhängige Inhalte sich ändern können.
- Gefahren: Tool-Missbrauch und Datenabfluss.
- „Treat like installing software.“
- Enterprise: Skill-Inhalte werden gescannt, aber nur bei Uploads über claude.ai oder Cowork, nicht über die API.

**Claude Code:**
- **Workspace-Trust-Dialog**, wenn eine interaktive Sitzung in einem noch nicht vertrauten Ordner startet. Das Vertrauen gilt für die Git-Repo-Wurzel, in Worktrees für die Wurzel des Haupt-Checkouts. In `-p`- und SDK-Läufen erscheint **kein** Dialog. Quellen: https://code.claude.com/docs/en/security, https://code.claude.com/docs/en/permissions
- Tabelle „What runs before you trust a folder“: Die **`hooks` und `allowed-tools` eines Projekt-Skills werden auch ohne Vertrauen angewendet**, also wenn nur ein Elternordner vertraut ist oder bei `-p`/SDK. `permissions.allow` aus `.claude/settings.json` wartet dagegen auf das Vertrauen.
- Skills-Doku wörtlich: „Claude Code applies a project skill's `allowed-tools` even in a `-p` run in a folder you've never trusted. A skill can grant itself broad tool access, so review the `allowed-tools` of skills checked into a repository before you run Claude Code there.“
- Gegenmittel:
  - `--bare` (überspringt Projekt-Skills, Hooks und `.mcp.json`)
  - `--setting-sources user`
  - `disableSkillShellExecution`
  - Deny-Regeln `Skill(name)` oder `Skill(name *)`
  - `skillOverrides` (`off`/`name-only`/…), auch für Skills in einem geteilten Repo, ohne deren Datei zu ändern
  - `allowManagedPermissionRulesOnly` gilt ab v2.1.282 auch für Projekt- und persönliche Skills
  - Im Auto-Modus wird ein `allow` aus Hooks eines Skills ignoriert (ab v2.1.345)
- **Hinweis zum Projekt:** Laut `AGENTS.md` soll Minimap zurückhaltend gegenüber Claude Code sein (ADR 0028). Ein generierter Projekt-Skill mit `allowed-tools`, `hooks` oder `` !`cmd` `` greift deshalb faktisch in die Berechtigungen ein. Das ist eine Produktfrage.

**Andere Clients:**
- **GitHub Copilot:** „Only pre-approve `shell` or `bash` if you have reviewed the skill and any referenced scripts and fully trust their source“. GitHub prüft Skills nicht und rät, vor der Installation `gh skill preview` zu nutzen.
- **Gemini CLI:** Jede Aktivierung braucht eine Bestätigung mit Name, Zweck und Pfad. Danach darf das Modell den ganzen Skill-Ordner lesen.
- **Codex:** `[skills.bundled]` wirkt nur in einer vertrauten Projekt-Konfiguration. `allow_implicit_invocation: false` stoppt den automatischen Aufruf. Eigener Sicherheitsabschnitt: keiner.
- **VS Code:** „Only reuse skills you trust“.
- **agentskills.io (für Implementierer):** Projekt-Skills hinter eine Vertrauensprüfung legen, „This prevents untrusted repositories from silently injecting instructions“. Skill-Ordner für Lesezugriffe freigeben, damit nicht jede Referenz einen Dialog auslöst. Skills mit `disable-model-invocation` ganz aus dem Katalog nehmen, statt sie erst bei der Aktivierung zu blockieren.

**Skills zum Einrichten eines Repos („set up this project after cloning“):** ⚠ **Keine Primärquelle gefunden**, die einen Setup- oder Onboarding-Skill als Muster empfiehlt. Was es offiziell gibt:
- Claude Code **`Setup`-Hook** (seit v2.1.10 vom 17.01.2026): läuft mit `claude --init-only`, `claude -p --init` oder `--maintenance`, „for one-time dependency installation or scheduled cleanup that you trigger explicitly from CI or scripts“. Für die Einrichtung je Sitzung (`npm install`) ist ein **`SessionStart`-Hook** gedacht (https://code.claude.com/docs/en/hooks#setup, https://code.claude.com/docs/en/cloud-environments).
- Die Claude-Code-Best-Practices nennen als Beispiel einen Release-Skill mit `disable-model-invocation: true`. Grundsatz: Workflows mit Seiteneffekten nur per `/name` starten (https://code.claude.com/docs/en/best-practices).
- Die Doku kennt Skripte, die bei der ersten Nutzung prüfen und bei Bedarf nachinstallieren („check for the dependency on first use and install on miss“).
- Community-Setup-Skills (skills.sh, tessl u. a.) sind Drittanbieter und nicht ausgewertet.

> **Folgerung:** Ein Setup-Skill mit Seiteneffekten sollte `disable-model-invocation: true` setzen und auf `allowed-tools` mit breitem `Bash` verzichten. Er sollte idempotente, nicht interaktive Skripte mit `--dry-run` nutzen und jeden Schritt im Body benennen, damit der Nutzer ihn sieht und bestätigt.

---

## 5. Skills programmatisch erzeugen, versionieren und synchron halten

**Erzeugen:**
- Anthropic: „Claude models handle the Skill format and structure natively“. Der Rat ist, Skills aus einer echten, gelösten Aufgabe zu gewinnen und danach mit einer frischen Instanz zu testen.
- agentskills.io warnt ausdrücklich davor, ein LLM einen Skill **ohne Domänenkontext** erzeugen zu lassen: Das ergibt „vague, generic procedures“. Besser ist es, aus **Projektartefakten** zu synthetisieren: Runbooks, Styleguides, Schemas und Konfiguration, Review-Kommentare, Issues, Git-Historie, Fehlerfälle. Danach folgt mindestens eine Runde „execute-then-revise“.
- Eine Workflow-Definition als Quelle passt genau zu diesem Rat.

**Validieren:**
- `skills-ref validate` (Spezifikation)
- `claude plugin validate .claude/skills` (Claude Code ≥ 2.1.233)
- Clients sollen **nachsichtig** laden: Namensabweichung oder mehr als 64 Zeichen ergeben nur eine Warnung. Fehlt die Beschreibung oder ist das YAML kaputt, wird der Skill übersprungen.
- Häufige YAML-Falle: unquotierte Doppelpunkte in `description`. Ein Generator sollte YAML-Werte immer quoten oder als Block-Scalar schreiben.

**Versionieren:**
- Die Spezifikation hat **kein Versionsfeld**. Ihr eigenes Beispiel legt `version` in `metadata` ab (`metadata: { author, version: "1.0" }`).
- **Claude API, Skills API** (https://platform.claude.com/docs/en/build-with-claude/skills-guide, Header `anthropic-version: 2026-10-21`):
  - `POST /v1/skills` und `POST /v1/skills/{id}/versions`. Jede Version ist ein **vollständiger Snapshot**, weggelassene Dateien werden nicht übernommen.
  - Version-IDs der Form `skver_…`, Anthropic-Skills haben Datumsversionen wie `20251013`. Referenz per ID oder `"latest"`.
  - Grenzen: 30 MB unkomprimiert, höchstens 20 Skills je Request. Hilfen: `files_from_dir()` (Python), `Upload::from_dir()` (Rust) und `ant apply <dir>` (CLI).
  - Die Skills API ist jetzt GA: Der Abschnitt „Migrate from `skills-2025-10-02`“ sagt, den Beta-Header zu entfernen.
  - Abschnitt „Version management strategy“, wörtlich: „**For production:** pin a specific version, so Skill updates never change your deployed behavior.“ Mit `latest` ändert ein Upload von irgendwem im Workspace sofort, was Produktion ausführt. Gepinnte Versionen helfen zudem dem Prompt-Caching.
- **Anthropic „Skills for enterprise“** (https://platform.claude.com/docs/en/agents-and-tools/agent-skills/enterprise):
  - „Store Skill directories in Git“: Historie, Review per PR, Rollback.
  - „Maintain Skill source files in Git as the single source of truth … implement your own synchronization process“ für mehrere Oberflächen.
  - Versionierung: Produktion pinnen. Vor der Freigabe die ganze Eval-Suite laufen lassen. Jedes Update gilt als neues Deployment mit vollem Security-Review. Die Vorversion als Rollback behalten. Checksummen geprüfter Skills beim Deployment verifizieren und Commits signieren.
  - Lebenszyklus Plan → Create & review → Test → Deploy → Monitor → Iterate/deprecate. Autor und Reviewer sind verschiedene Personen. Es gibt Tests „in isolation“ und auf „coexistence“ mit den übrigen Skills, also ob ein neuer Skill anderen die Auslöser wegnimmt.
  - Je Skill 3–5 Eval-Anfragen, die auslösen sollen, nicht auslösen sollen oder Grenzfälle sind, getestet mit Haiku, Sonnet und Opus.
  - Registry je Skill: Zweck, Owner, Version, Abhängigkeiten, Eval-Status.
  - Gleichzeitig geladene Skills begrenzen, weil die Trefferquote sinkt. „Start specific, consolidate later“.
  - Risiko-Checkliste: Skripte, Manipulation von Anweisungen, MCP-Verweise, Netzzugriffe, Credentials, Dateisystem-Reichweite, Tool-Aufrufe.
- **GitHub CLI `gh skill`** (Preview, ab gh 2.90.0, Changelog 16./17.04.2026, ⚠ Datum nur aus den URLs der Suchtreffer: https://github.blog/changelog/2026-04-16-manage-agent-skills-with-github-cli/):
  - `install` mit `@tag` oder `@sha` und `--pin`. Ohne Angabe gilt das neueste Release, sonst der HEAD des Standard-Branchs.
  - Ein installierter Skill bekommt **Herkunfts-Metadaten ins Frontmatter geschrieben**. Damit erkennt `gh skill update` Änderungen. ⚠ Die Feldnamen sind nicht dokumentiert.
  - Für mehr als 50 Agents über `--agent`/`--scope` (https://cli.github.com/manual/gh_skill_install).
- **Antigravity:** versionierte Ordner `<paket>/<SemVer>/SKILL.md` mit Kanal `stable`.
- **Codex:** Laut Doku sind Plugins der Weg, eigene Skills zu verteilen. Claude Code verteilt über committetes `.claude/skills/`, Plugins oder Managed Settings.

**Synchron halten:**
- Anthropic schreibt Git als einzige Quelle der Wahrheit vor und überlässt den Abgleich ausdrücklich dem Betreiber („implement your own synchronization process“).
- ⚠ **Keine Primärquelle** beschreibt, wie man Skills aus einer *anderen* Quelle (etwa einer Workflow-Definition) erzeugt und synchron hält.
- Nahe Bausteine:
  - Claude Code lädt Skill-Ordner live neu.
  - Herkunfts-Metadaten im Frontmatter (`gh skill`) und `metadata` als Ort für eigene Schlüssel. Die Spezifikation rät zu „reasonably unique“ Schlüsselnamen, z. B. mit Präfix `minimap-…`.
  - `skillOverrides` in Claude Code steuert Skills, ohne die Datei zu ändern.
  - Die Spezifikation erlaubt beliebige weitere Dateien im Skill-Ordner, also auch eine Generator-Markierung.
- Claude Code: Ein Skill bleibt nach dem Aufruf im Kontext und wird nicht neu gelesen. Eine Neugenerierung wirkt daher erst beim nächsten Aufruf.

---

## Offene oder unbestätigte Punkte

1. Ob Claude Code `.agents/skills/` liest: nicht dokumentiert. Geprüft wurde die ganze Skills-Seite (beide Teile), die Doku-Suche nach „.agents/skills“ (Treffer nennen nur `.claude/skills/`, auch die SDK-Seite „Verify filesystem location“) und die Memory-Seite („anything under a `.agents/` directory“ wird nicht gelesen). Der erste Teil der Skills-Seite lief allerdings über eine Zusammenfassung, nicht über eine wörtliche Suche.
2. Codex `~/.codex/skills`: auf der aktuellen Seite nicht erwähnt, möglicherweise veraltet.
3. Cursor: Die offizielle URL leitet auf Grok-Build-Doku weiter. Wie die beiden zusammenhängen, ist unklar.
4. VS Code: genaue Skill-Pfade und die Einstellung `chat.agentSkillsLocations` nicht bestätigt (Referenzseite 404).
5. Rangfolge bei Namensgleichheit in Copilot und Codex: nicht dokumentiert.
6. Version und Datum der Zusammenlegung von Commands und Skills in Claude Code: nicht gefunden.
7. Feldnamen der Herkunfts-Metadaten von `gh skill` und der Zusammenhang von `@version` und `--pin`: nicht dokumentiert.
8. Offizielle Muster für Setup- oder Onboarding-Skills und für die Erzeugung von Skills aus einer Nicht-Git-Quelle: nicht gefunden. Gelesen wurden die Skills-Guide-Seite ganz und die Enterprise-Seite.
10. Herkunft einzelner Angaben: Das Antigravity-Altpfad `.agent/skills` stammt aus einem Such-Snippet, nicht von der abgerufenen Seite. Die `gh skill`-Changelog-Daten (16./17.04.2026) stammen aus den URLs der Suchtreffer, die Seite selbst ist nicht abgerufen.
9. Stilkonflikt bei der Beschreibung: Anthropic verlangt die dritte Person, agentskills.io den Imperativ.
