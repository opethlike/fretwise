#!/usr/bin/env bash
set -euo pipefail

desktop_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
runtime_dir="$desktop_dir/runtime-assets"
iconset_dir="$(mktemp -d)/Fretwise.iconset"
preview_dir="$(mktemp -d)"
trap 'find "$iconset_dir" "$preview_dir" -depth -delete 2>/dev/null || true' EXIT

mkdir -p "$iconset_dir" "$runtime_dir"
qlmanage -t -s 1024 -o "$preview_dir" "$desktop_dir/icon.svg" >/dev/null 2>&1
source_png="$preview_dir/icon.svg.png"

for spec in "16 icon_16x16.png" "32 icon_16x16@2x.png" "32 icon_32x32.png" "64 icon_32x32@2x.png" "128 icon_128x128.png" "256 icon_128x128@2x.png" "256 icon_256x256.png" "512 icon_256x256@2x.png" "512 icon_512x512.png" "1024 icon_512x512@2x.png"; do
  size="${spec%% *}"
  name="${spec#* }"
  sips -z "$size" "$size" "$source_png" --out "$iconset_dir/$name" >/dev/null
done

iconutil -c icns "$iconset_dir" -o "$runtime_dir/Fretwise.icns"
echo "Prepared Fretwise.icns"
