---
name: axcode-skill-creator
description: Author and validate a reusable agent skill from a description or a repeated workflow.
---

# Skill creator

Identify the target agent, project or personal scope, trigger examples, expected deliverable and actions requiring approval. Infer obvious details. For vague requests ask for an example input and what a good result looks like. Check existing skills for a matching name or workflow.

Follow the target provider's installed skill conventions and creator tools when available. Prefer project scope when requested. Use a discoverable location supported by that provider, such as .agents/skills for Codex or .claude/skills for Claude Code. For an unknown provider deliver a portable folder and explain how to choose its destination. Never overwrite a different skill, install globally without consent, or edit AXCode's bundled catalog.

Create a lowercase hyphenated folder containing SKILL.md with YAML name and description matching the folder and defining when to use it. Write concise instructions for collecting gaps, performing the work, checking outputs and handling failures. Preserve permission boundaries. Include scripts or references only when reusable. Exclude secrets and task-specific private data.

Validate the frontmatter, relative paths and any scripts in isolation. Check a clear request, an ambiguous one and a near miss. Return the path and a sample invocation. Explain whether a provider refresh or new session is needed. Do not claim discovery until confirmed.
