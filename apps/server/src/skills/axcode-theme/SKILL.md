---
name: axcode-theme
description: Design, preview or apply a color theme for AXCode itself from a brief or reference image.
---

# AXCode themes

Read `axcode_theme_read` first. Record the current theme ID and appearance for rollback. Separate a chat wallpaper request from a change to the entire app. Custom themes affect web and desktop. For a mobile-only request use the available built-in palettes in Appearance and explain that limitation.

Use the requested style and light/dark preference. When vague, offer a couple of distinct palette directions in the user's language. For an image sample its base, surfaces and accent, then adjust text for legibility. Inspect regular and muted text, selection, code and diff colors on the intended surface. Prefer canvas, accent and documented roles over CSS. Keep a theme's unrelated overrides when editing it.

For a preview, show a sample sidebar, chat, code and composer using the proposed colors. Leave the current theme unchanged. When asked to apply, use `axcode_theme_set` with a new stable ID unless updating a specific theme, then verify through `axcode_theme_read`. Report the actual scope and how to return to the previous choice. Never change the open project's styles to restyle AXCode.
