// Every command-line option gamescope accepts, transcribed from src/main.cpp,
// src/steamcompmgr.cpp and src/Backends/OpenVRBackend.cpp (checked at 3.17.4).
// `since` is only given for options newer than 3.14.
//
// type: flag | int | float | enum | text
// `nested` / `embedded` / `vr` mark options only that kind of backend reads.

export const CHECKED_VERSION = '3.17.4';

// Sections, options and additions are all shown most useful first.
// 'popular' and 'launch' are built separately in app.js.
export const SECTIONS = [
  { id: 'resolution', title: 'Resolution', open: true },
  { id: 'window', title: 'Window and input', open: true },
  { id: 'frames', title: 'Frame rate', open: true },
  { id: 'scaling', title: 'Scaling', open: true },
  { id: 'popular', title: 'Popular additions', open: true },
  { id: 'hdr', title: 'HDR and color', open: true },
  { id: 'launch', title: 'Game and environment', open: true },
  { id: 'system', title: 'Integration and performance', open: false },
  { id: 'cursor', title: 'Cursor', open: false },
  { id: 'effects', title: 'ReShade effects', open: false },
  { id: 'embedded', title: 'Embedded session (no desktop)', open: false },
  { id: 'vr', title: 'VR overlay', open: false },
  { id: 'debug', title: 'Debugging', open: false },
];

export const OPTIONS = [
  // Resolution. Rendered as width/height pairs, see PAIRS.
  { id: 'nested-width', short: 'w', section: 'resolution', type: 'int', min: 1, label: 'Game width' },
  { id: 'nested-height', short: 'h', section: 'resolution', type: 'int', min: 1, label: 'Game height' },
  { id: 'output-width', short: 'W', section: 'resolution', type: 'int', min: 1, label: 'Output width' },
  { id: 'output-height', short: 'H', section: 'resolution', type: 'int', min: 1, label: 'Output height' },

  // Scaling
  { id: 'scaler', short: 'S', section: 'scaling', type: 'enum', label: 'Scaling mode', def: 'auto',
    help: 'How the picture is sized to fit the output.',
    values: [['auto', 'Fit, up to the maximum scale'], ['integer', 'Whole multiples'], ['fit', 'Fit, keep aspect ratio'], ['fill', 'Fill the game area, crop the excess'], ['stretch', 'Stretch, ignore aspect ratio']] },
  { id: 'filter', short: 'F', section: 'scaling', type: 'enum', label: 'Upscaling filter', def: 'linear',
    help: 'How new pixels are made when the picture is enlarged.',
    values: [['linear', 'Smooth'], ['nearest', 'Hard pixel edges'], ['fsr', 'AMD FidelityFX Super Resolution 1.0'], ['nis', 'NVIDIA Image Scaling'], ['pixel', 'Pixel art, softened edges'], ['sgsr', 'Snapdragon GSR, needs 3.16.29']] },
  { id: 'sharpness', aliases: ['fsr-sharpness'], section: 'scaling', type: 'int', min: 0, max: 20, placeholder: '2', label: 'Sharpness',
    help: '0 is sharpest, 20 is softest. Applies to FSR, NIS and SGSR.' },
  { id: 'max-scale', short: 'm', section: 'scaling', type: 'float', min: 0, exclusiveMin: true, label: 'Maximum window scale',
    help: 'Limits how far a window smaller than the game resolution is enlarged.' },

  // Window and input
  { id: 'fullscreen', short: 'f', section: 'window', type: 'flag', nested: true, label: 'Fullscreen' },
  { id: 'borderless', short: 'b', section: 'window', type: 'flag', nested: true, label: 'Borderless window' },
  { id: 'force-grab-cursor', section: 'window', type: 'flag', nested: true, label: 'Always capture the mouse',
    help: 'Keeps relative mouse mode on. Try it when the camera stops turning or the pointer escapes.' },
  { id: 'grab', short: 'g', section: 'window', type: 'flag', nested: true, label: 'Grab the keyboard',
    help: 'Sends desktop shortcuts such as Alt+Tab to the game.' },
  { id: 'mouse-sensitivity', short: 's', section: 'window', type: 'float', min: 0, exclusiveMin: true, placeholder: '1.0', label: 'Mouse sensitivity',
    help: 'Multiplies mouse movement.' },
  { id: 'display-index', section: 'window', type: 'int', min: 0, placeholder: '0', nested: true, label: 'Monitor number',
    help: 'Which display to open on, counting from 0. SDL backend only.' },
  { id: 'force-windows-fullscreen', section: 'window', type: 'flag', label: 'Force game windows to fill the game resolution',
    help: 'For games that open a small window and will not resize.' },

  // Frame rate
  { id: 'nested-refresh', short: 'r', section: 'frames', type: 'int', min: 0, label: 'Game refresh rate', unit: 'Hz',
    help: 'The refresh rate the game sees, which caps a vsynced game.' },
  { id: 'adaptive-sync', section: 'frames', type: 'flag', label: 'Adaptive sync (VRR)',
    help: 'Uses variable refresh rate if the display supports it.' },
  { id: 'framerate-limit', section: 'frames', type: 'int', min: 0, label: 'Frame rate limit', unit: 'FPS',
    help: 'Divides the refresh rate and rounds down: at 60 Hz, a limit of 25 gives 30 FPS.' },
  { id: 'nested-unfocused-refresh', short: 'o', section: 'frames', type: 'int', min: 0, nested: true, label: 'Refresh rate when unfocused', unit: 'Hz' },
  { id: 'immediate-flips', section: 'frames', type: 'flag', label: 'Allow tearing',
    help: 'Lowers latency where the backend supports it.' },

  // HDR and color
  { id: 'hdr-enabled', section: 'hdr', type: 'flag', label: 'HDR output',
    help: 'Older Proton versions also need “HDR in Proton games” under Popular additions.' },
  { id: 'hdr-sdr-content-nits', section: 'hdr', type: 'float', min: 0, placeholder: '400', unit: 'nits', label: 'SDR brightness on an HDR display' },
  { id: 'hdr-itm-enabled', section: 'hdr', type: 'flag', label: 'Convert SDR to HDR',
    help: 'Inverse tone mapping for games without HDR.' },
  { id: 'hdr-itm-sdr-nits', section: 'hdr', type: 'float', min: 0, max: 1000, placeholder: '100', unit: 'nits', label: 'Conversion: input brightness' },
  { id: 'hdr-itm-target-nits', section: 'hdr', type: 'float', min: 0, max: 10000, placeholder: '1000', unit: 'nits', label: 'Conversion: target brightness' },
  { id: 'sdr-gamut-wideness', section: 'hdr', type: 'float', min: 0, max: 1, label: 'SDR color wideness',
    help: 'From 0 (accurate) to 1 (most vivid).' },
  { id: 'disable-color-management', section: 'hdr', type: 'flag', label: 'Turn off color management' },

  // Integration and performance
  { id: 'mangoapp', section: 'system', type: 'flag', label: 'MangoHud overlay',
    help: 'Use this instead of wrapping the game or gamescope in mangohud. Needs MangoHud installed.' },
  { id: 'expose-wayland', section: 'system', type: 'flag', label: 'Allow native Wayland games',
    help: 'Otherwise games run through Xwayland.' },
  { id: 'backend', section: 'system', type: 'enum', label: 'Backend', def: 'auto', since: '3.14.18',
    help: 'Automatic picks Wayland on a Wayland desktop, SDL on X11, and DRM with no desktop.',
    values: [['auto', 'Automatic'], ['wayland', 'Wayland window'], ['sdl', 'SDL window'], ['drm', 'Directly on the display'], ['openvr', 'SteamVR overlay'], ['headless', 'No output']] },
  { id: 'keep-alive', section: 'system', type: 'flag', since: '3.16.18', label: 'Stay open after the game exits',
    help: 'Helps with launchers that start the game and then quit.' },
  { id: 'prefer-vk-device', section: 'system', type: 'text', pattern: /^[0-9a-f]{1,4}:[0-9a-f]{1,4}$/i, patternHint: 'two hex IDs, such as 1002:7300', placeholder: '1002:7300', label: 'GPU for gamescope',
    help: 'Vendor and device ID, as listed by lspci -nn. Does not choose the GPU the game uses.' },
  { id: 'rt', section: 'system', type: 'flag', label: 'Realtime scheduling',
    help: 'Only works if gamescope has the CAP_SYS_NICE capability.' },
  { id: 'steam', short: 'e', section: 'system', type: 'flag', label: 'Steam integration',
    help: 'For running the Steam client itself inside gamescope.' },
  { id: 'xwayland-count', section: 'system', type: 'int', min: 1, placeholder: '1', label: 'Number of Xwayland servers' },
  { id: 'virtual-connector-strategy', section: 'system', type: 'enum', def: 'SingleApplication', since: '3.16.3', label: 'Virtual connector strategy',
    help: 'How windows are divided between outputs.',
    values: [['SingleApplication', 'One output'], ['SteamControlled', 'Steam decides'], ['PerAppId', 'One output per app'], ['PerWindow', 'One output per window']] },
  { id: 'allow-deferred-backend', section: 'system', type: 'flag', since: '3.16.18', label: 'Allow the backend to start late' },
  { id: 'ready-fd', short: 'R', section: 'system', type: 'text', label: 'Ready file', placeholder: '/path/to/pipe',
    help: 'An existing file or pipe that gamescope writes to once it is ready.' },
  { id: 'stats-path', short: 'T', section: 'system', type: 'text', label: 'Statistics file', placeholder: '/path/to/pipe' },

  // Cursor
  { id: 'hide-cursor-delay', short: 'C', section: 'cursor', type: 'int', min: 0, placeholder: '10000', unit: 'ms', label: 'Hide the cursor after' },
  { id: 'cursor', section: 'cursor', type: 'text', label: 'Cursor image', placeholder: '~/cursor.png' },
  { id: 'cursor-hotspot', section: 'cursor', type: 'text', pattern: /^\d+,\d+$/, patternHint: 'x,y in pixels, such as 4,4', placeholder: '0,0', label: 'Cursor hotspot',
    help: 'The pixel in the image that does the clicking, as x,y.' },
  { id: 'cursor-scale-height', section: 'cursor', type: 'int', min: 1, label: 'Scale cursor relative to height', unit: 'px',
    help: 'The output height at which the cursor is its normal size.' },

  // ReShade
  { id: 'reshade-effect', section: 'effects', type: 'text', label: 'Effect file', placeholder: 'CRT.fx',
    help: 'A file in ~/.local/share/gamescope/reshade/Shaders or /usr/share/gamescope/reshade/Shaders. Adds latency.' },
  { id: 'reshade-technique-idx', section: 'effects', type: 'int', min: 0, placeholder: '0', label: 'Technique number' },

  // Embedded
  { id: 'prefer-output', short: 'O', section: 'embedded', type: 'text', embedded: true, label: 'Preferred connectors', placeholder: 'DP-1,HDMI-A-1',
    help: 'In order of preference, separated by commas.' },
  { id: 'default-touch-mode', section: 'embedded', type: 'enum', label: 'Touch input acts as',
    values: [['0', 'Hover'], ['1', 'Left click'], ['2', 'Right click'], ['3', 'Middle click'], ['4', 'Touch, passed through']] },
  { id: 'generate-drm-mode', section: 'embedded', type: 'enum', def: 'cvt', embedded: true, label: 'Display mode generation',
    values: [['cvt', 'CVT timings'], ['fixed', 'Fixed timings']] },
  { id: 'force-orientation', section: 'embedded', type: 'enum', embedded: true, label: 'Rotate the internal display',
    values: [['normal', 'Not rotated'], ['left', 'Left'], ['right', 'Right'], ['upsidedown', 'Upside down']] },
  { id: 'force-composition-rotation', section: 'embedded', type: 'flag', since: '3.16.26', embedded: true, label: 'Rotate in the compositor' },
  { id: 'fade-out-duration', section: 'embedded', type: 'int', min: 0, placeholder: '0', unit: 'ms', label: 'Fade between windows' },
  { id: 'xwayland-force-touch-pointer-emulation', section: 'embedded', type: 'flag', since: '3.16.25', label: 'Emulate a mouse from touch in Xwayland' },
  { id: 'mura-map', section: 'embedded', type: 'text', label: 'Mura correction map', placeholder: '/path/to/map.png', help: 'Steam Deck OLED panel correction.' },

  // VR
  { id: 'vr-overlay-physical-width', section: 'vr', type: 'float', min: 0, exclusiveMin: true, vr: true, unit: 'm', placeholder: '2.0', label: 'Overlay width' },
  { id: 'vr-overlay-physical-curvature', section: 'vr', type: 'float', vr: true, label: 'Overlay curvature' },
  { id: 'vr-overlay-show-immediately', section: 'vr', type: 'flag', vr: true, label: 'Focus the overlay on launch' },
  { id: 'vr-overlay-enable-control-bar', section: 'vr', type: 'flag', vr: true, label: 'Control bar' },
  { id: 'vr-overlay-enable-control-bar-keyboard', section: 'vr', type: 'flag', vr: true, label: 'Keyboard button on the control bar' },
  { id: 'vr-overlay-enable-control-bar-close', section: 'vr', type: 'flag', vr: true, label: 'Close button on the control bar' },
  { id: 'vr-scroll-speed', section: 'vr', type: 'float', vr: true, placeholder: '8.0', label: 'Trackpad scroll speed' },
  { id: 'vr-overlay-enable-click-stabilization', section: 'vr', type: 'flag', vr: true, since: '3.16.3', label: 'Click stabilization' },
  { id: 'vr-overlay-physical-pre-curve-pitch', section: 'vr', type: 'float', vr: true, label: 'Pitch before curving' },
  { id: 'vr-overlay-modal', section: 'vr', type: 'flag', vr: true, label: 'Show as a modal' },
  { id: 'vr-overlay-icon', section: 'vr', type: 'text', vr: true, label: 'Overlay icon file' },
  { id: 'vr-overlay-explicit-name', section: 'vr', type: 'text', vr: true, label: 'Fixed overlay name' },
  { id: 'vr-overlay-default-name', section: 'vr', type: 'text', vr: true, label: 'Fallback overlay name', help: 'Used when the window has no title.' },
  { id: 'vr-overlay-key', section: 'vr', type: 'text', vr: true, label: 'Overlay key' },
  { id: 'vr-app-overlay-key', section: 'vr', type: 'text', vr: true, since: '3.16.3', label: 'Overlay key for child apps' },
  { id: 'vr-session-manager', section: 'vr', type: 'flag', vr: true, since: '3.16.3', label: 'Act as the VR session manager' },

  // Debug
  { id: 'debug-hud', short: 'v', section: 'debug', type: 'flag', label: 'Debug HUD' },
  { id: 'force-composition', short: 'c', section: 'debug', type: 'flag', label: 'Always composite', help: 'Disables direct scan-out.' },
  { id: 'composite-debug', section: 'debug', type: 'flag', label: 'Mark composited frames' },
  { id: 'disable-layers', section: 'debug', type: 'flag', embedded: true, label: 'Disable hardware planes' },
  { id: 'debug-layers', section: 'debug', type: 'flag', embedded: true, label: 'Log hardware planes' },
  { id: 'debug-focus', section: 'debug', type: 'flag', label: 'Log window focus' },
  { id: 'debug-events', section: 'debug', type: 'flag', label: 'Log X11 events' },
  { id: 'synchronous-x11', section: 'debug', type: 'flag', label: 'Synchronous X11' },
  { id: 'disable-xres', short: 'x', section: 'debug', type: 'flag', label: 'Do not use XRes to look up processes' },
  { id: 'hdr-debug-force-support', section: 'debug', type: 'flag', label: 'Report HDR support regardless of display' },
  { id: 'hdr-debug-force-output', section: 'debug', type: 'flag', label: 'Force HDR10 output', help: 'Looks wrong on displays without HDR.' },
  { id: 'hdr-debug-heatmap', section: 'debug', type: 'flag', label: 'HDR brightness heatmap' },
];

export const PAIRS = [
  { width: 'nested-width', height: 'nested-height', label: 'Game renders at', help: 'The screen size the game sees. Same as the output if left empty.' },
  { width: 'output-width', height: 'output-height', label: 'Output size', help: 'The size of the gamescope window, usually your monitor. 1280 × 720 if left empty.' },
];

export const COMMON_SIZES = [
  [640, 480], [800, 600], [1024, 768], [1280, 720], [1280, 800], [1600, 900], [1920, 1080], [1920, 1200],
  [2560, 1080], [2560, 1440], [2560, 1600], [3440, 1440], [3840, 1600], [3840, 2160], [5120, 1440],
];

// Options removed in 3.12 and later that old guides still recommend.
export const LEGACY = {
  U: ['filter', 'fsr'], 'fsr-upscaling': ['filter', 'fsr'],
  Y: ['filter', 'nis'], 'nis-upscaling': ['filter', 'nis'],
  n: ['filter', 'nearest'], 'nearest-neighbor-filter': ['filter', 'nearest'],
  i: ['scaler', 'integer'], 'integer-scale': ['scaler', 'integer'],
  headless: ['backend', 'headless'], openvr: ['backend', 'openvr'],
};

export const SHORTCUTS = [
  ['F', 'Toggle fullscreen'], ['N', 'Nearest filter'], ['B', 'Linear filter'], ['U', 'FSR'], ['Y', 'NIS'], ['T', 'SGSR'],
  ['I', 'Raise the sharpness value (softer)'], ['O', 'Lower the sharpness value (sharper)'], ['S', 'Take a screenshot'], ['G', 'Toggle keyboard grab'],
];

export const byId = new Map(OPTIONS.map((o) => [o.id, o]));

// Things people commonly run alongside gamescope. `slot` decides where each one goes:
//   option    a gamescope option, switched on or given the value in `setting`
//   env       a variable before gamescope, which passes it on to the game
//   game-env  a variable set inside gamescope with `env`, so gamescope itself is unaffected
//   wrapper   a program that starts the game, inside gamescope
//   arg       an argument for the game
// Entries sharing a `group` replace each other.
export const ADDITION_GROUPS = [
  { title: 'Overlays, capture and performance', items: [
    { slot: 'option', id: 'mangoapp', value: '--mangoapp', label: 'MangoHud', help: 'Performance overlay. MangoHud only supports gamescope through this option, not the mangohud command.' },
    { slot: 'wrapper', value: 'gamemoderun', group: 'perf', label: 'GameMode', help: 'Applies performance tweaks while the game runs. Needs Feral GameMode.' },
    { slot: 'game-env', value: 'OBS_VKCAPTURE=1', group: 'obs', label: 'OBS capture, Vulkan', help: 'Recommended for Vulkan and most Proton games. Needs obs-vkcapture and its Game Capture source in OBS.' },
    { slot: 'wrapper', value: 'obs-gamecapture', group: 'obs', label: 'OBS capture, Vulkan and OpenGL', help: 'Use this for OpenGL games. Needs obs-vkcapture.' },
    { slot: 'game-env', value: 'ENABLE_VKBASALT=1', label: 'vkBasalt', help: 'Post-processing such as sharpening. Set inside gamescope, which removes it otherwise.' },
    { slot: 'env', value: 'DXVK_HUD=fps', label: 'DXVK frame counter', help: 'A simple FPS counter for Direct3D 8 to 11 games.' },
    { slot: 'wrapper', value: 'game-performance', group: 'perf', label: 'CachyOS game-performance', help: 'Switches to the performance power profile while the game runs. Comes with CachyOS and works with any Proton.' },
  ] },
  { title: 'Proton and Steam', items: [
    { slot: 'env', value: 'LD_PRELOAD=', text: 'LD_PRELOAD=""', label: 'Turn off the Steam overlay', help: 'A common fix for stutter that builds up over time, mainly before gamescope 3.16.26.' },
    { slot: 'env', value: 'DXVK_HDR=1', label: 'HDR in Proton games', help: 'Needed by older Proton versions. Current GE-Proton detects HDR without it.' },
    { slot: 'env', value: 'PROTON_USE_WINED3D=1', label: 'OpenGL instead of DXVK', help: 'A fallback for Direct3D 9 to 11 games that fail to start.' },
    { slot: 'env', value: 'PROTON_LOG=1', label: 'Proton log', help: 'Writes steam-<app ID>.log to your home folder.' },
  ] },
  { title: 'GE-Proton and CachyOS-Proton', items: [
    { slot: 'env', value: 'PROTON_FSR4_UPGRADE=1', label: 'Upgrade FSR 3.1 to FSR 4', help: 'Both builds, on supported AMD GPUs.' },
    { slot: 'env', value: 'PROTON_DLSS_UPGRADE=1', label: 'Upgrade DLSS', help: 'Both builds. Downloads newer DLSS files.' },
    { slot: 'env', value: 'PROTON_FSR4_INDICATOR=1', label: 'FSR 4 watermark', help: 'Both builds. Shows whether FSR 4 is working.' },
    { slot: 'env', value: 'PROTON_DLSS_INDICATOR=1', label: 'DLSS overlay', help: 'Both builds. Shows whether DLSS is working.' },
    { slot: 'env', value: 'PROTON_DXVK_LOWLATENCY=1', label: 'Low latency, Direct3D 8 to 11', help: 'CachyOS-Proton only. Uses the dxvk-low-latency fork.' },
    { slot: 'env', value: 'PROTON_VKD3D_LOWLATENCY=1', label: 'Low latency, Direct3D 12', help: 'CachyOS-Proton only. Uses the vkd3d-low-latency fork.' },
    { slot: 'env', value: 'PROTON_PREFER_SDL=1', label: 'SDL controller input', help: 'Both builds. Try it when a controller is not detected.' },
    { slot: 'env', value: 'PROTON_LOCAL_SHADER_CACHE=1', label: 'Shader cache per game', help: 'CachyOS-Proton only. Useful when Steam’s shader pre-caching is off.' },
    { slot: 'env', value: 'PROTON_XESS_UPGRADE=1', label: 'Upgrade XeSS', help: 'Both builds. For games with Intel XeSS.' },
    { slot: 'env', value: 'PROTON_USE_OPTISCALER=1', label: 'OptiScaler', help: 'CachyOS-Proton only. Swaps one upscaler for another. Avoid it in online games, where it can trigger anti-cheat.' },
    { slot: 'env', value: 'PROTON_NO_NTSYNC=1', label: 'Turn off NTSYNC', help: 'Both builds, and recent Valve Proton. For troubleshooting hangs and crashes.' },
  ] },
  { title: 'Game arguments', only: 'steam', items: [
    { slot: 'arg', value: '-dx11', group: 'api', label: 'Use DirectX 11', help: 'Many Unreal Engine games.' },
    { slot: 'arg', value: '-dx12', group: 'api', label: 'Use DirectX 12', help: 'Many Unreal Engine games.' },
    { slot: 'arg', value: '-vulkan', group: 'api', label: 'Use Vulkan', help: 'Source 2 and some other games.' },
    { slot: 'arg', value: '-novid', label: 'Skip the intro video', help: 'Valve’s Source games.' },
  ] },
  { title: 'Wayland', items: [
    { slot: 'option', id: 'expose-wayland', value: '--expose-wayland', label: 'Allow native Wayland games', help: 'Lets games connect to gamescope over Wayland instead of Xwayland. The two game settings below need it.' },
    { slot: 'option', id: 'backend', setting: 'wayland', value: '--backend wayland', label: 'Wayland window for gamescope', help: 'Already the automatic choice on a Wayland desktop.' },
    { slot: 'game-env', value: 'SDL_VIDEODRIVER=wayland', label: 'Wayland in SDL games', help: 'For native Linux games built on SDL. Set inside gamescope, which removes it otherwise.' },
    { slot: 'env', value: 'PROTON_ENABLE_WAYLAND=1', label: 'Wayland in Proton games', help: 'GE-Proton and CachyOS-Proton. Experimental: GE-Proton recommends Xwayland with gamescope.' },
  ] },
  { title: 'Laptops with two GPUs', items: [
    { slot: 'game-env', value: 'DRI_PRIME=1', group: 'gpu', label: 'Second GPU, Mesa', help: 'Runs the game on the other GPU in AMD and Intel laptops.' },
    { slot: 'wrapper', value: 'prime-run', group: 'gpu', label: 'Second GPU, NVIDIA', help: 'Runs the game on the NVIDIA GPU. Needs your distribution’s prime-run script.' },
  ] },
];
export const ADDITIONS = ADDITION_GROUPS.flatMap((g) => g.items);
