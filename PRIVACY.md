# GitGauge — Privacy Policy

_Last updated: 25 April 2026_

GitGauge is a Chrome extension that analyzes the authenticity of GitHub repositories. This document describes exactly what data the extension touches and how it is handled.

## Summary (TL;DR)

GitGauge does **not** collect, transmit, or sell any personal data. All processing happens locally in your browser. The only network requests it makes are to GitHub's public REST API to fetch repository statistics.

## Data the extension handles

### 1. The URL of the GitHub page or link you scan
- **Why:** to extract `owner/repo` and look up that repository's public stats.
- **Where it goes:** sent **only** to `https://api.github.com` over HTTPS. Never to any GitGauge-controlled server (there isn't one).
- **How long it's kept:** not kept. It is used in memory and discarded.

### 2. Public repository data returned by the GitHub API
- Stars, forks, watchers, open-issue count, description, primary language, topics.
- This data is shown to you in the popup or on-page overlay and is then discarded.

### 3. A single local preference
- `onboardingSeen: true` is written to `chrome.storage.local` after you complete the first-run intro so it does not show again.
- Stored only on your device. Never synced or transmitted.

## What GitGauge does **NOT** do

- ❌ No analytics, tracking, or telemetry.
- ❌ No ads, ad networks, or third-party trackers.
- ❌ No collection of browsing history.
- ❌ No collection of personally identifiable information (name, email, IP, location, financials, health, authentication info, personal communications).
- ❌ No selling or transferring of user data to third parties.
- ❌ No use of data for purposes unrelated to the extension's single purpose (analyzing GitHub repositories).
- ❌ No use of data to determine creditworthiness or for lending.

## Permissions justification

| Permission | Why it is needed |
| --- | --- |
| `activeTab` | Read the URL of the current GitHub tab when you click the toolbar icon, so the popup knows which repo to analyze. |
| `scripting` | Inject the on-page overlay (`overlay.js`) when you right-click "Scan with GitGauge". |
| `tabs` | Detect when the active tab is a GitHub page and open the repo URL when "View on GitHub" is clicked. |
| `contextMenus` | Add the right-click "Scan with GitGauge" menu item on GitHub links. |
| `storage` | Remember locally that you have completed the one-time onboarding flow. |
| `host_permissions` for `https://github.com/*` and `https://api.github.com/*` | Read repository data from GitHub pages and the GitHub REST API. No other origins are accessed. |

## Remote code

GitGauge does **not** load or execute any remote code. All JavaScript shipped with the extension is bundled inside the package and reviewable in the source repository.

## Third-party services

GitGauge talks to one external service: the **GitHub REST API** (`api.github.com`). GitHub's privacy practices are documented at <https://docs.github.com/en/site-policy/privacy-policies>.

## Children

GitGauge is not directed at children under 13 and does not knowingly collect data from them.

## Contact

For privacy questions or to report an issue, open an issue on the GitHub repository:
<https://github.com/Davey2Waveyy/gitgauge/issues>

## Changes to this policy

If this policy ever changes, the updated version will be committed to this repository with the date above changed. The most recent version in the `main` branch is authoritative.
