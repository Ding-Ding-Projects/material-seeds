# Material Seeds Deployment Assistant

This separate portable Windows x64 app uses an existing Docker Desktop Linux engine to deploy and manage local Material Seeds instances. It does not install Docker Desktop, request administrator privileges, connect to SSH, install a VM, or write USB or Raspberry Pi media. Docker Desktop must already be running in Linux-container mode.

1. Open the executable. Choose an instance name (lower-case letters, numbers and single hyphens) and a local TCP port.
2. Keep “This computer only” selected unless you explicitly want access from your network.
3. Preview the plan. It shows the source commit and archive digest. Deploy only after reviewing the plan.
4. Open the verified URL. Start, stop, restart, inspect logs, and check status for instances created by this app.

A deployment binds to loopback unless LAN exposure is explicitly selected. LAN mode binds all IPv4 interfaces, not just a trusted subnet. This catalog has no authentication. Only use LAN mode on trusted networks and check your firewall. Failed deployments are retained for inspection; the app does not remove unrelated containers or delete user files.

Build from this folder with `npm ci`, `npm test`, `node bundle-source.cjs`, and `npm run package:win` on Windows. The build bundles an exact source ZIP and SHA-256 receipt from the checked-out Git commit. Local development uses the same bundle, then starts with `npm start`. The CI startup smoke test validates the package and renderer but does not operate Docker or mutate an end user's computer. For target coverage see [the deployment design](../design/deployment-assistant.md).
