#!/bin/sh
# Run inside a disposable Debian build container, never on the appliance or host.
set -eu
[ "$#" = 1 ] || { echo 'Usage: configure.sh BUILD_DIRECTORY' >&2; exit 2; }
mkdir -p "$1"
cd "$1"
lb config noauto \
  --mode debian --distribution bookworm --architecture amd64 \
  --binary-image iso-hybrid --bootloaders 'syslinux grub-efi' \
  --debian-installer none --initsystem systemd --uefi-secure-boot disable \
  --apt-recommends false --apt-source-archives false \
  --linux-flavours amd64 --checksums sha256 --memtest none \
  --iso-volume 'Material Seeds Appliance' \
  --bootappend-live 'boot=live components quiet noautologin live-config.nocomponents=user-setup,sudo,openssh-server'
cp -a /source/appliance/live/. config/
install -Dm0644 /asset/material-seeds-image.tar \
  config/includes.chroot/usr/share/material-seeds/material-seeds-image.tar
lb build
