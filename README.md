<p align="center">
  <img src="assets/icon.svg" width="96" height="96" alt="">
</p>

<h1 align="center">AXCode</h1>

<p align="center">
  <strong>Give your project a bot that remembers how you work.</strong>
</p>

<p align="center">
  AXCode brings your coding agents, terminal, and Git changes into one workspace.<br>
  Run Codex, Claude Code, OpenCode, and more on your machine with your own accounts.<br>
  Pick up the same conversation on desktop, web, or mobile.
</p>

<p align="center">
  <strong><a href="#run-from-source">Run from source</a></strong> ·
  <a href="#features">Features</a> ·
  <a href="#create-a-bot">Create a bot</a> ·
  <a href="#what-a-bot-remembers">Memory</a> ·
  <a href="#pair-two-models">Orchestration</a> ·
  <a href="#connect-another-device">Remote access</a>
</p>

<img src="assets/landscapes/starlight.gif" width="100%" alt="Starry night, an animated AXCode background with a crescent moon over a mountain lake.">

## Features

- **[Project bots](docs/user/project-bots.md)** stay above your chats in the sidebar. Give each one a name, an animated avatar, instructions, a model, and its own permissions.
- **[Selective memory](#what-a-bot-remembers)** lets a bot keep decisions and corrections across sessions. You can read and edit every saved note.
- **[Bot routines](#schedule-a-routine)** run on a schedule and post results in the bot’s conversation. Open the [activity log](docs/user/project-bots.md#conversations-and-activity) to inspect commands, tools, and subagents.
- **[Connected apps](#connect-your-apps)** let bots look up a Slack discussion, find a document in Drive, or check which pull requests still need review.
- **[Orchestration profiles](#pair-two-models)** pair a model that plans and reviews with one that does the work. Each role can use a different provider and its own fallback models.
- **Parallel development** lets you run agents in separate Git worktrees. Review their diffs, run tests in the terminal, and open pull requests from the same workspace.
- **[Animated backgrounds](docs/user/project-bots.md#chat-backgrounds)** include the pixel landscapes on this page. In **Settings → Appearance**, pick a scene, turn off motion, or use your own image. You can set different widths for chats and bots.

## Create a bot

**Nova** writes release notes for Orbit, a fictional podcast player. Tell Nova once who the notes are for.
The next time you start a session, just give it the release tag.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/user/images/axcode-bot-chat-dark.png">
  <img src="docs/user/images/axcode-bot-chat-light.png" width="100%" alt="Nova remembers that release notes are for listeners and drafts three changes for Orbit 1.5 below the fresh start divider.">
</picture>

_The AXCode interface with a scripted conversation. [See Nova’s saved note](docs/user/images/axcode-bot-memory.png)._

1. Open a project. Choose **+** next to **Bots** or search for **Create bot** in the command palette. On mobile, go to **Settings → Scheduled tasks → Create bot**.
2. Choose a model and permissions. New bots default to **Full access** where supported, so they can run commands and edit files without asking, even on a schedule. Choose **Supervised** if you want approval prompts.
3. Add optional instructions and create the bot. In the chat, try “Remember that our release notes are for listeners. Skip internal changes.”
4. Open the bot’s profile and check **What I remember**. On desktop and web, click the bot’s name and choose **Memory**.
5. Choose **Start fresh**, then ask for a draft based on the commits since your last release.

You can switch models without losing the bot’s history, notes, or routines. Add up to three fallback models in its profile. If you hit a usage limit, AXCode tries them in order. The next request starts with your primary model again.

## What a bot remembers

Each bot keeps its own notes. In the same project, Nova can remember who reads the release notes while Scout remembers which tests need a real device. Regular chats share short excerpts from recent agent replies within the project.

**During a chat**, bots with the memory tool can save preferences and project decisions as you talk. Ask the bot to correct an outdated fact or edit the note yourself.

**Start fresh** keeps earlier messages visible above a divider. The next session gets the bot’s instructions and saved notes without the old conversation.

**Daily review** runs at **22:00 in the server’s time zone** by default. The bot compares recent messages with its notes, updates decisions, and summarizes unfinished work. The review appears in chat and uses provider quota. Change the time or pause it in **Scheduled tasks**.

<details>
<summary>Choose a memory backend or turn memory off</summary>

Open **Settings → Threads → Agent memory** for the server or a specific project. On mobile, use the server settings.

AXCode supports **Etch** (default), **Engram**, and **Basic Memory**. [Install the matching tool](docs/user/project-bots.md#local-memory) on the machine running AXCode. Each backend keeps separate notes. If the tool is unavailable, AXCode uses the latest local summary for that backend.

Choose **Off** to stop reading and writing memory. Existing notes stay on disk. To stop the daily model call too, pause or delete the review in **Scheduled tasks**.

</details>

## Schedule a routine

In **Scheduled tasks**, choose the bot’s existing conversation and set a schedule. Here’s a Friday routine for Nova.

> Compare the current branch with the latest release tag. Draft the release notes and flag anything that still needs testing. Leave the draft here for me to review.

Choose **Run now** to try it. Keep the AXCode server running for scheduled work. On desktop and web, use the calendar in the bot’s chat to pause or resume a routine.

## Connect your apps

Open **Settings → Tools → Connected apps**, add a [Composio project key](docs/user/project-bots.md#connected-apps), and choose **Connect** for the app you want.
Bots can search Gmail, Google Calendar, Google Drive, Notion, and Slack. On GitHub they can find issues and pull requests.

These tools are read-only. **Each connected account is shared by default across all bots and projects on that server**, including scheduled routines. Turn off access for individual bots in their **Apps** tab. Disconnecting an account removes it for everyone on the server.

## Pair two models

Create a profile in **Settings → Threads → Agent orchestration** or **Settings → Providers** on mobile. Pick the profile from the chat’s model picker.

- The **Orchestrator** answers quick questions, plans larger tasks, and reviews the results. It can ask for a specific fix or revise the plan.
- The **Executor** investigates, makes changes, and runs checks until the work is complete or it needs help. **Executor · Verify** marks an independent check of preliminary findings.

Each role gets a primary model and up to seven fallbacks. If a model fails, its replacement can finish the request. The next request starts with the primary models again.

Changes to a model or reasoning effort in the picker apply only to that chat. Existing chats keep their choices when you edit a saved profile. Select the profile again to pick up edits, or choose **Turn off** to return to one model.

**Plan** stops before execution. Every stage uses the chat’s [permissions](docs/user/permission-modes.md), including fallbacks. Stopping a run or denying permission never triggers a fallback.

## Run from source

Install [Git](https://git-scm.com/) and [Vite+](https://viteplus.dev/guide/). The repository pins Node.js and pnpm in [package.json](package.json).

```sh
git clone https://github.com/korefs/AXCode.git
cd AXCode
vp i
vp run dev --home-dir "$HOME/.axcode-dev" --no-seed
```

Open the full pairing URL printed in the terminal. Keep it private. These flags store development data in `~/.axcode-dev` and skip importing history from another installation.

- **Desktop** — Run `vp run dev:desktop --home-dir "$HOME/.axcode-dev" --no-seed` in place of the last command.
- **iOS and Android** — Follow the [mobile build guide](apps/mobile/README.md#development) or the [Nitro client guide](apps/mobile-nitro/README.md).
- **Providers** — Open **Settings → Providers** and [set up an agent](docs/user/install.md#providers) on the machine running AXCode. To explore the interface without spending credits, choose **Replay (dev)** for recorded replies.

## Connect another device

**Tailscale** works without a beta invitation. Join the same private network on both devices.

1. On the host, open **Settings → Sharing & access** and enable **Tailscale HTTPS**. Enable **Network access** if prompted.
2. Under **Authorized clients**, create a link and select the Tailscale HTTPS address.
3. On the other device, choose **Add environment → Connect with Tailscale**. Scan the QR code or paste the link.

Keep the host running. Revoke individual devices under **Authorized clients**.

**Axurion Connect** is in private beta. With Node.js 26 and npm on the computer where your agents run, install the [AXCode host](docs/user/install.md) and sign in with your invited email.

```sh
npm install -g https://app.axurion.co/axcode.tgz
axcode connect
```

Keep the terminal open. Visit [app.axurion.co](https://app.axurion.co) on your other devices with the same account. Enable device approval under **Settings → Sharing & access** to review each new connection. A fresh source checkout needs [separate configuration](docs/operations/02_connect-setup.md).

## Where your data goes

AXCode stores chats and memory on the machine running the server. Your chosen providers can receive prompts, saved notes, attachments, file contents, and command output. Each model call, including reviews and retries, can count toward your bill.

Composio processes connected app requests. Results can reach the model and remain in chat history after you disconnect an account. Keep secrets out of saved notes.

## Documentation

[Bot guide](docs/user/project-bots.md) · [Development](docs/operations/00_development.md) · [Architecture](docs/internals/01_architecture.md) · [Security](SECURITY.md) · [Releases](https://github.com/korefs/AXCode/releases)

## Credits and license

Thanks to the [T3 Code](https://github.com/pingdotgg/t3code) team and contributors for the [original source code](https://github.com/pingdotgg/t3code/tree/9068108e5e24afcb71df4d414b3b7da4e01f82d8).
AXCode is an independent product and an unofficial fork. T3 Tools, Inc. is unaffiliated with AXCode and does not maintain or endorse it.

The source code is available under the [MIT license](LICENSE). T3 Tools, Inc. retains its [trademarks and branding](TRADEMARK.md).
