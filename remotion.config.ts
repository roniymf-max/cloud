import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
// WebGL needs a GPU-less chromium with SwiftShader; see README.
Config.setChromiumOpenGlRenderer('swangle');
// Use the container's pre-installed headless shell; Remotion's own download host is blocked here.
Config.setBrowserExecutable('/opt/pw-browsers/chromium_headless_shell');
