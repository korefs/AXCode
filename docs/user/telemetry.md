# Product usage data and diagnostics

AXCode keeps local diagnostics and can export them to a receiver you configure. The standalone beta CLI disables product analytics.

## Product usage events

The server has no default analytics destination or key. Source deployments need both `AXCODE_TELEMETRY_HOST` and `AXCODE_TELEMETRY_KEY` to send usage events. The standalone AXCode CLI ignores both settings. On configured servers, events can include a hashed install ID, hashed owner IDs, platform, provider, model, request outcome, duration and token counts.

## Disable telemetry

- **Server / CLI**: Set `AXCODE_TELEMETRY_ENABLED=false` or `DO_NOT_TRACK=1` before starting (`DO_NOT_TRACK=1` takes precedence). CI environments (`CI`, `GITHUB_ACTIONS`, `GITLAB_CI`, `JENKINS_URL`) disable telemetry by default unless `AXCODE_TELEMETRY_ENABLED=true`.
- **Desktop app**: Export `AXCODE_TELEMETRY_ENABLED=false` or `DO_NOT_TRACK=1` in your shell profile (macOS/Linux) or user environment variables (Windows) and restart.
- **Managed policy**: Administrators can set `"telemetry": false` in [managed policy](./managed-policy.md#other-capabilities) for servers and desktop apps.
- **Mobile app**: Toggle **Send crash reports** and **Send connection traces** separately in **Settings → About AXCode → Diagnostics**.

## Relay connection diagnostics

Axurion Connect trace export requires a configured destination, dataset and token. It is off in the beta. Configured deployments can disable it with the server settings above, `AXCODE_OTEL_SDK_DISABLED` or `OTEL_SDK_DISABLED`.

## Agent feedback

Agent feedback uses the product analytics destination. The standalone AXCode host has no feedback destination. Use the beta support channel to report problems. Review diagnostics and remove sensitive information before sharing them.

## Agent activity for mobile notifications

**Settings → Sharing & access → Publish agent activity** sends project/thread titles, model names, and turn status to the Axurion Connect relay for [mobile notifications and live activities](./mobile-notifications.md). This is independent of telemetry—turn it off directly on the host if you don't want it.

## Export diagnostics to your own OpenTelemetry receiver

Open **Settings → Maintenance → Diagnostics** (per environment) and enter OTLP HTTP endpoints (e.g. `http://localhost:4318/v1/traces`), save, and restart the server. Use **Test** to verify connectivity.

`AXCODE_OTLP_*_URL` and standard `OTEL_EXPORTER_OTLP_*` env vars override saved settings (use `AXCODE_OTLP_HEADERS` / `AXCODE_OTLP_PROTOCOL=http/protobuf` or the standard `OTEL_EXPORTER_OTLP_*` equivalents for auth and protobuf). Saved endpoints are sent without headers (neither `AXCODE_OTLP_HEADERS` nor `OTEL_EXPORTER_OTLP_*HEADERS`). For a collector that needs auth headers, set its endpoint with `AXCODE_OTLP_*_URL` plus `AXCODE_OTLP_HEADERS`, or with `OTEL_EXPORTER_OTLP_ENDPOINT` / `OTEL_EXPORTER_OTLP_<SIGNAL>_ENDPOINT` plus the matching `OTEL_EXPORTER_OTLP_[<SIGNAL>_]HEADERS`.
