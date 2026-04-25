# GitGauge 🐱🔎

**The smartest way to analyze GitHub repository authenticity.**

GitGauge is a premium Google Chrome extension designed for developers, recruiters, and open-source enthusiasts. It instantly analyzes any GitHub repository to help you filter out the noise, spot fake or inflated projects, and get a clear, concise overview of what a repository actually does.

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Available_Now-blue?logo=google-chrome&style=for-the-badge)](#) *(Link coming soon!)*
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

## ✨ Features

*   **Authenticity Scoring:** Calculates a dynamic GitGauge Score (0.0 to 10.0) based on the ratio of stars, forks, watchers, and active issues.
*   **Smart Overviews:** Automatically extracts the most relevant paragraph from the repository's README or official description, skipping the boilerplate and badge walls.
*   **Context Menu Integration:** Right-click any GitHub link anywhere on the web to scan the repository without ever having to open the page.
*   **Premium Dark Mode UI:** Built with an Apple-inspired "glassy" dark mode interface that seamlessly matches GitHub's native styling.
*   **Zero Dependencies:** Powered entirely by the native GitHub REST API. No middle-men, no external scraping, zero tracking.

## 🚀 Installation

### Option 1: Chrome Web Store (Recommended)
1. Visit the [GitGauge Chrome Web Store page](#).
2. Click **Add to Chrome**.
3. Pin the extension to your toolbar for easy access!

### Option 2: Developer Installation (Manual)
1. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/gitgauge.git
   ```
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked** and select the `GitGauge v1` folder.

## 🔒 Privacy & Security

GitGauge respects your privacy.
*   **No Tracking:** We do not track your browsing history or collect personal data.
*   **API Usage:** All data is fetched directly from the public GitHub REST API.
*   **Local Storage:** Your onboarding preferences are saved securely and locally on your device (`chrome.storage.local`).

## ☕ Support the Project

If GitGauge has helped you spot a fake repo or saved you time, consider supporting the development!

*   [Buy me a coffee](https://buymeacoffee.com/gitguage)
*   [Connect on LinkedIn](https://www.linkedin.com/in/david-cilliers/)

## What's next?

To get this code online so everyone can see it:

1. Go to [GitHub](https://github.com) and create a **New Repository** (for example `gitgauge-extension`). Leave it empty—do not add a README, `.gitignore`, or license from the template options.
2. GitHub will show **Quick setup**. Find **…or push an existing repository from the command line**.
3. Copy those commands, open a terminal in your GitGauge v1 folder, and run them. They will look something like:

```bash
git remote add origin https://github.com/your-username/gitgauge-extension.git
git branch -M main
git push -u origin main
```

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
