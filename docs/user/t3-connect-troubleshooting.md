# Axurion Connect troubleshooting

Axurion Connect checks four stages when you connect.

1. **This device** reaches Axurion Connect over the internet.
2. **Axurion Connect** verifies your sign-in and host link.
3. **The host's tunnel** (`cloudflared`) forwards the request to the host.
4. **AXCode on the host** answers.

When a connection fails, open **Settings → Environments**, select the environment, and choose **Details**—the first failed stage identifies the cause below. On the host itself, run `axcode connect status` or check **Settings → Sharing & access**.

## The host's tunnel is offline

Axurion Connect could not reach the host's tunnel (host is asleep/offline, AXCode isn't running, or outbound port 7844 is blocked).

1. Confirm the host is awake and running AXCode.
2. Run `axcode connect status` on the host.
3. If the host was offline for 7+ days on an older version, start and update AXCode on the host to recreate its tunnel.

## Port 7844 is blocked on the host

`cloudflared` connects outbound to Cloudflare on **TCP and UDP port 7844** (normal web traffic still works when 7844 is blocked).

- **Tailscale exit node**: Run `tailscale set --exit-node=` on the host or allow outbound 7844 on the exit node.
- **Work VPN / firewall**: Allow outbound TCP/UDP 7844, or bypass Axurion Connect by adding a direct Tailscale route ([Reach one machine several ways](./remote-access.md#reach-one-machine-several-ways)).

## The tunnel works, but AXCode does not answer

The tunnel is up, but AXCode didn't respond on `127.0.0.1` (crashed, starting up, port changed, or `T3CODE_HOST` bound only a non-loopback IP).

Restart the foreground host with Ctrl+C and `axcode connect`. Check `axcode connect status` from another terminal.

## The Axurion Connect address does not resolve or answer

The host's Axurion Connect address failed DNS, TLS, connection, or timed out.

1. Confirm the host is online and run `axcode connect status`.
2. If only the host fails, check DNS/VPN/proxy (stale DNS caches clear in ~30 minutes).
3. If the address no longer points to this host, re-link it: toggle **Axurion Connect** off and on in **Settings → Sharing & access**, or run `axcode connect link` and restart the server.

## This device can't reach Axurion Connect

The issue is on the client device's network:

1. Check for captive portals or dead Wi-Fi.
2. Temporarily disable VPNs, firewalls, ad blockers, or DNS filters (on iPhone, test turning off Wi-Fi **Connectivity Assist**).
3. Try another network or add a direct Tailscale route ([Reach one machine several ways](./remote-access.md#reach-one-machine-several-ways)).

## Sign-in, account, or link problems

- **Different account**: Sign in to the same Axurion Connect account on both sides (on host: `axcode connect logout && axcode connect`).
- **Axurion Connect disabled on host**: Turn on **Settings → Sharing & access → Axurion Connect** or run `axcode connect`.
- **Link not yet applied**: Restart AXCode on the host.
- **Expired session**: Sign out of Axurion Connect and sign back in.
- **Waiting for device approval**: Approve the displayed code from an existing device ([Approve new devices](./remote-access.md#approve-new-devices)).
- **Machine limit reached**: Deregister an unused host, then restart the host.

## The clock is off

Axurion Connect uses short-lived signed proofs. Enable automatic date and time on both the host and client device, then retry.

## The host runs an older AXCode

Repeat the [CLI installation](./install.md#command-line) on the computer that runs the agents, then reconnect.

## Axurion Connect returned an error

| Error                                            | Fix                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `environment_link_limit_exceeded` / tunnel limit | Deregister an unused host, then restart the host.                                                                             |
| `auth_invalid` / `invalid_bearer`                | Run `axcode connect login` (or `axcode connect logout && axcode connect`), then restart the server.                           |
| Expired or invalid link proof                    | Sync system clock, update AXCode, and restart.                                                                                |
| HTTP 403 (unrecognized)                          | If device approval is on, update the client and approve it; otherwise check proxies/firewalls and save any Cloudflare Ray ID. |
| HTTP 408, 429, or 5xx                            | Temporary—wait a few minutes for automatic retry.                                                                             |

After fixing a permanent error, restart the host with `axcode connect`. When you run it over SSH, keep that terminal session open.

## Report a problem

Share the trace ID, the time of the failure and the failed step from **Details** with the beta maintainer. Remove account identifiers, local paths, credentials and pairing links from any diagnostics you share.
