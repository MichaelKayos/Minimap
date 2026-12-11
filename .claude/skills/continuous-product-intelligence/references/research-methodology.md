# Research methodology

The overall method every research perspective and the research lead follow: how questions are set, how sources are sampled and triangulated, how bias is controlled, when to stop, and how searches are recorded so a later run can repeat them. Step-by-step execution is in [`research-sop.md`](research-sop.md); evidence classes, tags and confidence in [`evidence-policy.md`](evidence-policy.md); source ranking in [`source-evaluation.md`](source-evaluation.md).

## Research questions

Done when each dispatched perspective has numbered questions in the manifest, each answerable with evidence and each tied to a decision.

- Write questions per perspective, numbered `Q-<agent_key>-NN` (e.g. `Q-voc-03`, format set in [`research-sop.md`](research-sop.md#step-6-objectives-and-questions)), so staging findings and the quality report can refer to them.
- A good question names a subject, a population or competitor set, and a time window: "Which problems with recurring tasks do small-team users of Tallyboard and its direct competitors report between 2026-11-11 and 2026-12-11?" Not: "What do users think?"
- Derive questions from: open inventory items needing validation (`requires-validation`, `validating`, low confidence), evidence due for revalidation ([`evidence-policy.md`](evidence-policy.md#8-freshness-and-staleness)), product changes since the last baseline, the focus of a `focused` run, and the perspective's brief.
- Include at least one **disconfirming question** per perspective for its most important existing conclusion: "What evidence would show that UP-0004 is no longer a problem?"
- Questions are open about the answer. Do not phrase them to presuppose a finding ("Why do users hate X?").

## Independence of perspectives

- Each perspective researches from its brief, the baseline, the questions and the IDs and titles of existing entries in its area, and nothing else (see SKILL.md, Dispatching perspectives). It does not read other perspectives' staging files or the previous run's conclusions beyond those titles until its own staging file is `complete`.
- Independence of perspectives is a control against shared blind spots; it does not make their evidence independent. Two perspectives citing the same original statement still count it once ([`evidence-policy.md`](evidence-policy.md#5-independence-origin_key)).
- In sequential execution, finish and save each staging file before starting the next, and disclose that the passes were not independent agents.

## Triangulation

A significant conclusion should rest on more than one kind of evidence.

- **Source triangulation:** confirm across different `source_type`s (e.g. release notes plus an independent review plus a hands-on observation).
- **Channel triangulation** for user evidence: the same problem in at least two channels (issue tracker and community forum) before calling it a pattern.
- **Method triangulation:** combine what users say, what documentation says, and what can be observed.
- When sources disagree, do not average them. Record both sides, look for an explaining variable (version, plan, segment, date), and resolve, or keep the contradiction open (step 13; QG-10).

## Bias controls

Apply these during research, and the critical reviewer checks them.

| Bias | Shows up as | Control |
|---|---|---|
| Confirmation | Searching only for support of existing inventory entries or the product's vision | Run the disconfirming question; search with neutral and negative phrasings; record evidence against existing entries as `contradicting_evidence` |
| Recency | Overweighting the newest post or release; treating a spike as a trend | Compare with earlier windows in the KB; require persistence across runs before calling something a trend; note publication dates on every claim |
| Selection | Sampling only channels that are easy to search or only one segment | Search every configured channel or record why not; cover each configured audience and geography/language; note which segments are absent |
| Survivorship | Learning only from products and users still present; ignoring abandoned products and churned users | Search for switching and abandonment reasons, discontinued competitors and "moved away from" posts |
| Vocal minority | Power users and angry users dominate public channels | Treat public feedback as a sample of the vocal; never extrapolate it to the market ([Sampling public feedback](#sampling-public-feedback)) |
| Authority / marketing | Repeating vendor or analyst claims as fact | Apply [`source-evaluation.md`](source-evaluation.md#vendor-claims-vs-observed-behaviour); trace figures to their origin |
| Anchoring on the previous run | Carrying old conclusions forward unchecked | Re-check entities whose evidence is stale; mark not-reviewed entities as such, never as `unchanged` |

## Handling marketing claims

Marketing text, launch posts and analyst rankings are recorded as claims of their author ([`source-evaluation.md`](source-evaluation.md#vendor-claims-vs-observed-behaviour)). They can trigger a research question ("Does competitor X really support offline editing?") but never answer it.

## Sampling public feedback

- Public feedback (forums, trackers, reviews, social media) is a **convenience sample**: it over-represents technical, engaged and dissatisfied users, English-language channels and products with active communities. It shows that a problem exists and how it is described; it does not show how common it is in the market.
- Record for every channel searched: query, date range, number of items reviewed, number relevant (see [Reproducibility and the search log](#reproducibility-and-the-search-log)). Frequency classes are relative to that sample ([`user-research-methodology.md`](user-research-methodology.md#frequency-classes)).
- Sample deliberately: newest and most-engaged items, plus a pass sorted by date over the whole window, so that the top-voted threads do not stand for everything.
- Cover the configured `markets.languages`; record languages not covered as a limitation.
- Prefer first-party data (feedback, interviews, analytics) when the owner provides it; state when it is absent.

## Time windows

- Each run has `window_start` and `window_end` in its manifest. A baseline run may use `window_start: none` with `research.time_window_days` as the look-back for user signals.
- An incremental run's window starts at the previous completed run's `window_end`, so nothing is skipped and nothing is counted twice.
- Evidence published before the window may be used for context, revalidation and baselines; findings about **change** ("new complaint", "new release") need evidence published inside the window.
- Every evidence item records `published` and `retrieved` ([`source-evaluation.md`](source-evaluation.md#dates)); evidence with `published: unknown` cannot support a "new in this window" claim.

## Saturation and stop criteria

Stop researching a question when the first of these holds, and record which one in the search log:

1. **Answered:** the question has evidence meeting the confidence the decision needs (usually `medium`), including the disconfirming check.
2. **Saturated:** the last two query variants or channels (or the last 10 relevant items reviewed) added no new problem, capability state or theme.
3. **Budget reached:** `research.budget.max_sources_per_agent` sources reviewed, or `max_follow_up_rounds` follow-up rounds done.
4. **Blocked:** all remaining sources are unavailable (record them in `sources_unavailable`).

A question stopped by 3 or 4 without an answer becomes an `[unknown]` finding and an open question.

## Negative results

A search that found nothing is recorded as a result: the search log row with `0 relevant`, plus an `[unknown]` finding in the form given in [`evidence-policy.md`](evidence-policy.md#3-unknowns-and-negative-results). It never becomes "users do not want X" or "competitor lacks X". An absence claim requires a documented check of defined places ([`capability-taxonomy.md`](capability-taxonomy.md#3-capability-states)).

A negative result about users ("no demand for X", "no complaints about X in the window", the evidence for class `potentially-unnecessary`) counts only when every configured channel for the question was searched (or its absence logged with a reason) and at least 20 items were reviewed across them; below that, it stays an `[unknown]` finding with the coverage stated.

## Reproducibility and the search log

Each staging file records its searches under `## Scope covered` so the next run can repeat, extend or audit them. The section has two parts:

```markdown
## Scope covered
Questions: Q-voc-01, Q-voc-02, Q-voc-03 (Q-voc-04 not covered: budget)
Window: 2026-11-11 to 2026-12-11. Languages: en, de. Segments: SEG-0001, SEG-0002.

| # | Question | Channel / source | Query or path | Date | Reviewed | Relevant | Stop | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Q-voc-01 | forum.example.com | "tallyboard recurring tasks" sorted by new | 2026-12-11 | 40 | 6 | saturated | |
| 2 | Q-voc-01 | issues.example.com/tallyboard | label:recurring is:open | 2026-12-11 | 25 | 4 | answered | |
| 3 | Q-voc-02 | reviews.example.com | "export" in reviews of 4 direct competitors | 2026-12-11 | 60 | 0 | saturated | negative result, see VOC-F007 |
```

- Write the query exactly as run (operators, filters, sort order), the source searched, and the date.
- `Reviewed` counts items opened or read; `Relevant` counts items that produced an evidence candidate.
- A later run copies the rows it repeats and records only the new date and counts, so changes in volume are visible.
- The lead carries the search log into the research report's methodology section and the quality report's coverage section.
