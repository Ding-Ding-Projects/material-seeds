# Deployment assistant design

| Target | Support |
| --- | --- |
| Local Windows x64 with Docker Desktop in Linux-container mode | Preview, deploy, start, stop, restart, open, status and logs |
| Local app exposed to a trusted LAN | Opt-in at preview; explicit warning and verified local health before displaying candidate LAN URLs |
| Remote SSH; VirtualBox or VMware | Not implemented |
| x64 USB and Raspberry Pi media | Not implemented. No disk enumeration, flashing or privileged commands. |

The application packages a source archive from its own build commit, verifies it before use, extracts to an isolated app-owned directory, generates a constrained Compose configuration, and uses a fixed Docker Desktop Linux-engine endpoint. Inputs do not enter shell command strings. Plan approval tokens are single-use and expire after five minutes. A checked HTTP response must match the exact catalog SHA-256 before the app presents an open link; a different server on the same TCP port cannot pass the identity check by returning an arbitrary JSON list. Candidate LAN URLs are not claimed reachable from a second machine.

Smoke mode does not create a deployment, run Docker, set network bindings, or modify host configuration. Instance management is scoped to app-owned project identifiers and directories. No exclusion or target gap is treated as a successful deployment.
