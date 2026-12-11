---
id: STORY-01
type: story-proposal
title: <outcome-oriented title, verb first>
status: proposal
priority: should
size: unknown
opportunities:
  - O-01
evidence:
  - E-001
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-01: <title>

<!-- Format, INVEST check, non-functional criteria and relation rules: references/scoping-and-stories.md. File name equals the id (STORY-nn.md). Size only from evidence, else unknown. Set external_ref only when the story was exported to the tracker under the write-back policy. Every claim is tagged and cites evidence (E-nnn); assumptions stay [hypothesis] (A-nn, tested by EXP-nn). -->

## User story

As a <user segment>, I want <capability>, so that <outcome>. [signal] (E-nnn)

<!-- Or a job story: When <situation>, I want to <motivation>, so I can <outcome>. -->

## Context

<why this story; the opportunity O-nn it serves, the assumptions A-nn it tests or depends on, relevant findings F-nnn> [inference] (E-nnn)

## Acceptance criteria

1. Given <starting situation>, when <action>, then <observable result>.
2. Given <starting situation>, when <action>, then <observable result>.

## Non-functional criteria

- Given <state>, when <action>, then <measurable result>; from F-nnn (E-nnn). Thresholds only from evidence, else [unknown].

## Priority

<must | should | could | later | unknown> — <reason>

## Size

<xs | s | m | l | xl | unknown> — <basis, or the information missing>

## Dependencies

- <STORY-nn, tracker:<ref> or technical prerequisite from a feasibility finding, or "None.">

## Evidence

- (E-nnn) <what it supports>

## Linked opportunities

- O-nn <opportunity title> in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to <item_ref>: <refines | splits | replaces> — <reason>
