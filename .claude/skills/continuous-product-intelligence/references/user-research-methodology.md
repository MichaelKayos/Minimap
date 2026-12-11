# User research methodology

The voice-of-customer method: where to look, how to search, how to turn feedback into user problems and feature requests without confusing the two, how to count and classify frequency, and how to handle contradictions, willingness to pay, switching reasons, first-party data and ethics. Evidence classes, tags, confidence and privacy are in [`evidence-policy.md`](evidence-policy.md); source ranking in [`source-evaluation.md`](source-evaluation.md); search logging and sampling in [`research-methodology.md`](research-methodology.md).

## Channels

Search every channel the configuration allows (`sources.preferred`, `sources.allowed_types`, minus `sources.excluded`), for the own product and for each `active` or `watch` competitor:

| Channel | `source_type` | Typical yield |
|---|---|---|
| The product's own feedback channels, support tickets, interviews, surveys, analytics (when provided) | `first-party-feedback`, `interview`, `survey`, `analytics` | Context-rich problems, prevalence within real users |
| Issue trackers and discussion boards of the product and of open-source competitors | `issue-tracker` | Concrete defects, requests, workarounds, vote counts |
| Community forums, Q&A sites, link aggregators, chat archives | `community-discussion` | Frustrations, comparisons, switching stories |
| Review platforms and app stores | `independent-review` (user reviews; check for incentives per [`source-evaluation.md`](source-evaluation.md#detecting-sponsorship-in-reviews)) | Satisfaction drivers, abandonment reasons, segment hints |
| Public social media | `social-media` | Reactions to releases, emerging complaints |

Record each channel searched, and each configured channel not searched with the reason, in the search log.

## Search strategies

- **Problem phrasing, not feature phrasing.** Search for symptoms and jobs ("lose track of recurring tasks", "can't see what the team finished last week") as well as feature names, so needs that users describe without a feature name are found.
- **Frustration markers:** "doesn't", "can't", "workaround", "annoying", "switched from", "moved to", "alternative to", "gave up", "missing", "wish".
- **Comparison and switching:** "<competitor> vs", "alternative to <competitor>", "migrating from".
- **Payment signals:** "would pay", "worth the price", "too expensive", "cancelled subscription", "upgrade for".
- **Recency pass:** sort by date across the whole window, then a pass by engagement (votes, replies).
- **Language pass:** repeat key queries in each language of `markets.languages`.
- Record each query exactly ([`research-methodology.md`](research-methodology.md#reproducibility-and-the-search-log)).

## Extracting problems vs proposed solutions

Every piece of feedback is split into what the user experiences and what the user proposes. Keep them in separate findings and later in separate notes (QG-07):

- **Problem** (`kind: user-problem`, note `UP`): the situation, the obstacle and its consequence, in the user's context. Implicit needs, frustrations, workflow inefficiencies, workarounds, unmet expectations, trust and reliability concerns, adoption barriers all go here.
- **Request** (`kind: feature-request`, note `FR`): the solution the user proposes. Link it to the problem(s) it is meant to solve in `problems`; if the problem is unstated, write a `[hypothesis]` about it and mark the request for validation.
- A workaround is evidence of a problem (and of its severity: the user invests effort), not a request.
- `severity` of a problem is rated with the anchors of [`gap-analysis-methodology.md` §5](gap-analysis-methodology.md#5-severity) (consequence per occurrence); how often it occurs is `frequency` (below), never part of severity.

Example (fictional): *"I export Tallyboard to a spreadsheet every Friday just to count finished cards per person. Please add a CSV export button on the board."* gives
- UP: `[user-statement]` Team leads cannot see completed work per person for a week without manual export ([[EV-0101]]). Workaround: weekly spreadsheet export.
- FR: `[user-statement]` CSV export button on the board ([[EV-0101]]), `problems: "[[UP-0012]]"`.

## Formulation formats

Use these formats in problem, opportunity, gap and backlog notes. Each formulation cites the evidence it is based on and is tagged; never invent a segment, number or outcome to fill a slot (write `unknown`).

| Format | Template | Fictional example |
|---|---|---|
| Job to be done (`jtbd` field) | When `<situation>`, I want to `<motivation>`, so I can `<expected outcome>`. | When I prepare the Monday team meeting, I want to see what each person finished last week, so I can discuss progress without asking everyone. |
| Problem statement | `<Segment>` struggles to `<task>` because `<obstacle>`, which leads to `<consequence>`. | Team leads of small teams struggle to review weekly progress because Tallyboard shows only current card positions, which leads to a weekly manual export. |
| User story | As a `<role>`, I want `<capability>` so that `<benefit>`. | As a team lead, I want a weekly summary of finished cards per person so that I can prepare reviews without exporting data. |
| Desired outcome | `<Direction>` the `<metric>` to `<object of control>` when `<context>`. | Minimize the time it takes to compile last week's finished work when preparing a team meeting. |
| Opportunity statement | How might we help `<segment>` `<achieve outcome>` despite `<obstacle>`? | How might we help team leads see weekly progress without leaving the board? |

The JTBD and problem statement belong to the problem (`UP`); the user story belongs to a backlog candidate; the opportunity statement belongs to the opportunity ([`opportunity-management.md`](opportunity-management.md)).

## Counting independent sources

- `independent_sources` on a user problem = number of distinct `origin_key`s among its supporting evidence ([`evidence-policy.md`](evidence-policy.md#5-independence-origin_key)). Reposts, quotes and the same person in several channels count once; "+1" comments by distinct users in one thread count as distinct origins only when each adds the user's own context; pure reactions count via a `repeated-signal` note as one origin.
- `request_count` on a feature request = number of distinct origins that request this solution (same counting rule), plus vote counts noted in the body, not added to the count.
- `channels` on a feature request = the distinct `source_type`s or named channels the requests came from.
- A user problem moves from `candidate` to `confirmed` when `independent_sources` reaches `quality.min_independent_sources_for_confirmed` and no unresolved contradiction remains.

## Frequency classes

`frequency` (registry enum) estimates how common a problem is **in the sample searched within the frequency window**, never in the market. It is a separate axis from `confidence`. It is recomputed each run, so it can fall as well as rise; the all-time count of origins lives in `independent_sources`.

- **Frequency window:** the `research.time_window_days` days ending at the run's `window_end`. Its length is the same in every run, whatever the cadence, so classes stay comparable between weekly, monthly and deep runs.
- *n* = independent origins supporting the problem whose `published` date lies inside the frequency window, counted over all evidence notes of the problem, whichever run found them (`published: unknown` does not count).
- *r* = relevant items reviewed for the problem's area inside the frequency window: the sum of `Relevant` in the search-log rows of the questions that covered the area, in the staging files of this run and of earlier runs whose window lies inside the frequency window.
- *share* = *n* ÷ *r*, computed only when *r* ≥ 20.

| `frequency` | Anchor (both must hold when share is computed; otherwise count only) |
|---|---|
| `isolated` | *n* = 1 |
| `occasional` | *n* = 2–4, or share < 10 % |
| `recurring` | *n* ≥ 5 from ≥ 2 channels, and share 10–30 % |
| `pervasive` | *n* ≥ 10 from ≥ 3 channels, and share > 30 %, or the top-voted open item of the product's own tracker |
| `unknown` | Not counted, or the search log for the area is missing |

When count and share point to different classes, take the lower one. With first-party data that covers the whole user base (support volume, analytics), use it in place of the public-sample share and state so.

- **Thin sample.** With *r* < 20, keep the previous `frequency` unless the count *n* alone gives a higher class (a thin sample may raise the class, never lower it), and write "sample too small" in the record line. A class set this way is count-only and does not score `score_recurrence` ([`prioritization-framework.md`](prioritization-framework.md#1-criteria-and-anchors)).
- **Decay.** With *r* ≥ 20 and *n* = 0 (searched, no origin inside the frequency window), keep the previous class for up to `research.frequency_decay_runs` consecutive runs (default 3), then lower it by one class per further such run, never below `isolated`; each lowering is a `weakened` delta with cause `external`.
- **Vote floor.** Votes and reactions (a `repeated-signal` note) never count as origins, but they set a floor: 10 or more distinct reactions on one item mean at least `occasional`; the top-voted open item of the product's own tracker means `pervasive` (row above).
- **Record.** The problem note's `## Severity and frequency rationale` keeps one line per run, newest first: `- <RUN>: window <start>–<end>, n <n>, relevant <r>, share <share or "not computed">, cumulative independent sources <independent_sources>, frequency <class> (<reason>)`. Earlier lines are never rewritten.

## Contradictory feedback

Users disagree. Contradictions are information, not noise (QG-10).

1. **Look for a segment split:** novices vs experts, small vs large teams, plan tiers, platforms. If the split explains it, keep both sides as separate problems linked to different `SEG` notes, or one problem with the segment condition stated.
2. **Look for context:** product version (fixed since?), configuration, use case, date. A complaint about an older version is checked against the release notes.
3. **Keep both:** if no variable explains the contradiction, keep the problem, link the opposing evidence in `contradicting_evidence`, describe both views in the body, and cap confidence ([`evidence-policy.md`](evidence-policy.md#4-confidence-anchors)).
4. Never resolve a contradiction about a user problem by source rank, by counting votes alone, or by dropping the minority view. Only a segment, version or context split resolves it; otherwise it stays open (step 3). Source rank settles contradictions about product facts (capability states, prices, releases), not about what users experience.

## Willingness-to-pay signals

Record only observed signals, tagged, with evidence; never infer a price point or revenue.

- Strong: a user states they pay or switched to a paid plan or competitor because of a capability; cancellation citing a missing capability; a paid add-on or workaround purchase.
- Medium: an explicit "would pay for X" with context; requests in paid-tier support channels.
- Weak: generic "worth it"/"too expensive" without a capability link.

Willingness-to-pay findings go to the business perspective and the opportunity's `score_business_value` rationale ([`prioritization-framework.md`](prioritization-framework.md)).

## Switching and abandonment reasons

Search explicitly for users leaving a product (the own product and competitors) and for what they moved to. Record per finding: from, to (if stated), the reason in the user's words, and the trigger moment. A switching reason that names a capability links to the `CAP`; a reason that names a problem links to the `UP`. Abandonment reasons are evidence for `basic-expectation` classes ([`capability-taxonomy.md`](capability-taxonomy.md#2-capability-classes)).

## First-party feedback and interviews

When the owner provides first-party data (configured `docs.feedback`, `docs.analytics`, interview notes), prefer it over public channels for prevalence:

- Use only what was provided; record dataset, period and filters.
- Interviews: record the guide's questions; quote answers verbatim with pseudonyms; avoid leading questions ("Would you like X?") in favour of past-behaviour questions ("Tell me about the last time you …").
- Surveys: report counts as "x of n respondents"; record the question wording.
- Do not ask users directly or run surveys yourself unless the owner explicitly authorizes it.

## Ethical rules

- Only public or authorized sources; respect robots.txt, terms of service and `sources.excluded` ([`evidence-policy.md`](evidence-policy.md#11-privacy-and-permitted-sources)).
- Minimal personal data: no real names behind handles, no contact details; short quotes with identifying details removed.
- No interaction with users under false pretences, no posting in communities to elicit feedback, no creating accounts to read closed groups.
- Represent users fairly: quote in context, do not cherry-pick a sentence that reverses its meaning, keep minority views.
