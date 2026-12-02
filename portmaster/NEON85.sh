#!/bin/bash

XDG_DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}

if [ -d "/opt/system/Tools/PortMaster/" ]; then
  controlfolder="/opt/system/Tools/PortMaster"
elif [ -d "/opt/tools/PortMaster/" ]; then
  controlfolder="/opt/tools/PortMaster"
elif [ -d "$XDG_DATA_HOME/PortMaster/" ]; then
  controlfolder="$XDG_DATA_HOME/PortMaster"
elif [ -d "/storage/roms/ports/PortMaster/" ]; then
  controlfolder="/storage/roms/ports/PortMaster"
else
  controlfolder="/roms/ports/PortMaster"
fi

if [ ! -f "$controlfolder/control.txt" ]; then
  echo "PortMaster control.txt not found in $controlfolder" >&2
  exit 1
fi

source "$controlfolder/control.txt"
[ -f "${controlfolder}/mod_${CFW_NAME}.txt" ] && source "${controlfolder}/mod_${CFW_NAME}.txt"

get_controls

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -n "$directory" ] && [ -d "/$directory/ports/neon85" ]; then
  GAMEDIR="/$directory/ports/neon85"
elif [ -d "$SCRIPT_DIR/neon85" ]; then
  GAMEDIR="$SCRIPT_DIR/neon85"
else
  GAMEDIR="/roms/ports/neon85"
fi

CONFDIR="$GAMEDIR/conf"
mkdir -p "$CONFDIR"
mkdir -p "/tmp/neon85-profile"

# Capture full startup & runtime logs for easy diagnostics
exec > >(tee "$GAMEDIR/log.txt") 2>&1

echo "=== NEON85 X55 PortMaster Launch ==="
echo "Date: $(date)"
echo "CFW: ${CFW_NAME:-unknown} | Device: ${DEVICE_NAME:-unknown} | Arch: ${DEVICE_ARCH:-$(uname -m)}"
echo "Kernel: $(uname -a)"
echo "GLIBC: $(ldd --version 2>&1 | head -n 1)"
echo "WAYLAND_DISPLAY=${WAYLAND_DISPLAY:-unset} | DISPLAY=${DISPLAY:-unset} | XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-unset}"
echo "GPU Driver check: panfrost=$([ -d /sys/bus/platform/drivers/panfrost ] && echo yes || echo no) | bifrost_kbase=$([ -d /sys/module/bifrost_kbase ] && echo yes || echo no) | mali0=$([ -e /dev/mali0 ] && echo yes || echo no)"
echo "GAMEDIR=$GAMEDIR"

cd "$GAMEDIR" || exit 1

ELECTRON_DIR="$GAMEDIR/electron"
ELECTRON_BIN="$ELECTRON_DIR/electron"
LIBS_DIR="$GAMEDIR/libs.aarch64"
GL_FALLBACK_DIR="$GAMEDIR/libs.aarch64-gl-fallback"

if [ ! -f "$ELECTRON_BIN" ]; then
  echo "ERROR: Electron binary missing at $ELECTRON_BIN"
  pm_message "Missing Electron binary in $ELECTRON_DIR"
  exit 1
fi

# Ensure executable permissions; if partition is mounted noexec (e.g. some exFAT mounts), stage binary to tmpfs
$ESUDO chmod +x "$ELECTRON_BIN" 2>/dev/null || true
if [ ! -x "$ELECTRON_BIN" ] || mount | grep -E "on $(df -P "$GAMEDIR" | tail -1 | awk '{print $6}') " | grep -q "noexec"; then
  echo "Staging runtime to /tmp/neon85-runtime because SD mount is noexec..."
  rm -rf /tmp/neon85-runtime
  mkdir -p /tmp/neon85-runtime
  cp -r "$ELECTRON_DIR" /tmp/neon85-runtime/electron
  chmod +x /tmp/neon85-runtime/electron/electron
  ELECTRON_DIR="/tmp/neon85-runtime/electron"
  ELECTRON_BIN="$ELECTRON_DIR/electron"
fi

export NEON85_DIST_DIR="$GAMEDIR/app/dist"
export NEON85_CONF_DIR="$CONFDIR"
export NEON85_AUDIO_DIR="$GAMEDIR/audio"
export ELECTRON_DISABLE_SANDBOX=1
export DBUS_SESSION_BUS_ADDRESS=/dev/null
export HOME="/tmp/neon85-profile"
export XDG_CONFIG_HOME="/tmp/neon85-profile"
export XDG_DATA_HOME="/tmp/neon85-profile"
export SDL_GAMECONTROLLERCONFIG="$sdl_controllerconfig"

# Keep Electron's own ANGLE/libs ahead of /usr/lib while preserving ROCKNIX system Mesa/Mali DRI/GLES/GBM
export LD_LIBRARY_PATH="$ELECTRON_DIR:$LIBS_DIR:/usr/lib:/lib:/usr/lib/aarch64-linux-gnu:${LD_LIBRARY_PATH}"

echo "Checking unresolved shared libraries:"
ldd "$ELECTRON_BIN" 2>&1 | grep "not found" || echo "All required shared libraries resolved!"

# If host lacks libgbm/libwayland-egl (some minimal CFWs), append fallback GL libs at the end
if ldd "$ELECTRON_BIN" 2>&1 | grep -q "not found" && [ -d "$GL_FALLBACK_DIR" ]; then
  echo "Host missing some EGL/GBM/Wayland libs, appending fallback GL libs..."
  export LD_LIBRARY_PATH="${LD_LIBRARY_PATH}:$GL_FALLBACK_DIR"
  ldd "$ELECTRON_BIN" 2>&1 | grep "not found" || echo "Resolved after GL fallback!"
fi

# Minimal gptokeyb only for PortMaster hotkey kill (SELECT+START); Chromium Gamepad API reads X55 buttons directly
if [ -n "$GPTOKEYB" ] && [ -f "$GAMEDIR/neon85.gptk" ]; then
  $GPTOKEYB "electron" -c "$GAMEDIR/neon85.gptk" &
  GPTOKEYB_PID=$!
fi

COMMON_FLAGS="--no-sandbox --disable-setuid-sandbox --disable-dev-shm-usage --user-data-dir=/tmp/neon85-profile --autoplay-policy=no-user-gesture-required --js-flags=--max-old-space-size=384"

LAST_RC=0
run_electron() {
  local start_ts end_ts rc
  start_ts=$(date +%s)
  echo "Launching Electron with args: $*"
  "$ELECTRON_BIN" "$GAMEDIR/app/electron/main.cjs" $COMMON_FLAGS "$@"
  rc=$?
  end_ts=$(date +%s)
  LAST_DURATION=$((end_ts - start_ts))
  LAST_RC=$rc
  echo "Electron exited with code=$rc after ${LAST_DURATION}s"
  return $rc
}

LAUNCH_OK=0

if [ -n "$WAYLAND_DISPLAY" ]; then
  echo "Mode 1A: Native Wayland (Sway) with ANGLE GLES GPU acceleration..."
  if NEON85_EXIT_ON_GPU_FAIL=1 run_electron --ozone-platform=wayland --enable-features=UseOzonePlatform --use-gl=angle --use-angle=gles --disable-features=Vulkan --enable-gpu-rasterization --ignore-gpu-blocklist --disable-gpu-sandbox; then
    LAUNCH_OK=1
  elif [ "$LAST_RC" -eq 42 ] || [ "$LAST_DURATION" -lt 12 ]; then
    if [ -n "$DISPLAY" ]; then
      echo "Wayland GPU probe failed (rc=$LAST_RC, ${LAST_DURATION}s). Trying Mode 1B: XWayland (\$DISPLAY=$DISPLAY) with ANGLE GLES GPU..."
      if NEON85_EXIT_ON_GPU_FAIL=1 run_electron --ozone-platform=x11 --use-gl=angle --use-angle=gles --disable-features=Vulkan --enable-gpu-rasterization --ignore-gpu-blocklist --disable-gpu-sandbox; then
        LAUNCH_OK=1
      fi
    fi

    if [ "$LAUNCH_OK" -eq 0 ] && { [ "$LAST_RC" -eq 42 ] || [ "$LAST_DURATION" -lt 12 ]; }; then
      echo "Hardware GPU backends failed (rc=$LAST_RC, ${LAST_DURATION}s). Retrying with Software GL on Wayland..."
      if NEON85_SW_GL=1 run_electron --ozone-platform=wayland --enable-features=UseOzonePlatform --disable-gpu --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader; then
        LAUNCH_OK=1
      elif [ -n "$DISPLAY" ] && [ "$LAST_DURATION" -lt 12 ]; then
        echo "Retrying via XWayland Software GL (\$DISPLAY=$DISPLAY)..."
        NEON85_SW_GL=1 run_electron --ozone-platform=x11 --disable-gpu --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader && LAUNCH_OK=1
      fi
    else
      LAUNCH_OK=1
    fi
  else
    LAUNCH_OK=1
  fi
fi

if [ "$LAUNCH_OK" -eq 0 ] && [ -z "$WAYLAND_DISPLAY" ]; then
  echo "Mode 2: No native WAYLAND_DISPLAY detected, using PortMaster Westonpack..."
  weston_dir="/tmp/weston"
  weston_runtime="weston_pkg_0.2"

  if [ ! -f "$controlfolder/libs/${weston_runtime}.squashfs" ]; then
    if [ -f "$controlfolder/harbourmaster" ]; then
      $ESUDO "$controlfolder/harbourmaster" --quiet --no-check runtime_check "${weston_runtime}.squashfs"
    else
      echo "ERROR: ${weston_runtime}.squashfs missing and harbourmaster unavailable."
    fi
  fi

  if [ -f "$controlfolder/libs/${weston_runtime}.squashfs" ]; then
    $ESUDO mkdir -p "$weston_dir"
    if [ "$PM_CAN_MOUNT" != "N" ]; then
      $ESUDO umount "$weston_dir" 2>/dev/null || true
    fi
    $ESUDO mount "$controlfolder/libs/${weston_runtime}.squashfs" "$weston_dir"

    $ESUDO env \
      LD_LIBRARY_PATH="$LD_LIBRARY_PATH" \
      NEON85_DIST_DIR="$NEON85_DIST_DIR" \
      NEON85_CONF_DIR="$NEON85_CONF_DIR" \
      NEON85_AUDIO_DIR="$NEON85_AUDIO_DIR" \
      ELECTRON_DISABLE_SANDBOX=1 \
      DBUS_SESSION_BUS_ADDRESS=/dev/null \
      HOME="/tmp/neon85-profile" \
      XDG_CONFIG_HOME="/tmp/neon85-profile" \
      XDG_DATA_HOME="/tmp/neon85-profile" \
      SDL_GAMECONTROLLERCONFIG="$sdl_controllerconfig" \
      "$weston_dir/westonwrap.sh" headless noop kiosk crusty_x11egl \
      "$ELECTRON_BIN" "$GAMEDIR/app/electron/main.cjs" $COMMON_FLAGS --ozone-platform=x11 --disable-gpu --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader

    $ESUDO "$weston_dir/westonwrap.sh" cleanup 2>/dev/null || true
    if [ "$PM_CAN_MOUNT" != "N" ]; then
      $ESUDO umount "$weston_dir" 2>/dev/null || true
    fi
  fi
fi

# Cleanup background helpers
if [ -n "$GPTOKEYB_PID" ]; then
  kill -9 "$GPTOKEYB_PID" 2>/dev/null || true
fi
$ESUDO killall -9 gptokeyb 2>/dev/null || true
rm -rf /tmp/neon85-profile /tmp/neon85-runtime 2>/dev/null || true

pm_finish
