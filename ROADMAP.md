# Delivery roadmap

- Web catalog: seed-first explorer, cabinet filters, exact official product links and up to four-item comparison.
- Docker web app: Compose source plus a CI-built, offline-loadable AMD64 image. Loopback is the default; deliberately opt into LAN exposure on a trusted network.
- Windows catalog: portable x64 Electron package with no separate installer. Product images and merchant links still use the internet.
- Linux appliance: Debian x86-64 BIOS/UEFI live ISO with the Docker image embedded. ISO contents and container are checked in CI. Real appliance boot and a second-device LAN check remain to be proved.
- Windows deployment assistant: packaged source and integrity check, local Docker Desktop deployment, and only its own managed instances. LAN accessibility from a second device, SSH, VirtualBox/VMware automation, USB flashing, and Raspberry Pi builds/flashing are not implemented or certified.
- Full localization, full RegexBuddy parity, and signing are not implemented. See the individual guides before using each package.
