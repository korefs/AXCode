---
title: Security Policy
description: How to report a security issue in AXCode and how we protect the Services.
updated: 2026-12-31
---

<h2 id="introduction">1. What this policy covers</h2>

This policy covers the AXCode apps, the web app at [app.axurion.co](https://app.axurion.co), Axurion Connect and this site. Your computers, repositories, networks and providers are under your control.

<h2 id="reporting">2. How to report an issue</h2>

Write to [contato@axurion.co](mailto:contato@axurion.co) with “Security” in the subject. Do not open a public issue or disclose the problem until we have had reasonable time to fix it.

Include, if you can:

- what happens and its impact;
- the affected version, page or component;
- steps to reproduce it;
- logs or screenshots without passwords, tokens or other people's data;
- how you prefer to be contacted and whether you want public credit.

We will reply as soon as we can, keep you informed and agree on disclosure after the fix. Timing depends on severity and third parties. We do not promise a cash reward.

<h2 id="safe-harbor">3. Good-faith research</h2>

We treat good-faith research that follows this policy as authorized, and will not take legal action over accidental violations in that context. To qualify:

- test only accounts, data and systems that are yours or that you have permission to test;
- stop and tell us if you find other people's data;
- access the minimum needed to demonstrate the issue;
- do not disrupt the service or change or delete data;
- do not use social engineering, physical attacks or denial of service;
- do not test third-party services.

This policy does not authorize breaking the law and does not speak for third parties.

<h2 id="practices">4. How we protect the Services</h2>

- **Less data.** Chats and code stay on your computer. Axurion Connect traffic goes through a tunnel to it, and the connection server does not store the sessions.
- **Encrypted connections.** Axurion's services use HTTPS.
- **Limited credentials.** Remote access uses short-lived credentials bound to the device. You can require approval for each device.
- **Verified downloads.** The command-line installer checks the server archive against the SHA-256 checksum published with the release.
- **Restricted access.** Only people who need it operate the production infrastructure.

No system is completely secure.

<h2 id="responsibilities">5. What depends on you</h2>

- Keep AXCode, your system and your agents up to date.
- Protect your devices and use two-step verification on your accounts.
- Give agents only the permissions they need, and review what they do.
- Remove lost devices and replace exposed credentials.
- Do not send passwords, keys or tokens in reports.

<h2 id="contact">6. Contact</h2>

Security issues, privacy and legal matters: [contato@axurion.co](mailto:contato@axurion.co).
