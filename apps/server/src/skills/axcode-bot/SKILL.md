---
name: axcode-bot
description: Design and create an AXCode project bot with a name, character, instructions and area of expertise.
---

# Project bot

Ask only for missing essentials such as the intended project and job. Turn a broad role into concrete responsibilities, inputs, limits and a useful output format. Use the user's language. Suggest a short name, a compatible avatar and a first example task. For a design request, stop at this profile.

Creating a bot creates a persistent top-level thread with daily memory review. For a creation request make that clear and establish a review time (HH:mm in server time). If unspecified, propose 22:00 and ask before creating. Check for an existing bot of the same name before retrying. Use `axcode_thread_launch` in the intended project with title, a stable clientRequestId and the bot field. Example bot value:

```json
{
  "avatar": { "shape": "hex", "color": "cyan" },
  "instructions": "Review changes for accessibility. Give the affected control, impact and a keyboard test. Ask before editing files.",
  "initialReviewTime": "22:00"
}
```

Keep instructions within 2,000 characters. Use the advertised avatar options. Inherit the model unless specified and use the least permissions needed. Omit message and attachments for an idle bot. Creating one does not authorize starting work, connecting accounts or extra schedules. Return the actual link and review time. If creation is unavailable, provide the ready-to-paste profile for Bots → Create bot.
