# GitGauge 🐱🔎

**The smartest way to analyze GitHub repository authenticity.**

GitGauge is a premium Google Chrome extension designed for developers, recruiters, and open-source enthusiasts. It instantly analyzes any GitHub repository to help you filter out the noise, spot fake or inflated projects, and get a clear, concise overview of what a repository actually does.

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Available_Now-blue?logo=google-chrome&style=for-the-badge)](https://chromewebstore.google.com/detail/gitgauge/jehddnfjeplihfbegahjfpjcjoobehnn)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

## ✨ Features

*   **Authenticity Scoring:** Calculates a dynamic GitGauge Score (0.0 to 5.0) based on the ratio of stars, forks, watchers, and active issues.
*   **Smart Overviews:** Automatically extracts the most relevant paragraph from the repository's README or official description, skipping the boilerplate and badge walls.
*   **Context Menu Integration:** Right-click any GitHub link anywhere on the web to scan the repository without ever having to open the page.
*   **Premium Dark Mode UI:** Built with an Apple-inspired "glassy" dark mode interface that seamlessly matches GitHub's native styling.
*   **Zero Dependencies:** Powered entirely by the native GitHub REST API. No middle-men, no external scraping, zero tracking.
*   **Claude Code Skill:** Automatically scores any GitHub repo that appears in your AI conversations — same algorithm, works passively without typing a command.

## 🧠 How It Works: The Authenticity Score

GitGauge uses a proprietary weighted algorithm to score repositories from 1.0 (Likely Fake) to 5.0 (Highly Authentic). We don't just look at the raw number of stars; we analyze the "pulse" of the repository:

1.  **Fork-to-Star Ratio:** Real developers fork projects to use or contribute to them. A repository with 5,000 stars but only 5 forks is highly suspicious. GitGauge rewards healthy fork ratios (typically 10%–20%).
2.  **Watcher Engagement:** Bots star repositories, but they rarely "Watch" them for notifications. We measure the subscriber-to-star ratio to identify genuine human interest.
3.  **Issue Activity:** Massive open-source projects naturally attract bug reports and feature requests. A repo with 10,000 stars and zero open issues is a massive red flag.

## 🚀 Installation

### Option 1: Chrome Web Store (Recommended)
1. Visit the [GitGauge Chrome Web Store page](https://chromewebstore.google.com/detail/gitgauge/jehddnfjeplihfbegahjfpjcjoobehnn).
2. Click **Add to Chrome**.
3. Pin the extension to your toolbar for easy access!

### Option 2: Developer Installation (Manual)
1. Clone this repository:
   ```bash
   git clone https://github.com/Davey2Waveyy/gitgauge.git
   ```
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked** and select the cloned `gitgauge` folder.

## 🤖 Claude Code Skill

GitGauge includes a companion skill for [Claude Code](https://claude.ai/code). Once installed, Claude automatically scores any GitHub repo URL that appears in your conversation — before engaging with it.

```
You: "Can you review this library? https://github.com/someuser/somerepo"
Claude: GitGauge: 🟠 1.9/5.0 — Suspicious
        ⚠️ Low engagement relative to star count...
        [then proceeds with your request]
```

**Install:**

1. Create the skills directory if it doesn't exist:
   ```bash
   mkdir -p ~/.claude/skills/gitgauge/scripts
   ```
2. Copy the skill files from this repo:
   ```bash
   cp skill/SKILL.md ~/.claude/skills/gitgauge/SKILL.md
   cp skill/scripts/score.py ~/.claude/skills/gitgauge/scripts/score.py
   ```
3. That's it — Claude will auto-score GitHub repos in any conversation.

Run `/gitgauge owner/repo` for a full breakdown with sub-scores and flags.

## 🛂 Permissions

GitGauge requests the minimum permissions needed to do its job:

| Permission | Reason |
| --- | --- |
| `activeTab` | Read the current tab's URL when you click the toolbar icon. |
| `scripting` | Inject the floating overlay when you right-click a GitHub link. |
| `contextMenus` | Add the "Scan with GitGauge" right-click menu. |
| `storage` | Remember locally that you finished the onboarding tour. |
| `host_permissions` | Access `api.github.com` to read public repo stats. No other origins are touched. |

See [PRIVACY.md](./PRIVACY.md) for the full privacy policy.

## 🔒 Privacy & Security

GitGauge respects your privacy.
*   **No Tracking:** We do not track your browsing history or collect personal data.
*   **API Usage:** All data is fetched directly from the public GitHub REST API.
*   **Local Storage:** Your onboarding preferences are saved securely and locally on your device (`chrome.storage.local`).

## ☕ Support the Project

If GitGauge has helped you spot a fake repo or saved you time, consider supporting the development!

*   [Buy me a coffee](https://buymeacoffee.com/gitguage)
*   [Connect on LinkedIn](https://www.linkedin.com/in/david-cilliers/)

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
