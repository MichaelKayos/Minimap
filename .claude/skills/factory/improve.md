# How the factory improves itself

Two circles. The run is never slowed down by the skill, and the skill never grants itself anything.

**During the run.** Observations go into the build report with time and evidence. A rule that is missing goes into the briefs of this run at once, if work is blocked or the same finding comes twice; it may only make things stricter. The files of this skill stay as they are.

**After each milestone.** A fresh subagent, not a department, measures from Git, the run files and CI:

| Measure | How |
| --- | --- |
| Merge to verdict | median, in minutes |
| Free at first review | packages without P0 or P1, of all |
| Found where | findings by first finder: writer's checks, merged checks, CI, review, release, user |
| Rework | fix merges per package |
| Idle | departments without work while P0 or P1 were open |
| Done twice | the same ticket, finding or diagnosis in two sessions |
| User had to ask | messages that asked for state, titles or an overview |
| Cost | `usage.cost_usd` from `get_session` per department, per released package |

It asks the departments one thing each: what cost time, what was missing, which rule helped, which did not. Then it proposes **at most three** changes, each with evidence, the measure it should move, and the date or run at which it is checked.

**Trying a change.** Run the cases it touches in [evals.json](evals.json) in fresh context, with the old and the new text, more than once. Add a case for the failure that caused the change. Keep it only if the new text does better and nothing else does worse.

**Landing it.** Its own commit, reviewed like code, merged by the user. One line in [learned.md](learned.md). A rule in means a rule out, or a reason why not: `SKILL.md` stays under 130 lines. With each new model, leave one rule or one department out on trial; what nobody misses goes.

**Only the user changes** permissions, push targets, gates, the three releases, budgets, hooks, CI, lists of exceptions, this section and what an eval expects.

What concerns more than the factory goes to `improve-value-stream`; the retrospective of a pull request is `pr-retro`. It sees only the transcripts of its own machine, so every department leaves its look back in its run branch before it is archived.
