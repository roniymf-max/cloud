import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
// WebGL needs a GPU-less chromium with SwiftShader; see README.
Config.setChromiumOpenGlRenderer('swangle');
// On the sandbox use the container's pre-installed headless shell; on GitHub runners (CI) let Remotion download its browser.
import {existsSync} from 'node:fs';
const LOCAL_SHELL = ['/opt/pw-browsers/chromium_headless_shell', '/usr/bin/google-chrome'].find((p) => existsSync(p)) ?? null;
Config.setBrowserExecutable(LOCAL_SHELL);
