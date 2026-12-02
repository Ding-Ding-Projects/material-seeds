# Material Seeds delivery status

The catalog uses the same data and guide across the public web, Docker, Windows desktop, and appliance builds. Installation or LAN hosting on someone else's computer is not implied by a downloadable package.

| Surface | Implementation and evidence |
|---|---|
| Public catalog | GitHub Pages, official merchant links, seed-first collections, layout selector and side-by-side comparisons. |
| Docker web app | Dedicated build and HTTP smoke test; downloadable image; localhost by default. Personal LAN reachability must be checked on the selected host. |
| Windows desktop | Dedicated Windows package workflow runs the portable executable against the bundled catalog. |
| Linux appliance | Dedicated build and inspection of the amd64 BIOS/UEFI image and embedded container. A physical boot and LAN check are still required. |
| Windows deployment assistant | Bundled source and local Docker instance management. Local installation remains user-controlled. |
| Other deployment targets | Remote SSH, direct VirtualBox and VMware provisioning, removable-media flashing, and Raspberry Pi arm64 images are not available in this edition. None is presented as complete. |
| Guide | Interactive website guidance and a phone-sized PDF generated from the same guide source; browser and standalone formats keep factual labels and limitations. |

The full desktop feature suite and full localization are separate work. See [feature coverage](FEATURES.md).
