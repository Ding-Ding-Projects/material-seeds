FROM debian:bookworm
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
    apt-utils ca-certificates debootstrap dosfstools grub-efi-amd64-bin \
    isolinux live-build mtools squashfs-tools syslinux-common xorriso \
 && rm -rf /var/lib/apt/lists/*
