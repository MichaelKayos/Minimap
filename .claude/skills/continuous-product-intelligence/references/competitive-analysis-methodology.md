# Competitive analysis methodology

How competitors are discovered, included, profiled, verified and tracked across runs, and how the normalized capability matrix is kept comparable. Capability definitions, classes and states are in [`capability-taxonomy.md`](capability-taxonomy.md); source ranking and vendor claims in [`source-evaluation.md`](source-evaluation.md); evidence rules in [`evidence-policy.md`](evidence-policy.md). Field definitions of competitor notes are in [`../schemas/competitor.md`](../schemas/competitor.md).

## 1. Discovery

Done when every seed is checked, discovery queries are logged, and each candidate is included (new `CMP`), rejected with a reason in the staging file, or already known.

1. **Seeds:** every entry of `competitors.known` in the configuration. A seed becomes a `CMP` note with `discovered_by: config-seed`, using the configured `category` if it fits the inclusion criteria below (if it does not, keep it and note the disagreement for the product owner).
2. **Discovery** (only if `competitors.discovery.enabled`), following `competitors.discovery.strategy`. Search strategies:
   - Job and category phrasing in each configured language and market: "<job> tool", "<category> software", "<job> open source".
   - "Alternative to <known competitor>", "<known competitor> vs", comparison and listing pages (treat their rankings as claims).
   - Package registries, app stores and code hosting search for the category.
   - Products named by users in switching stories and VoC evidence (`discovered_by: user-report`).
   - Launch and release announcements in the time window (new entrants).
   - Manual workflows: what users do without a dedicated tool (spreadsheets, chat, paper) as described in VoC evidence.
3. **Candidates from other perspectives.** `market`, `voc` and other perspectives report products they meet as `kind: competitor` findings with `maps_to: new`; they do not profile them. After deduplication (SOP step 11) the lead sends each candidate that is not in the inventory to `competitive` as a follow-up request with its evidence; when the run has no follow-up budget left, or `competitive` is not running, the candidate goes to the open questions and is a research question of the next run.
4. Add at most `competitors.discovery.max_new_per_run` new competitors per run, counting candidates from all perspectives; rank candidates by evidence of overlap with the product's audiences and jobs, and list the rest as open questions for the next run.

## 2. Inclusion criteria per category

A product is included when it serves at least one of the product's configured audiences for at least one of its core jobs (from the baseline), and is publicly available or publicly announced. Assign one `competitor_category`:

| `competitor_category` | Include when |
|---|---|
| `direct` | Same core job, same primary audience, similar product form; users evaluate it side by side with the product. |
| `indirect` | Solves the same job for the same audience with a different product form or as part of a broader product (a suite module, a general tool configured for the job). |
| `emerging` | Announced, in beta or released within the last 12 months, aimed at the same job; not yet established. |
| `substitute` | A different category of product users use instead (general documents, chat, email) for the same job. |
| `manual-workflow` | No product: a process users follow (spreadsheet routine, meetings, paper). Profile it as a competitor note named after the workflow, with `website: unknown`, `licensing: unknown`, `last_release_seen: unknown`, and evidence from user descriptions. |

Open-source, source-available, commercial and freemium are **licensing**, not categories: set `licensing` from the licence file or pricing page (`open-source`, `source-available`, `commercial`, `freemium`, `mixed`, `unknown`).

Exclude (record the reason in staging): products for a different job or audience, discontinued before the window with no remaining users, sources only in `sources.excluded`, products with no verifiable public presence.

## 3. Profile dimensions

Each competitor note covers these dimensions in its body, one template section each (sections and order: [`../templates/competitor-profile.md`](../templates/competitor-profile.md)); each statement is tagged and cited, and a dimension without evidence is written `[unknown]`:

| Dimension | Content | Typical sources |
|---|---|---|
| Target audience | Segments it addresses (`segments` links), company size, roles | Docs, pricing tiers, reviews |
| Value proposition | Its stated promise, quoted as a claim | Landing page (as claim) |
| Capabilities | Summary; the states live in the capability notes' `## Competitor states` | Docs, release notes, source, observation |
| Unique selling points | What it offers that few others do, verified | Matrix, reviews |
| User experience | Observed onboarding, navigation, notable patterns; observation vs reported | Hands-on inspection, reviews |
| Pricing and licensing | `pricing_summary`, `licensing`, plan limits, dated | Pricing page, licence file |
| Integrations; Ecosystem | Integrations and APIs; extension marketplace, partners | Docs, marketplace listings |
| Adoption signals | Observable public indicators only (repository stars, store rating counts, public customer statements), each dated; no invented user numbers | Registries, stores, vendor statements (as claims) |
| Release cadence | `release_cadence` and `last_release_seen` | Release notes, tags |
| Recent changes | Changes in the time window | Release notes, announcements |
| Strengths; Weaknesses | Derived from evidence, tagged `[inference]` with citations | Matrix, VoC, reviews |
| User complaints | Linked `UP` notes and evidence | VoC channels |
| Requested features | Linked `FR` notes | Its tracker, forums |
| Strategic direction | Only when evidence-backed (§8) | Roadmap, announcements, hiring/pricing moves as claims |

## 4. Verifying capabilities

A capability state for a competitor is set only after verification; marketing alone never sets a state ([`source-evaluation.md`](source-evaluation.md#vendor-claims-vs-observed-behaviour)).

Verification order, highest first, stop when the state is established:

1. Descriptive documentation for the current version (rank 1), checking plan and platform restrictions.
2. Release notes naming the change and version (rank 2).
3. Source code and release tags for open-source competitors (rank 3): implemented and contained in a release.
4. Demo or hands-on inspection of a public trial or free tier (research observation).
5. Independent reports: reviews and user statements describing use (rank 6–7). They raise or lower the confidence of a state set by steps 1 to 4. Without steps 1 to 4, at least two independent origins describing use may set at most `partially-available` (with `low` confidence, the criteria they do not confirm named in the capability body), never `available`: `available` needs rank 1–3 evidence of the released version or a research observation of it ([`capability-taxonomy.md`](capability-taxonomy.md#3-capability-states)).

If sources contradict, record both, prefer observed behaviour, and keep the contradiction visible in the capability note. A competitor that cannot be verified for a capability gets `unknown`, never a guess.

## 5. Recording states

For each assessed competitor and capability, write one row in the capability note's `## Competitor states` table (`| Competitor | State | Evidence | As of |`):

- `Competitor`: `"[[CMP-NNNN]]"`-style link; `State`: a `capability_state` per [`capability-taxonomy.md`](capability-taxonomy.md#3-capability-states); `Evidence`: the EV link(s) that establish the state; `As of`: the verification date.
- Changing a row is a delta on the capability note (`changed`, or `strengthened`/`weakened` for evidence changes only) and appears in the delta report with cause `external`.
- Rows of competitors not re-assessed this run stay as they are; their age is visible in `As of`.

## 6. Release cadence and incremental tracking

- On every run, check each `active`, `watch` and `emerging` competitor's release notes, tags or announcements since `last_release_seen`. Record the newest release seen in `last_release_seen` (version and date, e.g. `"4.2 (2026-12-02)"`).
- `release_cadence`: describe the observed pattern over the last releases with dates ("monthly minor releases, 6 releases 2026-06 to 2026-12"), or `unknown`.
- For each release in the window, map the changes to capabilities: changed states are re-verified and updated; new capabilities enter the taxonomy as `proposed` ([`capability-taxonomy.md`](capability-taxonomy.md#5-evolving-the-taxonomy-across-runs)).
- Light incremental runs check releases and pricing only; standard runs also re-verify rows whose `As of` is older than the `competitor_capability` freshness days.
- A **major** competitor move is a release, launch, pricing or licence change that changes the competitor's state for a capability classed `basic-expectation`, `table-stakes`, `parity` or `differentiator`, or that serves a core job of the product (as named in the baseline) for one of its target segments. A move that matters to no capability in scope and no core job is not major, however loud its announcement.
- A major move triggers: re-assessment of the related gap(s), a market signal (`competitor-move`) when it shifts expectations, a capability class review, and the mid-run dispatch of `strategy` (and of `opportunity` in light runs) per [SOP step 9](research-sop.md#step-9-independent-research). `competitive` flags it in its finding's `notes` (`major: yes` with the capability or job).
- **Differentiator eroded:** when a major move makes a capability the product counts as `differentiator` (or a gap or opportunity scored on it) available at a direct competitor, rescore `score_differentiation` of every linked gap and opportunity in step 20 and review the capability's class (§2 of [`capability-taxonomy.md`](capability-taxonomy.md#2-capability-classes)).

## 7. New competitors and status lifecycle

A newly included competitor gets a full profile (all dimensions, `[unknown]` where not established) and states for at least the capabilities classified `table-stakes`, `parity` and `differentiator`; the rest may stay `unknown` and are listed as open questions.

Competitor `status` (registry):

| `status` | Use when |
|---|---|
| `active` | Included and assessed in the regular cadence. |
| `watch` | Relevant but not fully assessed each run (low overlap, or capacity); checked for releases only. |
| `emerging` | Newly appeared, beta or pre-release; profile may be thin; re-check each run until it becomes `active`, `watch` or `out-of-scope`. |
| `inactive` | No release, commit or announcement for 12 months, or the vendor stopped development without announcing an end. |
| `discontinued` | Vendor announced end of life, or the product is no longer available. Keep the note and its matrix rows. |
| `out-of-scope` | Re-evaluated and no longer meets the inclusion criteria (pivot, different audience). |

`emerging` the **status** describes how settled our knowledge of the product is; `emerging` the **category** describes its market position. A product can be category `emerging` and status `active`. Status changes are deltas with evidence (an end-of-life notice, the date of the last release).

## 8. Strategic direction

State a competitor's direction only with evidence: a published roadmap, announcements, pricing or licence changes, sequences of releases pointing one way, acquisitions announced. Tag the conclusion `[inference]` and cite the pattern's evidence; speculation without such evidence is a `[hypothesis]` with what would confirm it, or not written.

## 9. Normalized capability matrix

The capability matrix report (built from the capability notes) is only meaningful if every cell is assessed the same way (QG-05):

- **Same definition:** every state is judged against the capability's **Included when** criteria, never against a vendor's own feature naming.
- **Same evidence bar:** the same verification order (§4) and the same minimum evidence per state for every competitor and for the product. A competitor with richer documentation must not look stronger because it is easier to verify; where verification depth differs, cap the state at what the weaker evidence supports and note it.
- **Same version basis:** current generally available version; betas count only as `partially-available` per the state definitions.
- **Same date basis:** show `As of` for every cell; cells older than the freshness window are marked stale in the report.
- **Product row from the baseline:** the product's state comes from `product_release_status` via the mapping in [`capability-taxonomy.md`](capability-taxonomy.md#4-release-status), never from roadmap or docs claims.
- **Unknown is a state:** do not hide or fill `unknown` cells; the report shows how many cells are unknown per competitor.
- The matrix shows availability, not desirability: recommendations do not follow from cells alone ([`capability-taxonomy.md`](capability-taxonomy.md#6-parity-is-not-a-reason)).
