# CLI reference (`axcode`)

The `axcode` command runs and manages AXCode servers, background services, remote access, threads, workflows, and diagnostics. Run `axcode --help` or `axcode <command> --help` for full flags.

See [Install AXCode](./install.md#command-line) for installation (`curl -fsSL https://korefs.github.io/AXCode/install.sh | sh` or `irm https://korefs.github.io/AXCode/install.ps1 | iex`).

## Running and connecting

| Command                          | Description                                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `axcode [path]` / `axcode start` | Start a foreground server and open the web app (optionally in a project directory).                                                   |
| `axcode serve`                   | Start the server without opening a browser (`--lan`, `--tailscale-serve`, `--host`, `--port`, `--base-dir`).                          |
| `axcode app [path]`              | Open a directory as a project/thread in the running desktop app.                                                                      |
| `axcode up`                      | Interactive setup for remote access (Axurion Connect and/or LAN) plus background service (`--connect`, `--lan`, `--no-lan`, `--yes`). |
| `axcode connect`                 | Manage Axurion Connect (`axcode connect`, `--for <email>`, `request`, `status`, `login`, `logout`, `link`, `unlink`).                 |
| `axcode status`                  | Show how other devices can reach this host (`--json`).                                                                                |
| `axcode pair`                    | Generate a one-time pairing URL / QR code (`--tailscale`, `--scope <scope>`).                                                         |

## Background service and updates

| Command                   | Description                                                                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `axcode service`          | Manage the background service (`install`, `status`, `restart`, `uninstall`, `protect [--undo]`). See [Background service](./background-service.md). |
| `axcode update [version]` | Update `axcode` and the service (`--channel nightly`, `--allow-downgrade`, `--yes`).                                                                |
| `axcode install`          | Install this version as the `axcode` command. To install the background service, run `axcode service install`.                                      |
| `axcode uninstall`        | Remove the launcher, background service, and downloaded versions (keeps `~/.axcode/userdata` and `service.env`).                                    |

## Threads, projects, and workflows

| Command           | Description                                                                                                                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `axcode thread`   | Script threads on the host (`start`, `send`, `show`, `configure`, `list`; supports `--wait`, `--json`, `--worktree`, `--provider`, `--model`, `--option`). See [Host scripts](./outside-agents.md#host-scripts-t3-thread). |
| `axcode project`  | Manage projects on the host (e.g. `axcode project add <path> --track <folder>`).                                                                                                                                           |
| `axcode workflow` | Start and steer durable workflows (`start`, `list`, `show`, `resume`, `cancel`, `questions`, `signal`, `withdraw`, `hooks`, `store`). See [Workflows](./workflows.md).                                                     |

## Environments, auth, themes, and policy

| Command              | Description                                                                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `axcode environment` | Name this environment on every device (`axcode environment name "Big Box"`, `--reset`), or link peer environments (`link <addr> --pairing-code <code> --access <mode>`, `--from <file>`). |
| `axcode auth`        | Manage pairing codes, sessions, and Axurion Connect device approvals (`pairing create`, `session list/revoke/issue`, `connect-device list/approve/revoke`).                               |
| `axcode theme`       | Manage server-published themes (`set <id>`, `clear`, `show`). See [Appearance](./appearance.md#environment-themes).                                                                       |
| `axcode policy`      | Validate, inspect, and generate MDM/GPO templates for [managed policies](./managed-policy.md) (`check`, `show`, `settings`, `templates`).                                                 |

## Diagnostics and maintenance

| Command                | Description                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `axcode doctor`        | Inspect database size and reclaim disk space (`--dry-run`, `--fix`); names a settings file it cannot read. |
| `axcode browser setup` | One-time Linux host setup (AppArmor sandbox profile, libraries, fonts) for the headless preview browser.   |
| `axcode browser open`  | Open a URL in the thread's built-in browser or the default browser; Linux terminals use it as `BROWSER`.   |
| `axcode trace summary` | Summarize local server trace latency and errors (`--since 30m`, `--limit 50`).                             |
| `axcode triage`        | Launch Claude Code, Codex, or Antigravity in your terminal with the AXCode triage playbook.                |
| `axcode feedback`      | Send or inspect agent feedback reports (`list [--json]`, `--kind`, `--subject`, `--expected`, `--actual`). |
