# Material Seeds Linux appliance

This edition is an x86-64 Debian live appliance. It boots from an ISO into Docker and serves the same read-only catalog as the web and desktop editions. The Docker image and seed catalog are inside the OS image. Internet access is not required to load the catalog, filter it, or use the guide; merchant images and merchant product links still require internet.

## Boot and access

1. Download the ISO and checksum files from a successful **Build Linux appliance** run in GitHub Actions and verify the checksum. On Windows use `Get-FileHash -Algorithm SHA256 .\material-seeds-appliance-amd64.iso`; on Linux use `sha256sum -c material-seeds-appliance-amd64.sha256`.
2. Attach the ISO as a bootable virtual optical disk to an x86-64 guest, or deliberately write it to **removable** boot media with a trusted imaging utility. Writing an ISO erases the selected USB drive. Do not select the host's system disk. The image contains no OS installer and makes no persistent host changes. Use 2 GB RAM and wired Ethernet or a virtual Ethernet adapter. BIOS and UEFI boot entries are intended; Secure Boot, Wi-Fi, ARM and physical hardware compatibility are not verified.
3. Connect the appliance only to a trusted private LAN. Find the guest's DHCP address in the router or hypervisor interface. Browse to `http://<appliance-IP>:8080`. Use a private/host-only virtual network where possible, or a bridged adapter if the appliance should be visible on the LAN. NAT-only adapters require a deliberate host-side port mapping.
4. Use your hypervisor or physical power control to shut it down. The image runs in live mode with a temporary writable layer; it does not ship a remote shell, default accounts, or passwords. Favorites and preferences stay in the browser.

Do not forward port 8080 to the internet. The catalog is read-only and has no login or TLS; access is intended for a trusted LAN. Network boot may be slow while Docker loads the saved image. A DHCP lease can appear before the catalog is available.

## Updating

Download and verify a newer appliance image and replace or reattach the boot media. The operating system, Docker runtime and catalog snapshot update together. The appliance does not pull executables at boot. Merchant prices and stock remain a snapshot; check the merchant link for current values.

## What CI verifies

The workflow builds and serves the app container with the same restrictions used by the appliance service, checks the returned catalog matches the source bytes, builds the ISO from Debian packages, and inspects the hybrid boot entries and SquashFS payload. It checks the installed service, DHCP configuration and exact container archive bytes, then uploads the ISO and its checksum. This does not claim the appliance was booted or tested on real hardware. Debian security and app dependencies may differ between rebuilds; the checksum identifies the exact artifact from one build.
