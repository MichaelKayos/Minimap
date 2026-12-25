# Run files

The state of a run lives in small JSON files, not in messages. **One file, one writer, one branch**, so nobody waits and nothing collides. `npm run leitstand -- zeigen` reads them all and computes the overview; `pruefen` names every broken field.

`lauf.json` belongs to the Art-Director, on the branch `factory/<undertaking>/art-director`, committed and pushed after every change. `npm run leitstand -- neu <file>` creates it, the other commands change it (`hilfe`). Run files name sessions, pages and cost, so they never go into the branch of a pull request, not even once: history keeps them. Beside it lies `absprache.md`: releases, stops, cost limit, push targets and test bench as agreed, and the filled-in prompt of every department.

```json
{
  "title": "Kasse umbauen",
  "goal": "Bestellungen laufen auch ohne Netz weiter.",
  "page": "<address of the control room>",
  "summary": {
    "updated": "2026-01-05T10:30:00Z",
    "headline": "Die Kasse läuft ohne Netz, es fehlt der Bondruck.",
    "where": ["Der erste von vier Meilensteinen ist gebaut: 12 von 40 Tickets."],
    "stuck": ["Der Drucker meldet Fehler zu spät. In Arbeit."]
  },
  "pace": "weiter",
  "strands": [
    {
      "id": "kasse",
      "title": "Kasse (#12)",
      "benefit": "Verkaufen geht immer.",
      "stand": "origin/pr-12/stand",
      "metrics": { "next": "drei, sobald der Drucker da ist" },
      "milestones": [
        { "title": "1 · Ohne Netz bestellen", "tickets": ["kasse/04", "kasse/05"], "total": 2, "built": 2, "proven": 1, "delivered": 0 }
      ]
    }
  ],
  "cost": { "usd": 120, "note": "Verbrauch bisher zu Listenpreisen" },
  "recent": ["Bestellen ohne Netz ist fertig."],
  "stand": "origin/pr-12/stand",
  "main": "origin/main",
  "staleHours": 2,
  "maxUnreviewed": 4,
  "departments": [
    { "id": "bau", "title": "Bau", "branch": "origin/factory/kasse/bau", "file": ".scratch/kasse/factory/bau.json" }
  ],
  "packages": [{ "id": "offline", "title": "Bestellen ohne Netz", "benefit": "Die Kasse nimmt weiter an." }],
  "questions": [
    {
      "id": "dauer",
      "short": "Wie lange Bestellungen bleiben",
      "text": "Wie lange bleiben Bestellungen auf dem Gerät?",
      "recommendation": "30 Tage",
      "why": "Länger braucht mehr Platz.",
      "blocks": "zwei Tickets im nächsten Meilenstein"
    }
  ]
}
```

- `summary` and `recent` are for someone who has not followed the run: plain sentences, no finding numbers, no commits. `stuck` says what is being done about it; left empty, the page names the open P0 and P1 there.
- `strands` holds **every** milestone of the whole undertaking, also those not begun. A milestone or its strand names all its `tickets` (`<area>/<number>`, with the file name `<area>/<number>-<slug>` where a number is taken twice) and `stand`, the branch they are built on; without `stand` the one of the strand, then of the run counts. `zaehlen` computes the numbers: a ticket is built when its merge on `stand` begins with it, a package reports its merge or its `stage` is `build`; `verify` is proven, closed on `main` is delivered. Without `tickets` set `total`, `built`, `proven` and `delivered` yourself.
- `metrics` of a strand shows how big the pull request is, beside the bar. `zaehlen` writes `ready` (open, `ready-for-agent`, in no package that is `started`, every blocker met, every pull request under `**Wartet auf:**` already in `stand`), `yours` (tickets outside the strand that only the user can solve and that hold some of it), `criteria` (`{ done, total }`) and `areas` (largest first; a `title` you change stays). A blocker is met when it is built in the same strand, or closed or in review on `stand`. A number that cannot be proven is left out. `next` is yours: what frees more, as a short phrase (`strang <id> --metriken '{"next":"…"}'`). Set the others by hand only for a strand without `tickets`.
- `pace` is what the user chose last: `weiter`, `abschliessen` or `anhalten`. `antworten` enters it; `vorhaben --tempo` when the user says it in the chat. The page and the PDF say at the top when it is not `weiter`.
- `cost` is the sum of `usage.cost_usd` from `get_session` over all departments.
- A question with `blocks` turns the state to „Braucht dich“; without one an open P0 turns it to „Hakt“, else it reads „Läuft“. With `pace` `anhalten` it reads „Angehalten“ unless a question has `blocks`.

A department without `branch` carries the fields of its file right in `lauf.json`; the Art-Director then keeps them with `fachbereich` (`aendern` takes the lists), for sessions started before this scheme.

A department's file, on the branch `factory/<undertaking>/<department>`:

```json
{
  "updated": "2026-01-05T10:30:00Z",
  "state": "arbeitet",
  "doing": "baut das Bestellen ohne Netz",
  "session": "https://claude.ai/code/session_…",
  "packages": [{ "id": "offline", "started": true, "commit": "<merge commit>", "tickets": [{ "id": "kasse/04", "file": ".scratch/kasse/issues/04-offline.md", "merges": ["<merge commit>"] }] }],
  "findings": [],
  "questions": []
}
```

`progress` is optional: `{ "M1": { "built": 17, "proven": 2 } }` for the strand whose `id` is the department's, milestones in order. It wins over numbers in `lauf.json` that were set by hand, never over those counted from tickets. A broken part of the file becomes a warning on the page, the rest still counts; without a readable `updated` too. Unknown fields are allowed, but one that looks like a misspelled list (`fragen`, `finding`) or like `severity`, `title`, `package`, `state`, `blocks` or `answer` in a finding or question (`schwere`, `antwort`) is reported, in `lauf.json` too.

`state`: `arbeitet`, `wartet`, `angehalten`, `fertig`. A department that holds because the user stopped the run writes `angehalten`; it is not reported as silent until `pace` is `weiter`. `doing` is one sentence the user understands.

`questions`: `{ id, short, text, recommendation, why, blocks, answer }`, only what the user must decide, in the words the user should read. Change the `id` when the question changes; the same `id` in two files is one question, worded by the Art-Director, who then keeps the department's own `text` in `asks`. Without that a different text counts as a second question: both are shown, under one `id` in two departments each with a short hash, and the clash is reported. The Art-Director passes the answer on; whoever owns the file writes it into `answer` and pushes. For the user the question is answered at once; until the department's file says so too, `pruefen` reminds you to pass it on. When a changed `text` drops the old answer in `lauf.json`, or the call empties it, `asks` goes too, unless the call names `wortlaut`: the department's old answer would otherwise count for the new question. A question that never had an answer in `lauf.json` keeps `asks`, because you only reworded it. If the department then answers its own wording, the question counts as answered, and page, PDF and `pruefen` say that this answer was to the earlier wording: enter it with `--antwort` if it fits, or take `asks` out with `--wortlaut ""` to ask again. As soon as any file asks the new wording itself without an answer, that answer no longer counts and the question is open.

Each department writes only its part of a package. The parts are joined by `id`:

| Department | Writes |
| --- | --- |
| Art-Director | `summary`, `strands`, `cost`, `recent`, `departments`; `title` and `benefit` of a package |
| Build | `started`; `tickets` begun, each with empty `merges` |
| Merge | `tickets` with every merge in order from the first one on (the `tickets` argument of `factory-review`); `commit` only once every ticket of the package is merged: its last merge, fixes included |
| Review | `review: { "verdict": "frei" or "hält", "commit" }`; findings `{ id, package, severity, title, files, owner, decision }` with `owner` = id of a department and `package` = id of exactly one package; a finding that hits several is written once for each, every time with its own `id` (`K9-offline`, `K9-kasse`). An `id` counts together with its `package`: the same `id` in two packages is two findings, and `pruefen` reports it. A finding with a `title` but no `severity` holds its package and is reported. `checks`: result per checked commit of `stand` |
| Whoever owns a finding | `findings: [{ id, state, branch, commit }]` with `state` `offen`, `in Arbeit` or `geliefert`; only review sets `erledigt`: a finding is closed once every file that names its `severity` says so, `lauf.json` included, and everyone who describes something else under the `id`. If none of a department's files names the `severity`, the state the departments report counts too: one says `erledigt`, none `offen`. If one file says `erledigt` and it stays open, `pruefen` says so. `severity` is `P0` to `P3`; any other word holds the package and is reported. If files name different severities for one `id`, the worst open one counts and `pruefen` says so |
| Release readiness | `release: { "commit", "product", "ux", "architecture" }`, each `frei` or `nicht frei`; `delivered`. Both commits repeat the package's own `commit`, never the head of `stand`; the cut they were judged on stands in `cut`. Set `delivered` for every package in a cut that reached the pull request or that the user confirmed as transferred |

When two files state the same field, the department later in `departments` wins, but an empty value never replaces one; put review behind build, merge and improvement, release readiness last.

The stage follows: `geplant` → `im Bau` → `gebaut` (merged) → `geprüft` (verdict „frei“ for this commit, no open P0 or P1) → `freigegeben` (all three releases for this commit) → `übertragen`. A fix merged later makes the old verdict stale by itself.

Update your file when a stage, an owner or your work changes, and before you end a turn: commit, push, no pull request. Fetch before you begin anything; what someone else owns there is not yours. No secrets, no transcript text.

## What the user clicks

The control room keeps orders in the database of its artifact, readable and writable by the owner alone:

| Document | Content |
| --- | --- |
| `answers/<question id>` | `{ question, choice: "empfehlung" or "eigene", text, recommendation, at }` |
| `steuerung/tempo` | `{ value: "weiter", "abschliessen" or "anhalten", text, at }` |
| `nachrichten/<time>` | `{ text, at }` |

`npm run leitstand -- antworten` enters the answers that fit the question as it stands, never replaces a different one already entered, takes over the pace and prints the receipts (`gelesen`, `ergebnis`) the page shows. `weiter`: go on, also after a stop. `abschliessen`: no new packages, what is begun ends; nobody holds. `anhalten`: every department pushes its state, answers with its last commit and ends its turn.
