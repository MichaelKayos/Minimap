# Ticket fields

By default, each ticket lives in `.scratch/<area>/issues/`. The number at the start of its filename identifies it within the feature.

## Structure

| Field | Meaning |
| --- | --- |
| First H1 | Number and title |
| What to build | Expected result on the card |
| Type | `task`, `bug`, `research`, `prototype`, `grilling` or `review` |
| Blocked by | Dependencies such as `01, 02` or `sessions/28`, if any |
| Status | Triage or work status |
| Acceptance criteria | Checks in a Markdown checklist |
| Comments | History and questions |

## Example

```markdown
# 03: Fix spelling

**What to build:** Correct the home page greeting.

**Type:** task

**Status:** ready-for-agent

## Acceptance criteria

- [ ] The home page says Welcome.

## Comments
```

## Triage

| Value in the file | Status menu label |
| --- | --- |
| `needs-triage` | untriaged |
| `needs-info` | waiting for details |
| `ready-for-agent` | ready for an agent |
| `ready-for-human` | for a human |
| `wontfix` | dropped |

Other values include `claimed` for work in progress, `resolved` for closed tickets and `archived` for archived tickets.

[Your first ticket](first.md)
