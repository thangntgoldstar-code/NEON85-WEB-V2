#!/usr/bin/env bash
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

ELECTRON_BIN="/work/build-pm/neon85/electron/electron"
LIBS_OUT="/work/build-pm/neon85/libs.aarch64"
GL_FALLBACK_OUT="/work/build-pm/neon85/libs.aarch64-gl-fallback"

if [ ! -f "$ELECTRON_BIN" ]; then
  echo "ERROR: $ELECTRON_BIN not found" >&2
  exit 1
fi

apt-get update -o Acquire::Retries=5
apt-get install -y --no-install-recommends \
  ca-certificates \
  libgtk-3-0 \
  libnss3 \
  libnspr4 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libatspi2.0-0 \
  libcups2 \
  libdbus-1-3 \
  libxkbcommon0 \
  libxcomposite1 \
  libxdamage1 \
  libxfixes3 \
  libxrandr2 \
  libxi6 \
  libxtst6 \
  libxshmfence1 \
  libgbm1 \
  libdrm2 \
  libasound2 \
  libpango-1.0-0 \
  libpangocairo-1.0-0 \
  libcairo2 \
  libgdk-pixbuf-2.0-0 \
  libexpat1 \
  libwayland-client0 \
  libwayland-cursor0 \
  libwayland-egl1 \
  libegl1 \
  libgles2 \
  libgl1 \
  fontconfig \
  fonts-dejavu-core

mkdir -p "$LIBS_OUT" "$GL_FALLBACK_OUT"

# Collect every ELF target inside electron directory so secondary binaries/libs are covered too
TARGETS=()
while IFS= read -r -d '' f; do
  if [ "$(od -An -tx1 -N4 "$f" 2>/dev/null | tr -d ' \n')" = "7f454c46" ]; then
    TARGETS+=("$f")
  fi
done < <(find /work/build-pm/neon85/electron -maxdepth 2 -type f -print0)

echo "Scanning ${#TARGETS[@]} ELF binaries for ARM64 shared library dependencies..."

# Core host-only C/C++ runtime libs (must NEVER overwrite ROCKNIX system libs)
is_core_system_lib() {
  local name="$1"
  case "$name" in
    libc.so*|libm.so*|libpthread.so*|libdl.so*|librt.so*|libresolv.so*|libutil.so*|libanl.so*|ld-linux*|libstdc++.so*|libgcc_s.so*|libnss_dns.so*|libnss_files.so*)
      return 0
      ;;
  esac
  return 1
}

# Host graphics/DRM/GBM/Wayland-EGL libs (kept in fallback dir so ROCKNIX Mali/Panfrost takes priority)
is_gl_fallback_lib() {
  local name="$1"
  case "$name" in
    libEGL*|libGLES*|libGL.so*|libGLX*|libGLdispatch*|libOpenGL*|libglapi*|libgbm*|libdrm*|libwayland-egl*|libwayland-client*|libwayland-server*|libwayland-cursor*)
      return 0
      ;;
  esac
  return 1
}

declare -A SEEN=()

for target in "${TARGETS[@]}"; do
  while IFS= read -r line; do
    # Parse lines like: "libgtk-3.so.0 => /lib/aarch64-linux-gnu/libgtk-3.so.0 (0x0000...)"
    if [[ "$line" =~ ^[[:space:]]*([^[:space:]]+)[[:space:]]*=\>[[:space:]]*([^[:space:]]+) ]]; then
      soname="${BASH_REMATCH[1]}"
      resolved="${BASH_REMATCH[2]}"
      [ "$resolved" = "not" ] && continue
      [ ! -f "$resolved" ] && continue
      # Skip libraries already bundled inside Electron's own folder
      if [[ "$resolved" == /work/build-pm/neon85/electron/* ]]; then
        continue
      fi
      if [ -n "${SEEN[$soname]:-}" ]; then
        continue
      fi
      SEEN["$soname"]=1

      if is_core_system_lib "$soname"; then
        echo "  [skip host core] $soname"
        continue
      fi

      if is_gl_fallback_lib "$soname"; then
        echo "  [gl fallback]    $soname <- $resolved"
        cp -L "$resolved" "$GL_FALLBACK_OUT/$soname"
      else
        echo "  [bundle lib]     $soname <- $resolved"
        cp -L "$resolved" "$LIBS_OUT/$soname"
      fi
    fi
  done < <(LD_LIBRARY_PATH="/work/build-pm/neon85/electron" ldd "$target" 2>/dev/null || true)
done

# Also ensure libnss3 dynamic sub-modules (softokn3, freebl3, nssckbi) are bundled
for extra in /usr/lib/aarch64-linux-gnu/nss/*.so /lib/aarch64-linux-gnu/nss/*.so; do
  if [ -f "$extra" ]; then
    bname="$(basename "$extra")"
    cp -L "$extra" "$LIBS_OUT/$bname"
  fi
done

echo "Verifying zero unresolved dependencies on Electron binary..."
MISSING=$(LD_LIBRARY_PATH="$LIBS_OUT:$GL_FALLBACK_OUT:/work/build-pm/neon85/electron" ldd "$ELECTRON_BIN" | grep "not found" || true)
if [ -n "$MISSING" ]; then
  echo "ERROR: Unresolved shared libraries remain:" >&2
  echo "$MISSING" >&2
  exit 1
fi

echo "SUCCESS: All ARM64 shared libraries verified cleanly!"
echo "Bundled libs count: $(ls -1 "$LIBS_OUT" | wc -l) | GL fallback count: $(ls -1 "$GL_FALLBACK_OUT" | wc -l)"
