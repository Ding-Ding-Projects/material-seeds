#!/bin/sh
set -eu
[ "$#" = 2 ] || { echo 'Usage: verify.sh APPLIANCE_ISO ORIGINAL_CONTAINER_TAR' >&2; exit 2; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT HUP INT TERM
xorriso -indev "$1" -report_el_torito plain > "$tmp/boot.txt"
grep -Eq 'El Torito boot img.*BIOS' "$tmp/boot.txt"
grep -Eq 'El Torito boot img.*UEFI' "$tmp/boot.txt"
xorriso -osirrox on -indev "$1" -extract /live/filesystem.squashfs "$tmp/root.squashfs"
get_file() { unsquashfs -cat "$tmp/root.squashfs" "$1"; }
get_file etc/systemd/system/material-seeds.service > "$tmp/service"
grep -q 'material-seeds:appliance' "$tmp/service"
get_file etc/systemd/network/20-appliance-ethernet.network | grep -q 'DHCP=yes'
get_file usr/share/material-seeds/material-seeds-image.tar > "$tmp/image.tar"
cmp "$2" "$tmp/image.tar"
tar -xOf "$tmp/image.tar" manifest.json | grep -q 'material-seeds:appliance'
unsquashfs -ll "$tmp/root.squashfs" etc/systemd/system/multi-user.target.wants > "$tmp/units.txt"
grep -q 'multi-user.target.wants/material-seeds.service' "$tmp/units.txt"
grep -q 'multi-user.target.wants/systemd-networkd.service' "$tmp/units.txt"
printf '%s\n' 'Verified BIOS and UEFI entries, appliance service, DHCP, and exact embedded Docker image bytes.'
