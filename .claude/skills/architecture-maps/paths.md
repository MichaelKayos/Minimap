# Path map

Trace one real call from its trigger to its last receiver, then back.

1. Start at the component that takes the input and follow the calls: composable, store, `src/renderer/src/app/api.ts`, contract entry, route, function, port, adapter, external program.
2. For the way back start at the adapter's output, not at the request: events, the function that applies them, the send to the window, the store or composable that updates the view.
3. Note what branches off: storage before sending, queues, approvals, observers that read the same events.

**All other ways to the same target:** find them from the target backwards. List the callers of the port and of the CLI call IDs (`src/main/cli-calls/`), then follow each caller to its trigger and to whoever receives the answer. Triggers sit outside the window too: remote control, workflows, automations, autopilot, extensions, MCP tools.

Also list what looks like a way and is none: a port wired to an empty implementation, an API that only lists. Name these on the page.

**Picture 1**: the main path, one zone per process, steps numbered in both directions. **Picture 2**: one row per trigger, grouped by call: trigger, call, program, receiver.

Complete when every caller of the target port appears in a row or in the list of non-ways.
