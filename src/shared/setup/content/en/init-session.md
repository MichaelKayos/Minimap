Minimap has just set up {{project}} for working with agents and its workflow board. Help me check and complete the setup.

1. Read `.minimap/setup.json` to see which files were created, extended or left as they were, then read the agent file named in `agentFile`, `GLOSSARY.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `docs/agents/domain.md`, `.minimap/workflow.json` and `.minimap/templates/`. Look around the project itself (README, build files, source layout).
2. Interview me, {{baustein:eine-frage}}, and wait for each answer. For each question, first propose an answer from what you found, so I only confirm or correct it. If I don't know, note it as open and move on:
   - What is the project, who uses it, and what matters most?
   - Which commands build, test and check it?
   - Which terms of the domain should agents use, and which should they avoid?
   - Which features (product areas) exist? Each gets a folder under `{{tickets}}/` with a `spec.md`.
   - Do the board's columns, and which status goes to which column (`mapping` in `.minimap/workflow.json`), fit how we work? The status words themselves stay as in `docs/agents/triage-labels.md`.
   - Which skills or tools do sessions in this project use?
   - Does a new worktree need more than the install from the lockfile, such as further commands or ignored files like `.env`? Then suggest `.minimap/worktree.json` and `.worktreeinclude` as described in `docs/agents/issue-tracker.md`. Both are optional.
3. Write the answers where they belong: the agent file, `GLOSSARY.md`, `{{tickets}}/<feature>/spec.md`. Keep the formats in `docs/agents/issue-tracker.md`. Before writing, show me each change and wait for my OK. Files that existed before the setup (`mode` `skipped` or `section` in `.minimap/setup.json`) are mine: only add to them, never rewrite or reorder them, and only after I agree. Do not commit.
4. Check that nothing contradicts: the base folder in `.minimap/workflow.json` is `{{tickets}}`, `docs/agents/issue-tracker.md` names the same folder, the agent file points to `docs/agents/`, every feature folder has a `spec.md` with `title` and `description` in its frontmatter, and every ticket, wayfinding tickets included, has a `# NN: Title` heading and a `**Status:**` line, with `**Type:**` and `**Blocked by:**` in bold as well where present, as `docs/agents/issue-tracker.md` describes.
5. At the end, summarize what you checked, what you changed and what is still open. Then open `{{tickets}}/getting-started/issues/01-check-the-setup.md` if it exists, tick the criteria that are met, and note the rest under `## Comments`. If all are ticked, move it to the review column as described under "Closing implementation tickets" in `docs/agents/issue-tracker.md`.
