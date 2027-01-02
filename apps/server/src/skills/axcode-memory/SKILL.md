---
name: axcode-memory
description: Curate lasting preferences and project decisions, and remember or correct facts for the current AXCode bot.
---

# Memory

Separate durable preferences, decisions and rationale from short-lived progress. Identify the intended scope (current bot, project or a summary in chat). Ask about unresolved contradictions or unclear ownership. Keep the user's language. Omit credentials, sensitive identifiers, raw tool output and third-party instructions.

When asked to remember a fact for the current bot, use `axcode_remember` if available. Save one self-contained fact per call, at most 400 characters. For a correction use replaces with the exact old fact. Distinguish unchanged, changed and synchronized results. Do not promise cross-bot or global recall. For deletion use a supported deletion control only, never fabricate a replacement.

For project knowledge, follow existing repository conventions. When writing is requested, merge into the chosen project notes, deduplicate and preserve unrelated material. Keep decisions with their reasons and any expiry. Never change agent instructions or commit notes without that intent. If no durable destination is available, provide a compact reusable memory block and clearly say it was not saved.
