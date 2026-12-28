---
name: rdd-semantic-check
description: Semantically review implementation and changes against this repository's .rdd goals, requirements, and ADRs. Use when asked to check RDD alignment, traceability, or semantic consistency.
---

# RDD semantic check

Assess whether the implementation and relevant changes are consistent with the
intent documented in this repository's `.rdd/` artifacts. This is an
evidence-based semantic review, not a deterministic validator and not a
substitute for structural checks.

## Review procedure

1. Read `.rdd/README.md` and identify the goals, requirements, and ADRs relevant
   to the requested scope. Follow their links and read the referenced artifacts.
2. Determine the review scope from the user's request. Inspect the relevant
   changes, implementation, and tests.
3. Compare implementation and observed behavior with the artifacts:
   - Does the implementation serve the intent of its goals?
   - Are applicable requirements implemented and supported by evidence?
   - Are relevant non-functional constraints and ADRs respected?
   - Are there contradictions, omissions, unsupported assumptions, or
     requirements without verification evidence?
4. Ground every finding in specific evidence. Distinguish confirmed mismatches
   from uncertainty and missing evidence.
5. Report scope, findings ordered by impact, and material limitations. If no
   mismatch is found, say so without implying correctness has been proven.

## Boundaries

- A trace link is not proof that implementation satisfies a requirement.
- Do not invent requirements or silently resolve ambiguity in an artifact.
- Semantic judgments are AI-assisted and non-deterministic; state uncertainty.
- Do not modify files as part of a review unless the user separately asks.
