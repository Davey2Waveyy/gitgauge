// GitGauge – content script
// Scrapes repo stats from GitHub's DOM. No API calls, no rate limits.
// Selectors verified against GitHub's current UI (2025).

function parseCount(text) {
  if (!text) return 0;
  const s = text.trim().replace(/,/g, '').toLowerCase();
  if (s.endsWith('k')) return Math.round(parseFloat(s) * 1000);
  if (s.endsWith('m')) return Math.round(parseFloat(s) * 1000000);
  const n = parseInt(s);
  return isNaN(n) ? 0 : n;
}

// Try each selector, return first non-empty text content found
function trySelectors(selectors) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (el) {
        const text = (el.textContent || '').trim();
        if (text) return text;
      }
    } catch (_) {}
  }
  return null;
}

function scrapeRepoData() {
  // Must be on /{owner}/{repo}
  const pathMatch = window.location.pathname.match(
    /^\/([^\/]+)\/([^\/\?#]+?)(?:\.git)?(?:\/|$)/
  );
  if (!pathMatch) return null;

  const owner = pathMatch[1];
  const repo  = pathMatch[2];

  // Skip GitHub system pages
  const systemPages = [
    'explore','topics','trending','notifications','settings','orgs',
    'marketplace','sponsors','features','about','contact','pricing',
    'login','signup','new','dashboard','pulls','issues','codespaces'
  ];
  if (systemPages.includes(owner.toLowerCase())) return null;

  // ── Stars ───────────────────────────────────────────────────────
  // GitHub 2025: count lives in <strong> inside the sidebar stargazers link.
  // Old UI: #repo-stars-counter or .Counter spans.
  const starsText = trySelectors([
    'a[href$="/stargazers"] strong',          // current sidebar UI ✓
    '#repo-stars-counter',                    // old button area
    'a[href$="/stargazers"] .Counter',        // legacy
    'a[href*="/stargazers"] .Counter',
  ]);
  const stars = parseCount(starsText);

  // ── Forks ──────────────────────────────────────────────────────
  const forksText = trySelectors([
    '#repo-network-counter',                  // still present in button area ✓
    'a[href$="/forks"] strong',               // sidebar ✓
    'a[href$="/network/members"] strong',
    'a[href*="/forks"] .Counter',
  ]);
  const forks = parseCount(forksText);

  // ── Watchers / Subscribers ─────────────────────────────────────
  const watchersText = trySelectors([
    'a[href$="/watchers"] strong',            // sidebar ✓
    'a[href$="/watchers"] .Counter',
    'a[href*="/watchers"] .Counter',
    '.watch-count',
  ]);
  const watchers = parseCount(watchersText);

  // ── Open Issues ────────────────────────────────────────────────
  // GitHub 2025: count is inside [data-component="counter"] in the nav tab.
  const issuesText = trySelectors([
    'a[href$="/issues"] [data-component="counter"]',   // current nav tab ✓
    '#issues-repo-tab-count',
    'a[href$="/issues"] .Counter',
    '[data-tab-item="issues-tab"] .Counter',
  ]);
  const issues = parseCount(issuesText);

  // ── Description ────────────────────────────────────────────────
  const descText = trySelectors([
    'p[itemprop="description"]',
    '.f4.my-3',
    '.repository-description',
    '[data-testid="repo-description"]',
  ]);
  const description = descText ? descText.replace(/\s+/g, ' ').trim() : '';

  // ── Topics ─────────────────────────────────────────────────────
  const topicEls = document.querySelectorAll(
    'a.topic-tag, .repo-topic-tag, a[data-ga-click*="topic"], [data-testid="topic-tag"]'
  );
  const topics = Array.from(topicEls)
    .map(el => el.textContent.trim())
    .filter(Boolean)
    .slice(0, 8);

  return { owner, repo, stars, forks, issues, watchers, description, topics };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getRepoData') {
    const data = scrapeRepoData();
    sendResponse({ success: !!data, data });
  }
});
