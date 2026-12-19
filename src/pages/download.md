---
layout: ../layouts/Page.astro
title: Download
menu: 4
---

# Download

_Aleph is free. The Mac app is the one to use today._

[Download for Mac](https://github.com/macedotavares/aleph/releases/latest/download/Aleph.dmg "primary") [All releases](https://github.com/macedotavares/aleph/releases "secondary")

## Mac

For Macs with Apple silicon (M1 or later). The download is about 300 MB.

1. Open the disk image you downloaded.
2. Drag Aleph into your Applications folder.
3. Open Aleph. It is signed and notarized by Apple, so macOS opens it without extra steps.

Intel Macs are not supported.

## Windows and Linux

Installers for both are on the [releases page](https://github.com/macedotavares/aleph/releases). They are unsigned and have not been tested yet, so expect rough edges.

- **Windows:** download `Aleph-Setup.exe`. Windows shows a SmartScreen warning at the first install. Choose More info, then Run anyway.
- **Linux:** download the AppImage or the `.deb` package.

If you try one and something breaks, [tell us](https://github.com/macedotavares/aleph/issues).

## iPhone

There is no download for the iPhone companion yet. For now it is built onto a phone with Xcode, from the [repository](https://github.com/macedotavares/aleph).

## Updates

On the Mac, Aleph checks for new versions in the background, downloads them, and installs them the next time you restart. You can turn automatic updates off and choose when to download. Aleph never installs an older version over a newer one. See [what changed in each release](./changelog).

## Your notes stay yours

Your notes live in a folder, as plain text files. Uninstalling Aleph leaves that folder alone, and you can open the files in any text editor.

## Build it yourself

Aleph is open source, so you can build it from the code. You need an Apple silicon Mac, Node 22.23 or later, and pnpm 9.

```
git clone https://github.com/macedotavares/aleph.git
cd aleph
pnpm install
cd packages/desktop
pnpm package
```

The app lands in `packages/desktop/release/mac-arm64/Aleph.app`. A build you make yourself is unsigned, so macOS asks before it opens: Control-click the app, choose Open, then Open again. If macOS still refuses, open System Settings, go to Privacy & Security, and choose Open Anyway beside Aleph.
