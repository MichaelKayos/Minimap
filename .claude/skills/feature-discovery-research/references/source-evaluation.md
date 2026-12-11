# Source evaluation

Owner of: source ranking, the mapping of every registry `source_type` to a rank, what each type can prove, its biases and how to verify it, dating, unavailable sources, vendor claims and sponsored reviews. Evidence classes, tags, confidence anchors and independence are in [`evidence-policy.md`](evidence-policy.md); the register block format in [`research-record.md`](research-record.md) §4.

Consult this file when choosing where to search, when filling `source_type`, `publisher`, `published` and `confidence` of an evidence block, and when two sources disagree.

## Ranking

Rank says how directly a source can prove a claim about **what exists or what is stated**. For a claim, prefer the lowest rank number that can prove it; when sources of different rank conflict on the same claim, the source with the lower rank number wins unless it is stale (see [`evidence-policy.md`](evidence-policy.md#6-freshness)) or a direct observation (`product-inspection`, `source-code`, `analytics`) contradicts it; then record the contradiction (step 9).

| Rank | Category | Registry `source_type` |
|---|---|---|
| 1 | First-party documentation | `first-party-docs`, `internal-doc` (own product), `product-inspection` (a direct look at the product, ranked with docs because it shows the shipped state) |
| 2 | Release notes and changelogs | `release-notes` |
| 3 | Source code | `source-code` |
| 4 | Pricing and licensing pages | `pricing-page` |
| 5 | First-party user feedback | `first-party-feedback`, `issue-tracker`, `interview`, `survey`, `analytics` |
| 6 | Independent evaluations | `independent-review` |
| 7 | Community discussions | `community-discussion`, `social-media` (ranked last within 7) |
| 8 | Research publications | `research-publication` |
| 9 | Secondary market analysis | `market-analysis` |

Rank is about the claim, not the source in general: a research publication (8) is the strongest source for a general behavioral finding, and first-party feedback (5) is the strongest for "what our users say". Use the table to break ties and to choose search order for capability, price and release claims.

## Source types

| `source_type` | Can prove | Cannot prove | Typical bias | Verify by |
|---|---|---|---|---|
| `first-party-docs` | That a vendor documents a capability, limit or behavior, as of the page date. | That it works as described, in every plan, or for every user. | Marketing framing, docs ahead of or behind the product. | Release notes, product inspection, pricing page for plan limits. |
| `internal-doc` | What the own organization decided, planned or wrote down (vision, strategy, architecture notes). | That it is implemented or released. | Aspirational; may be outdated. | Repository at the inspected commit, release notes. |
| `product-inspection` | What a product shows at a version and date, observed by the researcher (UI path, behavior, error). | General availability across plans, platforms or regions. | Single account, single plan, trial limits. | Record version, plan, platform, date and steps in `observed`. Repeat on a second platform when the claim depends on it. |
| `release-notes` | That a capability shipped in a version on a date. | Current state (it may have been changed or removed since). | Selective; omits removals and limits. | Docs and product inspection for current state. |
| `source-code` | What the code does at a commit; for the own product, the basis of released vs planned. | That the code is released, enabled or used. | Dead code, feature flags, unmerged branches. | Default branch, release tags, flag configuration. Cite as `repo:<path>@<commit>`. |
| `pricing-page` | Price, plan names and plan limits as of the date. | Discounts, enterprise terms, future prices. | Changes often; region-dependent. | Date carefully; short freshness. |
| `first-party-feedback` | That specific users said something (support tickets, feedback boards, app store reviews of the own product). | How many users share it; that the stated solution is what they need. | Vocal minority, power users, recent frustration. | Count independent origins; look for segment information. |
| `issue-tracker` | That a request or bug is recorded, with its votes, comments and state. | Priority, demand size (votes are not users), that it is planned. | Requests phrased as solutions; duplicates. | Deduplicate linked issues; read comments for the underlying job. |
| `interview` | What one interviewed person said and did, in context. | Prevalence. | Interviewer framing, politeness, hypothetical answers ("would you use…"). | Prefer past behavior statements; quote; note the question asked. |
| `survey` | Distribution of answers in the sampled group. | Anything beyond the sample; behavior (only stated preference). | Sampling, leading questions, self-selection. | Record sample size, sampling, question wording in `limitations`. |
| `analytics` | Measured behavior of the own product in a period (usage, drop-off, errors). | Why users behave so; behavior of non-users. | Instrumentation gaps, definition drift. | Name the query, period and metric definition in `observed`. |
| `independent-review` | How an independent evaluator experienced or tested a product at a date. | Current state; representativeness. | Sponsorship, affiliate links, reviewer's use case. | Check disclosure (see [Sponsored reviews](#sponsored-reviews)); cross-check with docs or inspection. |
| `community-discussion` | That someone in a community describes a need, pain, workaround or experience. | Prevalence; accuracy of capability claims. | Vocal minority, outdated threads, vendor staff posting. | Count independent origins; check date; check whether the poster is affiliated. |
| `social-media` | That a statement was publicly made by an account at a time. | Almost anything else. | Virality, bots, astroturfing, deleted posts. | Use only as a pointer to a better source or as one of several independent signals; `confidence: low` by default. |
| `research-publication` | Generalizable findings within the study's population and method. | That they apply to this product's users. | Population mismatch, age, publication bias. | Note population, method and year; prefer peer-reviewed or replicated work. |
| `market-analysis` | What an analyst estimates or predicts. | Market size or trend as fact. | Commercial interest, opaque methods, recycled numbers. | Trace numbers to their primary source; otherwise class `hypothesis` or `inference`. |

## Dating

- `published` is the date the content was created or last substantively updated, read from the page, the commit, the release or the document metadata. A "last updated" date counts only when it reflects the content shown.
- When only a range is available (a forum thread from "last year", a version without date), use the earliest certain date and state the range in `limitations`; when nothing is available, `published: unknown`.
- `retrieved` is the date the researcher read the source; for product inspection it is also the observation date.
- Capability and price claims without `published` are treated as stale (see [`evidence-policy.md`](evidence-policy.md#6-freshness)).

## Unavailable sources

A source that cannot be read (login required without authorization, paywall, removed page, rate limit, blocked by `sources.excluded`, unreadable format) is not evidence. The perspective lists it in its staging file's `## Sources unavailable` with URL, reason and date. If it was important (for example the only docs of a key competitor), the dossier's limitations name it and related claims stay `[unknown]`. An archived copy may be used with the archive URL as `source_url` and the original URL as `origin_key`, and the archive snapshot date named in `limitations`. Never reconstruct the content from memory or from snippets of search results.

## Vendor claims

A vendor's statement about its own product (docs, landing page, blog, sales material, press release) proves that the vendor claims it.

- Record the claim as a `verified-fact` block whose `observed` is the verbatim quote, and write the finding as a `[fact]` about the claim: "Vendor X states that boards are 'fully available offline' (E-031) [fact]".
- The capability itself stays `[unknown]` until verified by release notes plus product inspection, an independent review that tested it, or source code.
- Comparative and superlative claims ("the only", "fastest", "used by 10,000 teams") are never facts about the market; quote them or leave them out.
- Planned features announced by a vendor (roadmap, "coming soon") are planned, not available, the same as rule 3 of [`../SKILL.md`](../SKILL.md) for the own product.

## Sponsored reviews

A review is treated as sponsored when it discloses sponsorship, affiliate links or a free license, when it appears on the vendor's site or partner pages, or when the reviewer is affiliated with the vendor. Sponsored reviews keep `source_type: independent-review` but get `confidence: low` at most, with the sponsorship in `limitations`, and are not independent of the vendor's own claims for counting. Comparison pages published by a competitor of the compared products are vendor claims, not reviews.
