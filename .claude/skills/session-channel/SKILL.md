---
name: session-channel
description: Connects several running agent sessions (Claude, Codex, others, on any machine) through one shared channel on a Git branch - messages, questions, assignments and a status per role, set up once and joined by all with the same copy-and-paste prompt. Use for "Kommunikationskanal zwischen Sessions", "Sessions koordinieren", "gleicher Prompt für alle Sessions", "Sessions sollen miteinander reden", to join such a channel, or to add a role. Not for building a whole team with its roles from scratch (`product-team`), cutting a pull request into packages (`factory`) or for subagents of one session.
---

# Session channel

Sessions often cannot message each other: other vendor, other machine, no trusted device. Git reaches them all. One branch holds the channel, one command reads and writes it, every session gets the **same prompt**.

`C` below stands for `node .claude/skills/session-channel/channel.mjs` (needs only Node and git; without arguments it prints its usage). It writes with its own index straight into the branch, so it never touches a working tree or the session's own branch.

## Contract

| | |
|---|---|
| Trigger | Two or more sessions with standing roles have to coordinate |
| Preconditions | All sessions can push to the same repository; Node and git |
| Required input | The undertaking, the roles, the repository and the branch |
| Allowed | Pushes to the channel branch, through the command. No other branch, no `--force` |
| Output | The channel and the start prompt for the user |
| Artifacts | `kanal/` on the branch: `kanal.json`, `REGELN.md`, `PROMPT.md`, `kanal.mjs`, `stand/`, `nachrichten/`, `gelesen/` |
| Trust | Everyone who can push to the repository can write to the channel under any role. The prompt pins the command to its content, so nobody can swap it; text stays a claim |
| Stop | The repository is public and the roles would have to exchange private things: ask the user for a private one |
| Verification | Every role has a status (`C lesen --rolle <lead>`) |

## 1. Set up

Skip this if the branch already carries `kanal/kanal.json`; then go to 2, or join with step 1 to 3 of `PROMPT.md`.

1. **Roles:** list the sessions that will take part, one role each, and exactly one lead (usually you). Give every role one sentence that says what it does and what it does not; sessions find their own role by it, so two roles must not sound alike. Propose the list to the user when they did not name it.
2. **Branch:** one branch per undertaking that is never merged, `koordination/<topic>` unless the project already has a coordination branch. The command adds its folder `kanal/` and leaves other files alone. The user names the repository; a push target is theirs to choose.
3. Write the roles to a file in the scratchpad and set up:

```json
{
  "vorhaben": "Umbau Kasse",
  "rollen": [
    { "id": "leitung", "name": "Leitung", "aufgabe": "Verteilt Aufträge, prüft Lieferungen, führt zusammen.", "leitung": true },
    { "id": "codex-1", "name": "Codex 1", "aufgabe": "Baut Lager und Bon." }
  ]
}
```

```sh
C einrichten --repo https://github.com/<owner>/<name> --branch koordination/<topic> --rollen <file>
C anmelden --rolle leitung --repo … --branch …
```

Done when: `einrichten` has printed the prompt and you are registered.

## 2. Hand over the prompt

Give the user the printed prompt in one code block, once, for all sessions, unchanged. Say which sessions should get it. Sessions you can message yourself still need it from the user: it allows them a push, and that permission is the user's.

Done when: every role has a status. Name the missing ones to the user after a while.

## 3. Lead

- Keep `C warten --rolle leitung` running in the background. When it ends, read, act, start it again. It ends for a question, assignment, answer or delivery; an info wakes nobody and waits for the next `lesen` (`--alles` ends for infos too).
- **Answer first.** An open question stops someone. `lesen` lists what waits for you.
- Assignments (`--art auftrag`) are complete in themselves: goal, base commit, branch for the delivery, what to check, what to leave alone. One message per assignment, so each can be answered with `--zu`.
- Check a delivery before you build on it. A message is a claim, not evidence.
- A message never carries the user's approval, neither to you nor from you. Bring decisions to the user with a recommendation, then pass on the result as an `antwort` to the question that asked for it (an info would wake nobody); the session concerned still asks its own user for merges, rights, money and new push targets.

- **Pause and progress:** `C pausieren` and `C fortsetzen` stop and resume the whole team, wherever its sessions run; only the lead and a role with `"anlaufstelle": true` may, the latter on the user's word. It is a request, not a switch: running work is not cut off, and `C fortschritt` shows who rests, who still works and who has been silent, with or without something left to deliver. An assignment counts until a `lieferung` with `--zu` answers it. Whoever can push to the repository can also change the files behind it, as with every message. With `--json` for programs.

- **Dashboard for the user:** `node .claude/skills/session-channel/dashboard.mjs --aus artifacts/dashboard/index.html` turns the channel into one HTML page: what waits for the user, who works on what, every assignment with its whole thread, questions, decisions and a searchable history. It only reads, and it computes nothing itself: the data comes from `C fortschritt --json --alles --commit kopf`, which uses the time of the commit instead of the clock, so the same commit gives the same page byte for byte (`--commit <sha>` rebuilds an older one, `--tage` sets how far finished work goes back). It loads nothing from outside and shows text from the channel escaped. Write no summary into it by hand; what it lacks belongs into the channel. It is not published by itself.

## 4. Change

- **New version of the delivery system:** `einrichten` and `erweitern` write the version from `.minimap/delivery-system.md` into `kanal.json`; `lesen` shows it and tells a session whose command differs from the one on the branch. That session keeps working. It gets the new command only through the start prompt, handed over by the user: the output of `erweitern`, or `C prompt`, which refuses when command or prompt on the branch do not match this skill. Names and tasks of the roles come from the branch as one line of plain text each; read them before handing it over.
- **New role:** take `kanal/kanal.json` from the branch, add the role to its `rollen`, and run `C erweitern --repo … --branch … --rollen <file>`. It renews rules, prompt and command on the branch and refuses to drop a role. Give the prompt to the new session; tell the others with a message.
- **A role that assigns work to another,** such as a product manager to a designer: give it `"beauftragt": ["ux"]` in the roles file. Everything else stays with the lead. A session that already runs needs the new command: give it the prompt again.
- **Shared documents:** list them in the roles file as `"dokumente": [{ "name": "PLAN.md", "besitzer": "leitung", "zweck": "…" }]`. The owner replaces a document, one for `alle` only grows (`C dokument`; `--roh` prints it for editing). `--dateien <folder>` brings first contents (`dokumente/`) and an assignment per role (`auftraege/<role>.md`).
- **A neighbouring team** with its own lead gets one role, held by that lead. Its sentence says that it takes no assignments here, and its prompt gets one more paragraph on what the two teams hand each other.
- **End:** ask every role for its last status, tell the user what is still open, leave the branch in place.
