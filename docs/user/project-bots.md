# Project bots in AXCode

Choose **+** next to **Bots**, or search for **Create bot** in the command palette. Pick a project, keep or change the suggested name, choose a shape and color, and select a model. Leave the instructions blank for a general-purpose assistant. If the model offers reasoning levels, you can also choose the effort.

New bots start with **Full access** when the provider and environment allow it. This lets the bot run commands and edit files without asking, including during scheduled routines. Select **Supervised** to require approval. Existing bots keep their permissions.

On mobile, open **Settings → Scheduled tasks**, then select **Create bot**. Choose a project and model. Use a 24-hour time such as `22:00`.

## Conversations and activity

Bots stay at the top of the active list in creation order. They keep their place while they work and when they finish. You can pin bots. Snooze and Settle are available only for ordinary chats.

The bot’s avatar and a short status in your app language stay visible while it works, including between replies. The status disappears when the bot finishes or needs your input. All its messages stay in the conversation. Open **Activity log** to inspect commands, tools and subagents, then choose **Back to chat** to return. Requests for approval and questions still appear in the conversation.

## Bot details

Select the bot’s name at the top of the conversation to change its name, avatar, instructions or model. You can also see its routines and skills. Open **What I remember** to review or edit its saved notes.

In **Settings → Appearance**, set **Chat width** for regular chats and **Bot chat width** for bots. Bots use **Full** by default. To change one bot, open its profile, choose **Chat width** and save. Choose **Default** to follow the bot setting again. Widths are saved on this device.

**Start fresh** starts a new session with the next message. You can cancel before sending it. Earlier messages stay visible above a divider and aren’t sent to the new session. The bot keeps its settings, routines and saved memories.

## Change the model or reasoning effort

Open the bot and select the model name in the message box. Before the first message, you can also click the model under the bot’s name. On mobile, open the conversation’s model picker. Choose another model or adjust the reasoning effort if the model supports it. The bot keeps its conversation, memory, permissions and schedules.

An idle bot saves your selection immediately. Its next message, scheduled routines and daily review use the saved selection. If the bot is working or waiting for an answer, finish that turn before changing providers.

In bot details, add up to three fallback models. If the provider reaches its usage limit, AXCode tries them in order. The next new request still starts with your primary model.

## Conversations and routines

Open a bot like any other conversation. It can use its provider's tools, project files and terminal within the permissions you grant. A supervised bot may need approval to continue. Keep the AXCode server running for scheduled work. The app can be closed when a separate server or [background service](./background-service.md) is running.

On desktop and web, select the bot’s name, then **+** next to **Routines** to add a routine. On any device, you can also use **Scheduled tasks** and choose the bot's existing thread as the destination. Use **Run now** to check the result, or pause, edit or delete a routine there.

## What a bot remembers

During a direct conversation, bots with access to the memory tool can save a lasting preference, project decision, correction, commitment or another fact they expect to use again. Ask the bot to remember something or correct an earlier note. You can check and edit the notes from the bot’s profile. Routine progress and short acknowledgements don’t need a memory entry.

Providers without the tool can still save short explicit requests such as “Remember that I prefer kilometers” when a reply completes. The daily review consolidates the notes and can pick up important details that were missed.

## Daily memory review

Every bot starts with a daily review at **22:00 in the server's time zone**. You can change the time at creation or edit the routine later. It queues a message in that bot's conversation, so the result is visible. The selected model reviews recent messages together with the previous summary and updates its notes on preferences, decisions and unfinished work. A review uses your provider quota like a normal turn.

## Local memory

Choose **Settings → Threads → Agent memory** for the server or a specific project. On mobile, use the server settings. Each bot has separate notes. Regular chats in a project share recent assistant response excerpts. The server stores these under its state directory. Relevant content is included in prompts to the selected model. Avoid putting secrets in conversations.

AXCode uses [Etch](https://github.com/francogalfre/etch) by default. The server looks for `~/.etch/bin/etch` or the `etch` command. Install the official CLI on the machine hosting each environment. Running `npx --yes etch-memory@0.2.0 --version` downloads the Etch binary without registering hooks in your projects.

You can also install [Engram](https://github.com/Gentleman-Programming/engram) and make `engram` available to the server, or install [Basic Memory](https://github.com/basicmachines-co/basic-memory) and make `bm` available. AXCode uses local Markdown notes for Basic Memory. Each backend keeps its own notes. If a tool is missing or times out, AXCode uses the latest local summary for that backend.

Choose **Off** to stop reading and writing memory. This leaves existing notes on disk. Pause or delete the review in **Scheduled tasks** to stop its daily model call.

## Chat backgrounds

In **Settings → Appearance → Chat background**, choose Plain, Aurora, Moonlit valley, Silent isles or Lookout. New profiles use Lookout with animation on. Turn off **Animate background** for a still image. The app also respects the system’s reduced motion setting.

On desktop and web, **Extend behind sidebar** is on by default. Turn it off to keep the scene within the conversation. The sidebar stays shaded for readability.

Use **Choose image** to select a PNG, JPEG, WebP or GIF up to 32 MB, including animated GIFs. The choice stays on that device. On mobile, choosing a preset removes the previous custom background from the app.
