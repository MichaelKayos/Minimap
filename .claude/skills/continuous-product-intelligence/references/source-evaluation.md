# Source evaluation

Owner of: the source ranking 1–9 and its mapping to registry `source_type`; per source type what it can prove, its typical biases and how to verify it; recording and inferring dates; unavailable sources; vendor claims and their `claim_kind`; sponsorship and incentive detection. Evidence classes, tags and confidence anchors are in [`evidence-policy.md`](evidence-policy.md).

## Source ranking

Prefer the highest-ranked source **for the kind of claim** being made. The rank says how directly a source can prove a claim about a product's behaviour, price or release; it is not a general trust score. For claims about user problems, ranks 5–7 are the primary sources, because documentation cannot show what users struggle with.

| Rank | Source | `source_type` values |
|---|---|---|
| 1 | First-party documentation (the product's own docs, help centre, API reference, official roadmap page, official demo) | `first-party-docs`; `internal-doc` for the own product's internal documents (PRDs, architecture, vision) |
| 2 | Official release notes and changelogs, tagged releases, app-store version history | `release-notes` |
| 3 | Public source code, commit history, pull requests, build manifests; the researcher's own hands-on inspection of a released product | `source-code`; `product-inspection` |
| 4 | Official pricing and licensing pages, licence files, terms | `pricing-page` |
| 5 | First-party user feedback (the product's own feedback channels, support data, interviews, surveys, analytics, its own issue tracker) | `first-party-feedback`, `interview`, `survey`, `analytics`, `issue-tracker` (when it is the subject product's own tracker) |
| 6 | Independent evaluations (reviews, comparisons, benchmarks, test reports by parties without commercial ties) | `independent-review` |
| 7 | Community discussions (forums, Q&A sites, chat archives, public social media, third-party issue trackers) | `community-discussion`, `social-media`, `issue-tracker` (when it is not the subject's own tracker) |
| 8 | Research publications (academic papers, standards, published studies) | `research-publication` |
| 9 | Secondary market analysis (analyst reports, market overviews, news summaries) | `market-analysis` |

Assigning `source_type` deterministically:

- Classify by **what the document is**, not where it is hosted: a changelog file in a repository is `release-notes`; a code file is `source-code`; a pull request discussion is `source-code` for what the diff shows and `community-discussion` for user comments in it (two evidence candidates).
- An `issue-tracker` source is rank 5 when the tracker belongs to the product the evidence is about (users reporting to the vendor), rank 7 otherwise. Statements by maintainers in their own tracker about planned work count as rank 1 for the claim "planned" (they are first-party statements), never for "released".
- Roadmap pages, announcements and blog posts by the vendor are `first-party-docs`; they prove intent (`planned`, `under-development`), not availability.
- A hands-on trial, UI inspection or demo account check by the researcher is `product-inspection`: record the inspected product URL with `evidence_class: research-observation` (statements tagged `[observation]`), and state "hands-on inspection, version …, date …" in `limitations`. It ranks with source code for what was observed on the named version, never for other tiers or versions.
- A news article reporting a vendor announcement is `market-analysis` with the announcement's URL as `origin_key`; prefer capturing the announcement itself.

## Per source type

| `source_type` | Can prove | Cannot prove / typical bias | Verification steps |
|---|---|---|---|
| `first-party-docs` | That the vendor describes a capability, its configuration, limits, supported platforms; stated intent (roadmap) | That the feature works as described, is released for all tiers, or is used; docs lag or lead releases; roadmap items slip | Match against release notes and version; check the docs version selector and page date; confirm tier/plan restrictions; for high-impact states, inspect the product or source |
| `internal-doc` | The own product's intended design, vision, decisions | Shipped behaviour; docs drift from code | Check against code, release and baseline ([`capability-taxonomy.md`](capability-taxonomy.md#4-release-status)) |
| `product-inspection` | That the inspected version behaves as observed at the inspection date | Other tiers, plans, platforms or versions; behaviour under real data and load; prevalence of use | Record version, plan or tier, platform, date and the exact steps; repeatable by another researcher; paid products only with authorized access (`sources.require_public_or_authorized`) |
| `release-notes` | That a change shipped in a named version on a date | Completeness (notes omit items), quality, adoption; "beta" or "preview" scope | Note the version and channel (stable, beta, nightly); confirm the version is generally available; cross-check docs for tier limits |
| `source-code` | Implementation exists in a branch or commit; licence; dependencies | Release state (merged ≠ released), behaviour at runtime, usage | Record repository, branch, commit hash and path; check whether the commit is contained in a release tag; check feature flags and default configuration |
| `pricing-page` | Prices, plans, limits, licence terms at capture date | Discounts, enterprise deals, regional pricing; changes without notice | Capture date and currency; record plan names and limits verbatim; archive copy; revalidate under the `pricing` freshness area ([`evidence-policy.md`](evidence-policy.md#8-freshness-and-staleness)) |
| `first-party-feedback` | What users of the product reported through its channels | Market-wide prevalence; vocal-minority and power-user bias; complaints overrepresented | Count distinct reporters; note channel and period; check for templated or duplicated submissions |
| `interview` | Individual experiences, context, reasons, workflows | Prevalence; leading questions bias answers | Record the question asked, interviewee role (pseudonymised), recruiting channel; cross-check with other channels |
| `survey` | Distributions within the respondent sample | Population-wide numbers unless sampled representatively | Record sample size, recruiting, question wording, date; report as "x of n respondents" |
| `analytics` | Behaviour of instrumented users (usage, funnels, retention) | Reasons; behaviour of non-instrumented users; tracking gaps | Record dataset, period, definitions, filters; never extrapolate beyond the dataset |
| `issue-tracker` | Reported problems and requests, votes, maintainer responses and labels | Prevalence; trackers attract technical users; stale issues stay open | Record open/closed state, labels, vote count, date of last activity; check for a linked fix or release |
| `independent-review` | A tester's observed behaviour, comparisons at a date | Independence (sponsorship, affiliate links), test setup, version tested | Sponsorship check (below); record tested version and date; prefer reviews that show method |
| `community-discussion` | That specific users experienced or want something | Prevalence; negativity bias; brigading; old threads resurfacing | Check date per comment, distinct participants, whether the problem was later fixed |
| `social-media` | Individual statements, announcements, reactions | Prevalence; bots and coordinated posting; context loss | Check account age and history for vendor affiliation; prefer the linked original |
| `research-publication` | Findings under the study's method and sample | Transfer to this product or market; age of data | Record sample, method, date of data collection (not only publication); check funding statement |
| `market-analysis` | That an analyst or outlet claims a trend, size or ranking | Figures behind paywalls, undisclosed methods, vendor-sponsored rankings | Trace to the original data; never copy a market size or growth figure without the original source and method; tag as `[inference]` or quote as a claim |

## Dates

### Recording publication and retrieval

- `published`: the date the content was first published, or for a living page the "last updated" date shown on the page (state which in `limitations`). For a comment, the comment's date, not the thread's.
- `retrieved`: the date the researcher captured the content. Set once, never changed.
- `last_reviewed`: the date the content was last re-checked (staleness clock, [`evidence-policy.md`](evidence-policy.md#8-freshness-and-staleness)).

### Dating sources

When a source shows no date, try in this order and record the method in `limitations`:

1. Page metadata (`article:published_time`, `datePublished`, HTTP `Last-Modified`), feed entries, sitemap dates.
2. Version references in the text matched against the vendor's release dates ("works since 3.2" → not before the release date of 3.2).
3. Web archive first-capture date (an upper bound: published on or before).
4. Repository history of the file (commit date).
5. Dated references to the page from other sources (an upper bound).

Write the result as the earliest date the evidence allows only if one method gives a single date; for a bound, set `published: unknown` and state the bound ("published on or before 2026-08-03 per archive capture"). Undated evidence cannot reach `high` confidence for time-sensitive claims (pricing, release state, "recently").

## Unavailable sources

A source that could not be read during the run — paywalled, login-only, region-blocked, rate-limited, removed, excluded by robots.txt or terms, or in `sources.excluded` — is recorded, not silently skipped:

- In staging, list it under `## Sources unavailable` and in the `sources_unavailable` frontmatter list as `<url or source name> — <reason> — <date>`.
- Use only what is publicly visible (title, abstract, snippet) as evidence, labelled as such in `limitations`, and never infer the paywalled content.
- Do not use workarounds that circumvent access controls.
- The quality report lists unavailable sources with their impact on coverage.

## Vendor claims vs observed behaviour

A vendor's own statements prove what the vendor says and intends, not what the product does. Every evidence note whose source is published by a vendor (`first-party-docs`, `release-notes`, `pricing-page`, vendor blog or comparison page) records which kind of claim it captures in `claim_kind`:

| `claim_kind` | What the source states | Rank and use |
|---|---|---|
| `descriptive` | Checkable facts about the vendor's **own** product: settings, limits, API fields, plan contents, version and date of a change. | Rank 1 (docs), 2 (release notes) or 4 (pricing) for that product's capability state, subject to the verification steps above. The only kind that can be a `verified-fact`. |
| `marketing` | Superlatives, outcomes, "AI-powered", customer counts, performance numbers without method, value propositions. | A quoted claim of the vendor (`[fact] The vendor states "…"`). Never sets a capability state, a class or a comparison; confidence of anything resting on it alone at most `low`. |
| `comparative` | The vendor's statements about **other** products: comparison tables, "vs" and migration pages, "unlike X" claims. | Not rank 1 for the rival: a claim by an interested party. Never sets a rival's capability state; confidence about the rival at most `low` until the rival's own sources or an observation confirm it. For the vendor's own row it counts as `marketing`. |
| `unknown` | The kind cannot be told (mixed page, unclear authorship). | Treated as `marketing`. |

- Confirm marketing and comparative claims with release notes, source, documentation detail, hands-on inspection or independent reports.
- When observed behaviour contradicts the vendor's description, record both, set the state by observed behaviour, and add the contradiction to the capability note (QG-10).
- Customer logos, testimonials and case studies published by the vendor are vendor statements, not independent user statements.

## Detecting sponsorship in reviews

Before classifying a source as `independent-review`, check:

- Disclosure statements ("sponsored", "in partnership with", "we may earn a commission", "provided free of charge").
- Affiliate links or referral codes to the reviewed product.
- The publisher's ownership or partnership with the vendor; reviews hosted on the vendor's site or a reseller.
- Comparison pages published by one of the compared vendors (these are `first-party-docs` of that vendor with `claim_kind: comparative`).
- Incentivised reviews: platform badges or labels such as "incentivized review" or "received a free license", statements of gift cards, discounts or contest entries in exchange for a review, and bursts of reviews in a short period following a vendor review campaign. Record the incentive in `limitations`; incentivised reviews count as one `repeated-signal` origin per campaign at most, never as independent user statements.
- Uniformly positive language without stated limitations, or identical wording across several "reviews" (shared origin, see [`evidence-policy.md`](evidence-policy.md#5-independence-origin_key)).

If sponsorship or affiliation is found, classify the source as `first-party-docs` of the sponsor (when it is the vendor's content) or keep `independent-review` with the affiliation stated in `limitations` and confidence capped at `low` for evaluative claims. If you cannot tell, say so in `limitations`.
