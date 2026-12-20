# HDMI Doctor

HDMI Doctor shows the signal reaching an LG webOS TV while the HDMI picture stays on screen. Choose a target for a console, film or PC, then highlight a reading for an explanation and a suggested check. The overlay leaves the input and TV settings unchanged.

<p><img src="docs/preview.png" width="43%" alt="Console check showing a 60 Hz signal against a 120 Hz target"> <img src="docs/dashboard.png" width="43%" alt="How to open HDMI Doctor from the Glasshouse dashboard"></p>

*Desktop previews with simulated readings.*

## Open over HDMI

1. Select an HDMI input on the TV and start the game or video.
2. On a phone or computer, open the Glasshouse dashboard and go to **Apps → Add-ons → HDMI Doctor → Open**.
3. Use **Left / Right** to change checks and **Up / Down** to select a reading. **OK** refreshes and **Back** closes the overlay.

The Glasshouse Remote tab can assign a spare button to any of the four checks on supported TVs. Add-on settings control the opening check, panel position and inactivity timeout (two minutes by default).

| Check | Target |
| --- | --- |
| Signal overview | All available readings without a target |
| Console | 3840 × 2160 at 120 Hz with VRR |
| Film | 3840 × 2160 at 24 Hz with HDR |
| PC | 3840 × 2160 at 60 Hz or higher with RGB or 4:4:4 |

Choose a target only when you expect that mode. A 60 Hz console menu or an SDR film can be working correctly. A receiver or player may scale video before it reaches the TV. A mismatch alone cannot diagnose a faulty cable.

## Install

Requires [Glasshouse](https://github.com/rorygallagher2024/glasshouse) v0.182.0 or newer with add-on API 2 on port 8080. Once listed in the community catalogue, install from **Apps → Add-ons**. To install manually, download the [release IPK](https://github.com/Bigdazza18/glasshouse-hdmi-doctor/releases/latest), copy it to the TV and follow the [Glasshouse developer installation guide](https://github.com/rorygallagher2024/glasshouse/blob/main/docs/development/WRITING-ADDONS.md#trying-it-on-a-tv). Remove it from **Apps → Add-ons**.

## How it works

HDMI Doctor reads the local Glasshouse signal endpoint every five seconds. If the current HDMI port reports neither a full resolution nor a positive refresh rate, the overlay shows **HDMI signal unverified** and waits for timing to return. If only the picture mode is missing, it checks the active preset in TV statistics and uses it only when the HDMI port matches. Some models omit individual readings.

The app makes read-only requests to localhost. It runs without screen capture, background services or external network requests.

## Build and test

With Node.js, Playwright, Google Chrome and the webOS CLI installed, run these commands from the repository root.

```sh
mkdir -p dist
node test/browser.js
ares-package app -o dist
```

The automated checks use simulated readings for all four modes, including loss and recovery of timing, picture mode fallback, navigation, relaunch and dismissal. The release uses webOS CLI 3.2.6.

The v0.1.2 overlay was tested on an LG OLED55CX6LA running webOS 5.6.2 with HDMI 2 at 1080p60 and 2160p24 SDR. The TV showed the Standard preset. Version 1.0.0 adds dashboard launch instructions, verified in desktop Chrome using the packaged app. Other TV models, live HDR, 120 Hz and VRR remain unverified.

[MIT licence](LICENSE)
