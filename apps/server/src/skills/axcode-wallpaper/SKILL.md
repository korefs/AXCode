---
name: axcode-wallpaper
description: Create a still or animated wallpaper for the user's own AXCode chat. Use for chat backgrounds and custom wallpaper art, including pixel art. Excludes project UI, OS wallpapers and full themes.
---

# AXCode chat wallpaper

## Get a brief

Use the user's language and keep choices from earlier messages or supplied references. Ask only for missing decisions, together in one short turn. Use the host's question UI if available, otherwise ask in chat. Wait for the answer before rendering.

- If motion is unspecified, offer a still image or a seamless animation. Words like “live” or “com movimento” already answer this.
- If the look is vague, offer two or three concrete directions and a custom choice. For example, “Prefere uma noite azul em pixel art, uma floresta com vaga-lumes ou outra cena?” Ask about palette or motion details only if they matter.
- If the brief is clear, create it immediately. When the user delegates creative choices, make those choices and proceed. For “um fundo verde animado”, ask about the scene only. For “um lago azul em 8 bits com estrelas cadentes”, proceed with animation.

## Make the file

Create original artwork or use assets the user provides. Use available image tools or render with code. Save a new file at the requested destination or in a local output folder outside project source. Preserve earlier versions. This is a device-local wallpaper. Leave project code, themes, settings and app storage untouched.

Custom images fill the chat with a centered cover crop, unlike panoramic presets. Default to landscape for desktop and portrait for phones. Keep the focal point visible after cropping, leave quiet space behind text and avoid fine detail under the composer. Use crisp integer scaling for pixel art.

- Still: export PNG. JPEG or WebP also work.
- Animated: export an infinitely looping GIF and a matching PNG. Animate a few details with smooth periodic timing, such as reflections, drifting mist or blinking lights. Avoid flashes. Start with a complete, attractive frame for reduced motion. Use a modest resolution and frame rate, and optimize unchanged regions.

Keep each file below 32 MiB. Decode the output to verify dimensions and size. For GIFs check distinct frames, timing, loop metadata and the transition across the seam. Inspect the image and a center crop. If rendering is unavailable, explain the limitation and offer a runnable generator. Never claim an unrendered file exists.

## Deliver

Preview the actual file if possible. Link the finished files separately so the user can save them, including from a remote session. Explain how to apply in the user's language: Settings → Appearance → Chat background → Choose image. For a GIF, enable Animate background. System reduced motion can keep it still. Do not claim the wallpaper was applied.
