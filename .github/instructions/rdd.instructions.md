---
applyTo: "**"
---

# Requirements-Driven Development

- Read `.rdd/README.md` and the relevant goals, requirements, and ADRs before
  planning an implementation.
- Keep requirements synchronized with requested behavior. Add a requirement
  or update an existing one when a change introduces or changes externally
  observable behavior or a project constraint.
- Do not create requirements for implementation details that do not affect
  behavior or project constraints. Record significant technical choices as
  ADRs when their trade-offs will matter later.
- If intended behavior, acceptance conditions, or a material constraint is
  ambiguous, ask the user a focused question before choosing. If intent is
  clear, record it and proceed without asking for confirmation of an obvious
  requirement.
- Link each requirement to its goal and include a `## Verification` section
  with evidence links or an `Unverified:` rationale. Update the `.rdd/README.md`
  index and related links when adding artifacts.
- Implement against the relevant requirements and add or update appropriate
  verification evidence. Do not claim a requirement is satisfied based only on
  a trace link or an AI assessment.
- Keep `.rdd/` project-specific: do not invent goals, requirements, constraints,
  or decisions to fill out the structure.
