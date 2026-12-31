---
applyTo: "**"
---

# Requirements-Driven Development

`.rdd/MODEL.md` defines the artifact format and its rules. Follow it exactly.

- Read `.rdd/README.md`, `.rdd/MODEL.md`, and the relevant goals, requirements,
  and ADRs before planning an implementation.
- Keep requirements synchronized with requested behavior. Add a requirement
  or update an existing one when a change introduces or changes externally
  observable behavior or a project constraint.
- Do not create requirements for implementation details that do not affect
  behavior or project constraints. Record significant technical choices as
  ADRs when their trade-offs will matter later.
- Everything you draft starts as `Proposed`. Record an approval only after the
  named person explicitly approves that artifact. If you change the meaning of
  an approved artifact, return it to `Proposed`.
- If intended behavior, acceptance criteria, or a material constraint is
  ambiguous, ask the user a focused question before choosing. Record what stays
  unresolved under `## Open questions`. If intent is clear, record it as
  `Proposed` and proceed without asking for confirmation of an obvious
  requirement.
- Implement against the acceptance criteria and keep one or more verification
  records per criterion. Use `Unverified:` with the reason when evidence is
  missing. Do not claim a requirement is satisfied based only on a trace link
  or an AI assessment.
- Update the `.rdd/README.md` index and related links when adding artifacts.
- When you report your work, list the artifacts that are still `Proposed`, any
  open questions, and any unverified criteria.
- Keep `.rdd/` project-specific: do not invent goals, requirements, constraints,
  or decisions to fill out the structure.
