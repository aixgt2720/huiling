#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
mkdir -p ../bake4
node tools/bake/extract.mjs
c++ -std=c++17 -O3 -ffast-math -pthread tools/bake/bake.cpp -o ../bake4/lightbaker
(cd ../bake4 && ./lightbaker "${1:-2}")
for im in light volume; do
  cwebp -q 94 -m 5 -sharp_yuv -quiet "../bake4/$im.ppm" -o "public/textures/$im.webp"
done
