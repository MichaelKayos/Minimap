# Capability taxonomy

Owner of: the capability model (domains and capabilities), capability classes (registry enum `capability_class`), capability states (`capability_state`), release status (`release_status`) and its mapping to the product state, and the rules for evolving the taxonomy across runs. Fields of capability notes are in [`../schemas/capability.md`](../schemas/capability.md); how competitor states are researched is in [`competitive-analysis-methodology.md`](competitive-analysis-methodology.md); gap derivation in [`gap-analysis-methodology.md`](gap-analysis-methodology.md).

The taxonomy exists so that the product and every competitor are assessed against **the same definition** of each capability. A matrix is only comparable when the definitions are.

## 1. Building the taxonomy

Done when every capability has a domain, a normalized definition with inclusion and exclusion criteria, and a class (or `unclassified` with a reason).

1. **Derive domains from jobs, not menus.** List the jobs the product's audiences hire it for (from the baseline, vision docs and VoC). Group them into 4–12 domains named after the job area (`Planning`, `Collaboration`, `Reporting`, `Administration`, `Integrations`, `Data portability`), never after one vendor's navigation. The domain is the capability note's `domain` string; use the same spelling everywhere.
2. **List candidate capabilities per domain** from three directions: the product's own baseline, the union of competitor capabilities found in research, and user needs that no product serves yet. Each capability is one thing a user can get done, at a granularity where products actually differ (too coarse: "Collaboration"; too fine: "Comment emoji reactions").
3. **Write the normalized definition** in the capability note body, in this form:
   - **Definition:** one sentence, product-neutral, outcome-oriented.
   - **Included when:** the minimal criteria a product must meet to be `available` (numbered, each checkable).
   - **Excluded:** what does not count (workarounds via third-party tools, manual export/import, enterprise-only custom builds unless stated).
   - **Partial when:** which subsets count as `partially-available`.
   Example (fictional, Tallyboard domain `Reporting`): *Definition:* A team can see how much work moved through each board column over a chosen period. *Included when:* (1) per-column throughput over a user-selected date range, (2) without exporting data, (3) for all boards of a workspace. *Excluded:* charts that require a third-party add-on. *Partial when:* only fixed periods, or only one board at a time.
4. **Hierarchy:** use `parent` for a sub-capability whose state is meaningful on its own; otherwise keep criteria inside one note. `depends_on` records capabilities that must exist first.
5. **Classify** each capability (§2) and set the product's state from its release status (§3, §4).
6. A capability first proposed during a run, with a definition not yet confirmed by review, gets `status: proposed`; after the critical review accepts the definition, `active`.

## 2. Capability classes

Kano-inspired, applied per **market and segment** the configuration names. The class is a claim and needs evidence like any other; the minimum evidence is listed per class. Without that evidence, use `unclassified` and state what is missing.

| `capability_class` | Definition | Evidence needed to classify |
|---|---|---|
| `basic-expectation` | Users assume it without asking; absence causes rejection or strong complaints, presence earns no credit (e.g. data is not lost, undo exists). Independent of competitors. | ≥2 independent user statements of frustration or abandonment when it was missing or broken, or category-wide convention documented in independent reviews |
| `table-stakes` | Buyers in the category require it to consider a product at all. | `available` at ≥75 % of assessed `direct` competitors, plus ≥1 evidence that its absence excludes a product from evaluation (review criteria, user statements) |
| `parity` | Several competitors offer it; lacking it loses some evaluations but is not disqualifying. | `available` or `partially-available` at 25–75 % of assessed `direct` competitors |
| `differentiator` | Offered by few products (≤25 % of assessed direct competitors) and valued by users as a reason to choose. | Competitor states showing scarcity, plus ≥2 independent user statements or reviews naming it as a reason to choose or switch |
| `delighter` | Not expected or requested, produces positive surprise when present. | ≥2 independent positive unprompted user reactions; no evidence that its absence is criticised |
| `emerging-expectation` | Moving from differentiator/delighter toward table stakes: adoption among competitors or user demand rising over recent runs. | Increase in competitor availability or request count across ≥2 runs or within the time window, or a market signal (`MS`) of type `expectation-shift` |
| `niche` | Strongly valued by a narrow segment, irrelevant to others. | Evidence tied to one `SEG`, and no demand evidence from other segments |
| `potentially-unnecessary` | Little or no evidence that users value it; possibly adds complexity. | Searches across the configured channels found no demand (recorded per [`evidence-policy.md`](evidence-policy.md#3-unknowns-and-negative-results)), or user statements describe it as clutter or unused |
| `unclassified` | Not yet classified. | Reason recorded in the note |

Percentages are computed over competitors with a known state (`unknown` and `not-applicable` excluded). A class from competitor prevalence (`table-stakes`, `parity`, `differentiator`) needs a known state for at least half of the assessed `direct` competitors; below that the capability stays `unclassified` with "prevalence not established" as the reason. With fewer than 3 known states the class is at most `low` confidence. Classes are re-evaluated each `deep` run and when competitor states change; a class change is a delta (`changed`) with its cause.

## 3. Capability states

The registry enum `capability_state` is used for the product's `product_state` and for every row of the `## Competitor states` table (`| Competitor | State | Evidence | As of |`). A state is always judged against the capability's **Included when** criteria.

| `capability_state` | Exact definition | Required evidence in the `Evidence` column |
|---|---|---|
| `available` | Generally released and usable by the capability's target users in the current version, meeting every inclusion criterion, in at least one regularly purchasable plan (note tier limits in the capability body). | Link to rank 1–3 evidence or a research observation of the released product |
| `partially-available` | Released, but meets only some inclusion criteria, or is limited to a public beta/preview that any user can enable, a single platform, or a plan restriction that removes it for the main segment. | Link to evidence naming what is present and what is missing |
| `planned` | Publicly stated intent (roadmap, announcement, maintainer statement) without evidence of implementation work. | Link to the statement of intent |
| `under-development` | Evidence of implementation work that is not released: open or merged-unreleased pull requests, feature-flagged code, private beta, announced preview with a date. | Link to the PR, commit, beta announcement |
| `not-available` | Verified absent in the current released version: the researcher checked defined places (docs, release notes, settings, source) and recorded the check. | Link to a `research-observation` evidence note listing what was checked, on which version and date |
| `unknown` | Could not be established: sources unavailable, contradictory without resolution, or not checked. | Write `none` (or `-`) in the Evidence column; the note body records what was searched |
| `not-applicable` | The capability does not fit that competitor's category or model (e.g. a self-hosting capability for a hosted-only substitute where hosting is irrelevant to the job). Competitor rows only: never the own product's `product_state`, which always follows its release status (§4). | Write `none` (or `-`); the reason goes in the capability body |

Rules:

- "No documentation found" is `unknown`, not `not-available` ([`evidence-policy.md`](evidence-policy.md#3-unknowns-and-negative-results)).
- `As of` is the date the state was last verified (the `last_reviewed` of the cited evidence, or the observation date).
- One row per assessed competitor; a competitor that was not assessed this run keeps its row and date, and its staleness is judged by the `competitor_capability` freshness area.

## 4. Release status

`release_status` describes how far **the own product** has come with a capability. It is set per capability in the product baseline (`## Capability status` table) and copied to the capability's `product_release_status`. It answers "released or not?" from the baseline's repository, branch, commit, release and PRs (SKILL.md rule 2: released is not planned).

| `release_status` | Definition | Basis required |
|---|---|---|
| `released` | Contained in a published release that users can install or use (release tag, store version, deployed production). | Release tag or release notes containing the change; commit contained in the release |
| `implemented-unreleased` | Merged into the default or release branch, not yet in a published release. | Commit on the branch after the last release tag |
| `in-development` | Work in progress outside the main branch, or behind a disabled flag: feature branch, draft PR, open tracking issue assigned and active. | Branch, flag or issue reference |
| `proposed-in-pr` | An open (non-draft) pull request implements it; not merged. | PR reference and state |
| `planned` | On the roadmap, backlog or vision docs as intended, no implementation. | Roadmap/backlog entry |
| `hypothetical` | Discussed or suggested (feature request, idea) without a commitment. | Discussion or request reference |
| `missing` | Checked and absent: not in code, docs, roadmap or open PRs. | Record of the check |
| `unverified` | Could not be determined (no repository access, ambiguous evidence). | Reason |

Documentation claims, roadmap items and open PRs are never `released`. A merged PR is `implemented-unreleased` until a release contains it. What counts as a release is the baseline's `release_basis` (tagged release, release branch, or default branch for a product users get from it; [SOP step 4](research-sop.md#step-4-product-baseline)): under `default-branch`, merged to the default branch is `released`.

**Mapping `product_release_status` → `product_state`** (the product's state in the matrix):

| `release_status` | `product_state` |
|---|---|
| `released` | `available`, or `partially-available` when inclusion criteria are only partly met |
| `implemented-unreleased`, `in-development`, `proposed-in-pr` | `under-development` |
| `planned` | `planned` |
| `hypothetical`, `missing` | `not-available` |
| `unverified` | `unknown` |

`validate-research.py` checks this mapping; a mismatch is fixed in the capability note, never by changing the baseline after it is final.

## 5. Evolving the taxonomy across runs

Done when every taxonomy change of the run is recorded in the affected notes' `## History` and in the delta report.

- **Never renumber or delete.** IDs are permanent ([`knowledge-management.md`](knowledge-management.md#3-identifiers)).
- **Merge** (two capabilities turn out to be one): keep the better-defined one (usually the older ID) as the survivor; set the other to `status: merged` and `superseded_by: "[[CAP-survivor]]"`, delta `superseded`. Move its `## Competitor states` rows to the survivor only after re-checking them against the survivor's definition; repoint links from gaps (`capabilities`, `gaps`) to the survivor.
- **Split** (one capability covers things products differ on): create new capabilities with their own definitions; set the original to `status: deprecated`, `superseded_by` pointing to the successor closest to the original definition, and list all successors in `related` and in the body. Competitor states and gap links are **re-assessed** under each new definition, not copied; until re-assessed, the new rows are `unknown`.
- **Redefine** (criteria tightened or loosened): edit the definition, record old and new criteria in `## History`, and re-assess every competitor row and the product state; rows not re-assessed this run become `unknown` with `As of` unchanged in the history line.
- **Deprecate** (the capability no longer matters in the market): `status: deprecated`, delta `no-longer-relevant`, rows kept.
- **Add**: new capabilities start `proposed` (§1); a capability first seen at one competitor stays `proposed` until its definition has been checked against at least one more product or a user need.
- Domains may be renamed by editing `domain` on all affected notes in the same run; record the rename in the delta report.

## 6. Parity is not a reason

A capability gap against competitors is an input to prioritization, not a recommendation. Recommend closing a gap only when it is backed by user value (linked `UP` with evidence) and fits the product's vision and strategy (`strategic_fit`/`strategic_alignment` not `weak` or `misaligned`), or is classified `basic-expectation`/`table-stakes` with evidence that its absence excludes the product for a target segment. A `parity` or `differentiator` capability that only competitors have, without user evidence or vision fit, gets priority class `monitor` or `low-priority` with that reason ([`prioritization-framework.md`](prioritization-framework.md)). Not offering a `potentially-unnecessary` capability can be a deliberate position; record it as such.
