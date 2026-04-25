// GitGauge – popup script
// Orchestrates content-script messaging, scoring, and UI rendering.

// ── Scoring engine ────────────────────────────────────────────────

/**
 * Score a single ratio on a 1–5 scale using a smooth linear interpolation
 * between a series of threshold/value breakpoints.
 */
function interpScore(value, breakpoints) {
  // breakpoints: [[ratio, score], ...] sorted ascending by ratio
  if (value <= breakpoints[0][0]) return breakpoints[0][1];
  for (let i = 1; i < breakpoints.length; i++) {
    const [r0, s0] = breakpoints[i - 1];
    const [r1, s1] = breakpoints[i];
    if (value <= r1) {
      const t = (value - r0) / (r1 - r0);
      return s0 + t * (s1 - s0);
    }
  }
  return breakpoints[breakpoints.length - 1][1];
}

function scoreForkRatio(ratio) {
  // Healthy repos: forks ≈ 10–30 % of stars. < 5 % is suspicious.
  return interpScore(ratio, [
    [0,     1.0],
    [0.02,  1.5],
    [0.05,  2.5],
    [0.10,  4.0],
    [0.20,  5.0]
  ]);
}

function scoreWatcherRatio(ratio) {
  // Healthy: 0.5–3 % subscribers/stars. < 0.1 % is very suspicious.
  return interpScore(ratio, [
    [0,       1.0],
    [0.001,   2.0],
    [0.005,   3.5],
    [0.015,   5.0]
  ]);
}

function scoreIssueRatio(issues, stars) {
  // Popular repos with zero issues are almost always star-farmed.
  if (issues === 0) return stars >= 1000 ? 1.5 : 2.5;
  const ratio = issues / stars;
  return interpScore(ratio, [
    [0,       1.5],
    [0.0005,  2.5],
    [0.002,   3.5],
    [0.005,   4.5],
    [0.01,    5.0]
  ]);
}

function calculateAuthenticityScore(stars, forks, watchers, issues) {
  if (stars < 50) return { score: null, reason: 'Fewer than 50 stars — not enough data to score.' };

  const forkScore    = scoreForkRatio(forks / stars);
  const issueScore   = scoreIssueRatio(issues, stars);
  const hasWatchers  = watchers > 0;
  const watcherScore = hasWatchers ? scoreWatcherRatio(watchers / stars) : null;

  let total;
  if (hasWatchers) {
    total = forkScore * 0.35 + watcherScore * 0.35 + issueScore * 0.30;
  } else {
    // Redistribute weight when watcher count unavailable
    total = forkScore * 0.55 + issueScore * 0.45;
  }

  const score = Math.max(1.0, Math.min(5.0, total));

  return {
    score:        Math.round(score * 10) / 10,
    forkScore:    Math.round(forkScore * 10) / 10,
    watcherScore: watcherScore !== null ? Math.round(watcherScore * 10) / 10 : null,
    issueScore:   Math.round(issueScore * 10) / 10,
    forkRatio:    forks    / stars,
    watcherRatio: hasWatchers ? watchers / stars : null,
    issueRatio:   issues   / stars,
    hasWatchers
  };
}

// ── Gauge arc math ────────────────────────────────────────────────
// 270° speedometer. cx=100 cy=85 r=70. Start at 225°, sweeps CW.

function buildArcPath(score) {
  const cx = 100, cy = 85, r = 70;
  const pct = Math.max(0.001, Math.min(0.999, (score - 1) / 4));
  const sweepDeg    = pct * 270;
  const startDeg    = 225;
  const endDeg      = startDeg - sweepDeg; // clockwise decreases standard angle
  const toRad       = d => d * Math.PI / 180;

  const sx = cx + r * Math.cos(toRad(startDeg));
  const sy = cy - r * Math.sin(toRad(startDeg));
  const ex = cx + r * Math.cos(toRad(endDeg));
  const ey = cy - r * Math.sin(toRad(endDeg));
  const largeArc = sweepDeg > 180 ? 1 : 0;

  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

// ── Helpers ───────────────────────────────────────────────────────

function fmt(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

function fmtPct(r) {
  if (r === null || r === undefined) return 'N/A';
  return (r * 100).toFixed(2) + '%';
}

function scoreColor(s) {
  if (s >= 4.5) return '#3fb950';
  if (s >= 3.5) return '#57c28a';
  if (s >= 2.5) return '#d29922';
  if (s >= 1.5) return '#e3b341';
  return '#f85149';
}

function scoreLabel(s) {
  if (s >= 4.5) return 'Highly Authentic';
  if (s >= 3.5) return 'Likely Authentic';
  if (s >= 2.5) return 'Mixed Signals';
  if (s >= 1.5) return 'Suspicious';
  return 'Likely Fake';
}

function metricHintClass(s) {
  if (s >= 3.5) return 'good';
  if (s >= 2.5) return '';
  if (s >= 1.5) return 'warn';
  return 'bad';
}

function forkHint(forkRatio, forkScore) {
  if (forkRatio >= 0.20) return '✓ Excellent fork ratio — strong real-world usage.';
  if (forkRatio >= 0.10) return '✓ Healthy fork ratio (10–20 % of stars).';
  if (forkRatio >= 0.05) return '~ Below typical range; may still be organic.';
  if (forkRatio >= 0.02) return '⚠ Low fork ratio — fewer people building on it.';
  return '⚠ Very low forks — bots rarely bother to fork.';
}

function watcherHint(watcherRatio) {
  if (watcherRatio === null) return 'Watcher count not found on this page.';
  if (watcherRatio >= 0.015) return '✓ Strong subscriber engagement.';
  if (watcherRatio >= 0.005) return '✓ Healthy watcher/star ratio.';
  if (watcherRatio >= 0.001) return '~ Low but not alarming.';
  return '⚠ Very few subscribers relative to stars.';
}

function issueHint(issues, stars, issueRatio) {
  if (issues === 0 && stars >= 1000) return '⚠ Popular repo with zero open issues — very suspicious.';
  if (issues === 0)                  return '~ No issues filed (may be intentional on small repos).';
  if (issueRatio >= 0.005)           return '✓ Healthy issue engagement — real-world adoption evident.';
  if (issueRatio >= 0.001)           return '~ Few issues relative to stars.';
  return '⚠ Very few issues for the star count.';
}

// ── Metric bar renderer ───────────────────────────────────────────

function renderMetric(containerId, label, score, ratioText, hint) {
  const pct   = ((score - 1) / 4) * 100;
  const color = scoreColor(score);
  const hintCls = metricHintClass(score);

  document.getElementById(containerId).innerHTML = `
    <div class="metric-row">
      <div class="metric-top">
        <span class="metric-label">${label}</span>
        <div class="metric-values">
          <span class="metric-ratio">${ratioText}</span>
          <span class="metric-score-badge" style="color:${color}">${score.toFixed(1)}/5</span>
        </div>
      </div>
      <div class="metric-bar-track">
        <div class="metric-bar-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div>
      </div>
      <p class="metric-hint ${hintCls}">${hint}</p>
    </div>
  `;
}

function renderMetricNA(containerId, label) {
  document.getElementById(containerId).innerHTML = `
    <div class="metric-row na-row">
      <span class="metric-label">${label}</span>
      <span class="metric-na-text">Not visible on this page</span>
    </div>
  `;
}

// ── Overview renderer ──────────────────────────────────────────────

function renderOverview(summary) {
  document.getElementById('dw-loading').style.display = 'none';

  if (!summary) {
    document.getElementById('dw-error').style.display = 'block';
    return;
  }

  const content = document.getElementById('dw-content');
  content.style.display = 'block';

  document.getElementById('dw-summary').textContent = summary || '';
}

// ── UI state helpers ──────────────────────────────────────────────

function show(id) { document.getElementById(id).style.display = 'flex'; }
function hide(id) { document.getElementById(id).style.display = 'none'; }

function showNotGitHub() { hide('loading'); show('not-github'); }
function showNotRepo()   { hide('loading'); show('not-repo');   }

// ── Main render ───────────────────────────────────────────────────

function renderRepo(data) {
  hide('loading');
  const view = document.getElementById('repo-view');
  view.style.display = 'block';
  view.classList.add('fade-in-up');

  const { owner, repo, stars, forks, issues, watchers, description, topics } = data;

  // Header
  document.getElementById('owner-name').textContent       = owner;
  document.getElementById('repo-name').textContent        = repo;
  document.getElementById('repo-description').textContent = description || 'No description provided.';

  const topicsEl = document.getElementById('topics');
  if (topics && topics.length) {
    topicsEl.innerHTML = topics.map(t => `<span class="topic-tag">${t}</span>`).join('');
  } else {
    topicsEl.style.display = 'none';
  }

  // README is now already fetched
  renderOverview(data.readmeData);

  // Stats
  document.getElementById('stat-stars').textContent  = fmt(stars);
  document.getElementById('stat-forks').textContent  = fmt(forks);
  document.getElementById('stat-issues').textContent = fmt(issues);
  if (watchers > 0) {
    document.getElementById('stat-watchers').textContent = fmt(watchers);
  } else {
    document.getElementById('stat-watchers-wrap').style.display = 'none';
  }

  // Score
  const result = calculateAuthenticityScore(stars, forks, watchers, issues);

  if (!result.score) {
    document.getElementById('score-section').innerHTML = `
      <div class="score-title">Authenticity Score</div>
      <div class="score-insufficient">⚠ ${result.reason}</div>
    `;
  } else {
    const color = scoreColor(result.score);
    const label = scoreLabel(result.score);

    // Animate gauge
    document.getElementById('gauge-fill').setAttribute('d', buildArcPath(result.score));
    document.getElementById('gauge-fill').style.stroke = color;

    document.getElementById('score-number').textContent    = result.score.toFixed(1);
    document.getElementById('score-number').style.fill     = color;
    document.getElementById('score-label-text').textContent = label;
    document.getElementById('score-label-text').style.fill  = color;

    // Fork metric
    renderMetric(
      'fork-metric',
      'Fork / Star Ratio',
      result.forkScore,
      fmtPct(result.forkRatio) + ' of stars',
      forkHint(result.forkRatio, result.forkScore)
    );

    // Watcher metric
    if (result.hasWatchers) {
      renderMetric(
        'watcher-metric',
        'Watcher / Star Ratio',
        result.watcherScore,
        fmtPct(result.watcherRatio) + ' of stars',
        watcherHint(result.watcherRatio)
      );
    } else {
      renderMetricNA('watcher-metric', 'Watcher / Star Ratio');
    }

    // Issue metric
    renderMetric(
      'issue-metric',
      'Issue / Star Ratio',
      result.issueScore,
      fmt(issues) + ' open issues',
      issueHint(issues, stars, result.issueRatio)
    );
  }

  // Buttons
  document.getElementById('github-btn').addEventListener('click', () => {
    chrome.tabs.create({ url: `https://github.com/${owner}/${repo}` });
    window.close();
  });
}

// ── Bootstrap ─────────────────────────────────────────────────────

function tryGetData(owner, repo, callback) {
  chrome.runtime.sendMessage({ action: 'fetch-data', owner, repo }, (response) => {
    if (chrome.runtime.lastError) {
      callback(null);
    } else {
      // response contains { success, repoData, readmeData }
      if (response && response.success && response.repoData) {
        callback({ ...response.repoData, owner, repo, readmeData: response.readmeData });
      } else {
        callback(null);
      }
    }
  });
}

function initOnboarding(owner, repo) {
  document.getElementById('loading').style.display = 'none';
  document.getElementById('onboarding-view').style.display = 'block';

  let currentCard = 0;
  const slider = document.getElementById('onboarding-slider');
  const dots = document.querySelectorAll('.dot');
  
  document.querySelectorAll('.next-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentCard++;
      slider.style.transform = `translateX(-${currentCard * 360}px)`;
      updateDots();
    });
  });
  
  document.querySelector('.done-btn').addEventListener('click', () => {
    chrome.storage.local.set({ onboardingSeen: true });
    document.getElementById('onboarding-view').style.display = 'none';
    document.getElementById('loading').style.display = 'flex';
    initApp(owner, repo);
  });
  
  function updateDots() {
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentCard);
    });
  }
}

function initApp(owner, repo) {
  tryGetData(owner, repo, (data) => {
    if (data) renderRepo(data);
    else      showNotRepo();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    if (!tab || !tab.url) { showNotGitHub(); return; }
    if (!tab.url.includes('github.com/')) { showNotGitHub(); return; }

    const path = new URL(tab.url).pathname;
    const segments = path.split('/').filter(Boolean);
    if (segments.length < 2) { showNotRepo(); return; }
    
    // Skip GitHub system pages
    const systemPages = ['explore','topics','trending','notifications','settings','orgs','marketplace','sponsors','features','about','contact','pricing','login','signup','new','dashboard','pulls','issues','codespaces'];
    const owner = segments[0];
    const repo = segments[1].replace(/\.git$/, '');
    
    if (systemPages.includes(owner.toLowerCase())) { showNotRepo(); return; }

    chrome.storage.local.get(['onboardingSeen'], (res) => {
      if (!res.onboardingSeen) {
        initOnboarding(owner, repo);
      } else {
        initApp(owner, repo);
      }
    });
  });
});

