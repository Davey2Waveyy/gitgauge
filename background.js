// GitGauge – background service worker
// Handles the right-click "Scan with GitGauge" context menu.
// Uses the GitHub REST API so no page navigation is required.

// ── Context menu registration ─────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id:       'gitgauge-scan',
    title:    '🔍 Scan with GitGauge',
    contexts: ['page', 'link'],
  });
});

// ── URL parser ────────────────────────────────────────────────────

function parseGitHubUrl(url) {
  if (!url) return null;
  const m = url.match(/github\.com\/([^\/\?#]+)\/([^\/\?#]+)/);
  if (!m) return null;
  const skip = ['explore','topics','trending','notifications','settings',
                'orgs','marketplace','sponsors','login','signup','new',
                'dashboard','pulls','issues','codespaces','about','features'];
  if (skip.includes(m[1].toLowerCase())) return null;
  return { owner: m[1], repo: m[2].replace(/\.git$/, '') };
}

// ── GitHub REST API ───────────────────────────────────────────────

async function fetchGitHubRepo(owner, repo) {
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: { 'Accept': 'application/vnd.github.v3+json' }
    });
    if (!res.ok) return null;
    const d = await res.json();
    return {
      stars:       d.stargazers_count   || 0,
      forks:       d.forks_count        || 0,
      issues:      d.open_issues_count  || 0,
      watchers:    d.subscribers_count  || 0,
      description: d.description        || '',
      language:    d.language           || '',
      topics:      d.topics             || [],
    };
  } catch (_) { return null; }
}

// ── Overview Fetcher Removed ──────────────────────────────────────
// README parsing proved too brittle for arbitrary templates.
// We now exclusively use the official repository description.
// ── Context menu click handler ────────────────────────────────────

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'gitgauge-scan') return;

  // Prefer the right-clicked link URL, fall back to current page
  const url    = info.linkUrl || info.pageUrl;
  const parsed = parseGitHubUrl(url);

  if (!parsed) {
    // Not a repo URL — show a quick toast
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.__gitgaugeToast?.('Not a GitHub repository URL'),
    }).catch(() => {});
    return;
  }

  const { owner, repo } = parsed;

  // 1. Inject overlay script if not already present
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['overlay.js'],
    });
  } catch (_) {}

  // 2. Show loading state immediately
  chrome.tabs.sendMessage(tab.id, {
    action: 'gitgauge-overlay',
    phase:  'loading',
    owner, repo,
  });

  // 3. Fetch GitHub API
  const repoData = await fetchGitHubRepo(owner, repo);

  // 4. Send results to overlay
  chrome.tabs.sendMessage(tab.id, {
    action:     'gitgauge-overlay',
    phase:      'done',
    owner,      repo,
    ...(repoData || {}),
    readmeSummary: repoData?.description || null,
    error:      !repoData,
  });
});

// ── Extension internal messaging ──────────────────────────────────

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'fetch-data') {
    const { owner, repo } = request;

    // Use an async IIFE – this keeps the message channel alive correctly in MV3
    (async () => {
      try {
        const repoData = await fetchGitHubRepo(owner, repo);
        sendResponse({ 
          success: !!repoData, 
          repoData, 
          readmeData: repoData?.description || null 
        });
      } catch (err) {
        sendResponse({ success: false, repoData: null, readmeData: null });
      }
    })();

    return true; // Keep message channel open for async response
  }
});
