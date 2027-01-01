# FAQ

## Is AXCode a harness?

No. A harness turns an LLM into an agent (tools, execution loop, and results)—like Claude Code's Agent SDK or Codex App Server. AXCode drives those harnesses through one fast interface; it does not work without at least one installed agent.

Bring your own: Claude Code, Codex, Grok Build, OpenCode, Google Antigravity, Kiro, Pi, Muse Code, fx, or any [ACP agent](./providers-acp.md). See [Provider setup](./install.md#providers). (Longer read: [What is a harness?](https://t3.gg/blog/post/what-is-a-harness))

## Why use AXCode instead of Claude Code or the Codex app?

- **Bring your own subscription**: Use Claude, Codex, and every other agent you already have installed in one place.
- **Remote-first**: Run `axcode up` on any box and drive it from anywhere.
- **Native mobile app**: Approve steps, review PRs, and steer threads from iOS and Android.
- **Open source (MIT)**: Fork the source code under your own branding if you ever want something different.

## Can I use AXCode with my Claude Code subscription?

Yes.

## How much does AXCode cost?

Nothing. You pay your own model/agent providers. Axurion Connect is free for up to 3 connected host machines per account (phones and browsers don't count). You can also self-host or use LAN/Tailscale.

## Can I fork or redistribute AXCode?

Yes, for the source code. The [MIT License](https://github.com/korefs/AXCode/blob/master/LICENSE) covers source code only—not the AXCode name, logos, or icons. Any public fork or build must use its own branding. AXCode is based on T3 Code and is not affiliated with T3 Tools, Inc., so the [T3 Code trademark policy](https://github.com/korefs/AXCode/blob/master/TRADEMARK.md) applies to T3 names and logos too.

## Why is my Claude 5-hour limit draining so fast?

Since v0.1.7, Claude in AXCode drains your 5-hour limit at the same rate as Claude Code directly (an earlier Anthropic Agent SDK discrepancy has been resolved). If you still see it, [update AXCode](./updating.md) on the machine running your agents.

## How do I use AXCode remotely?

Your agents run wherever the AXCode server runs (desktop, server, or VPS). Run `axcode up` on that machine and connect via Axurion Connect, LAN, Tailscale, or [app.axurion.co](https://app.axurion.co). See [Remote access](./remote-access.md).

## How do I use AXCode on my phone?

Open [app.axurion.co](https://app.axurion.co) in the phone's browser and sign in with Axurion Connect, or open a pairing link from your computer. The iOS and Android apps are in private beta and are not in the app stores yet. The phone is a remote control: your computer runs the agents and must stay on. See [Remote access](./remote-access.md).

## Why does Axurion Connect keep disconnecting?

Open **Settings → Environments**, select the machine, and choose **Details**—the first failed check identifies the cause. See [Axurion Connect troubleshooting](./t3-connect-troubleshooting.md). Tailscale also works great as a direct fallback.

## Will I get banned for using my subscription?

No. AXCode stays within the TOS of Claude Code, Codex, Google Antigravity, Grok Build, and official ACP bindings.

## Can I add a bunch of accounts for one provider?

AXCode intentionally does not include an automatic multi-account switcher to avoid risking provider TOS bans. Adding a separate work/personal account is supported ([Codex](./providers-codex.md#use-multiple-accounts), [Claude](./providers-claude.md#multiple-accounts-and-presets)). For larger pools managed externally (e.g. via [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI)), AXCode can display pooled limits under Usage ([Connect a hub](./usage.md#connect-a-cliproxyapi-hub)).

## Can I use an API key or OpenRouter instead of a subscription?

Yes. Add another provider instance in **Settings → Providers** with its own environment variables and endpoint (your subscription setup stays untouched). See [OpenRouter for Claude](./providers-claude.md#openrouter-and-local-routers) and [Providers](./install.md#providers).

## Does AXCode support local models?

No. AXCode focuses on frontier coding agents.

## Does my code go to AXCode servers?

No. Code and prompts go directly from your machine to your chosen provider. With Axurion Connect, traffic travels over a Cloudflare tunnel (`cloudflared` on your machine); AXCode's relay coordinates the link without proxying your HTTP/WebSocket sessions.

AXCode has no default analytics destination, so it sends no product usage events unless a server is configured with one. See [Product usage data](./telemetry.md).

## Worktrees are eating my disk. How do I clean them up?

Enable automatic cleanup in **Settings → Worktrees → Cleanup**, or run **Delete now** in **Settings → Maintenance → Cleanup**. See [Storage cleanup](./project-settings.md#storage-cleanup).

## Is there voice input?

Yes—on-device speech on iOS, Android, and macOS 26+ desktop, or via a paired environment on web/desktop/mobile. See [Voice input](./voice-input.md).

## Does it work on Windows, Mac, and Linux?

Yes, all three (desktop app and CLI). Note: there is no standalone `axcode` binary for Intel Macs (use the desktop app there), and Windows users can also run agents inside WSL. See [Install](./install.md).

## Why is my provider not showing up?

Usually the provider CLI is not installed, not signed in, or not on the `PATH` of the **server machine** (especially with version managers). Authenticate on the server machine first (e.g. `codex login` or `claude auth login`) and set **Binary path** in **Settings → Providers** if needed.
