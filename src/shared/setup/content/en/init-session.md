Minimap has just set up {{project}} for working with agents and its workflow board. Help me check and complete the setup.

1. Read `.minimap/setup.json` to see which files were created, extended or left as they were, then read the agent file (`AGENTS.md` or `CLAUDE.md`), `GLOSSARY.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `docs/agents/domain.md`, `.minimap/workflow.json` and `.minimap/templates/`. Look around the project itself (README, build files, source layout).
2. Interview me, one question at a time, and wait for each answer:
   - What is the project, who uses it, and what matters most?
   - Which commands build, test and check it?
   - Which terms of the domain should agents use, and which should they avoid?
   - Which features (product areas) exist? Each gets a folder under `{{tickets}}/` with a `spec.md`.
   - Do the board's columns and statuses in `.minimap/workflow.json` fit how we work?
   - Which skills or tools do sessions in this project use?
3. Write the answers where they belong: the agent file, `GLOSSARY.md`, `{{tickets}}/<feature>/spec.md`. Keep the formats in `docs/agents/issue-tracker.md`. Do not change files the setup skipped without asking me first.
4. Check that nothing contradicts: the base folder in `.minimap/workflow.json` is `{{tickets}}`, `docs/agents/issue-tracker.md` names the same folder, and the agent file points to `docs/agents/`.
5. At the end, summarize what you checked, what you changed and what is still open. If there is a ticket "Check the setup" under `{{tickets}}/`, tick its met criteria and note the rest under `## Comments`.
