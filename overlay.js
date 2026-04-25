// GitGauge – overlay content script
// Injects a Shadow DOM floating panel into the current page.
// Receives messages from background.js with repo data.

(function () {
  'use strict';

  // ── Scoring (mirror of popup.js) ───────────────────────────────

  function interp(v, bp) {
    if (v <= bp[0][0]) return bp[0][1];
    for (let i = 1; i < bp.length; i++) {
      const [r0,s0] = bp[i-1], [r1,s1] = bp[i];
      if (v <= r1) return s0 + (v-r0)/(r1-r0)*(s1-s0);
    }
    return bp[bp.length-1][1];
  }

  function scoreAll(stars, forks, watchers, issues) {
    if (stars < 50) return null;
    const fR  = forks   / stars;
    const wR  = watchers > 0 ? watchers / stars : null;
    const fS  = interp(fR,  [[0,1],[0.02,1.5],[0.05,2.5],[0.10,4],[0.20,5]]);
    const iS  = issues === 0 && stars >= 1000 ? 1.5
              : issues === 0 ? 2.5
              : interp(issues/stars, [[0,1.5],[0.0005,2.5],[0.002,3.5],[0.005,4.5],[0.01,5]]);
    const wS  = wR !== null ? interp(wR, [[0,1],[0.001,2],[0.005,3.5],[0.015,5]]) : null;
    const tot = wS !== null
      ? fS*0.35 + wS*0.35 + iS*0.30
      : fS*0.55 + iS*0.45;
    return {
      score: Math.round(Math.max(1,Math.min(5,tot))*10)/10,
      fS: Math.round(fS*10)/10,
      wS: wS !== null ? Math.round(wS*10)/10 : null,
      iS: Math.round(iS*10)/10,
      fR, wR, iR: issues/stars,
    };
  }

  function scoreColor(s) {
    return s>=4.5?'#3fb950':s>=3.5?'#57c28a':s>=2.5?'#d29922':s>=1.5?'#e3b341':'#f85149';
  }
  function scoreLabel(s) {
    return s>=4.5?'Highly Authentic':s>=3.5?'Likely Authentic':s>=2.5?'Mixed Signals':s>=1.5?'Suspicious':'Likely Fake';
  }

  function fmt(n) {
    return n>=1e6?(n/1e6).toFixed(1)+'M':n>=1000?(n/1000).toFixed(1)+'k':String(n);
  }
  function fmtPct(r) {
    return r===null||r===undefined?'N/A':(r*100).toFixed(2)+'%';
  }

  // ── Arc path math (same as popup.js) ───────────────────────────

  function arcPath(score, cx, cy, r) {
    const pct = Math.max(0.001, Math.min(0.999, (score-1)/4));
    const sweep = pct * 270;
    const toRad = d => d*Math.PI/180;
    const sx = cx + r*Math.cos(toRad(225));
    const sy = cy - r*Math.sin(toRad(225));
    const ex = cx + r*Math.cos(toRad(225-sweep));
    const ey = cy - r*Math.sin(toRad(225-sweep));
    return `M${sx.toFixed(1)} ${sy.toFixed(1)} A${r} ${r} 0 ${sweep>180?1:0} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }

  // ── Shadow DOM host ─────────────────────────────────────────────

  const HOST_ID = '__gitgauge_overlay__';

  function getOrCreateHost() {
    let host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement('div');
      host.id = HOST_ID;
      host.style.cssText = [
        'position:fixed','top:20px','right:20px','z-index:2147483647',
        'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
        'width:320px','pointer-events:auto',
      ].join(';');
      document.body.appendChild(host);
      host._shadow = host.attachShadow({ mode: 'open' });
    }
    return host;
  }

  // ── Render helpers ──────────────────────────────────────────────

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .card {
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 8px 32px rgba(0,0,0,0.6);
      animation: slideIn .18s ease;
      color: #e6edf3;
      font-size: 13px;
      line-height: 1.5;
    }
    @keyframes slideIn {
      from { opacity:0; transform:translateY(-8px); }
      to   { opacity:1; transform:translateY(0); }
    }
    .top-bar {
      display:flex; align-items:center; justify-content:space-between;
      padding: 8px 12px; background:#0d1117;
      border-bottom:1px solid #30363d;
    }
    .brand { display:flex; align-items:center; gap:6px; }
    .brand-dot {
      width:8px; height:8px; border-radius:50%; background:#58a6ff;
    }
    .brand-text { font-size:11px; font-weight:700; color:#58a6ff; letter-spacing:.06em; }
    .repo-title { font-size:13px; font-weight:600; color:#e6edf3; }
    .repo-title span { color:#8b949e; font-weight:400; }
    .close-btn {
      background:none; border:none; cursor:pointer; color:#8b949e;
      font-size:16px; line-height:1; padding:2px 4px; border-radius:4px;
    }
    .close-btn:hover { background:#21262d; color:#e6edf3; }

    /* loading */
    .loading-wrap {
      display:flex; align-items:center; justify-content:center;
      gap:10px; padding:20px; color:#8b949e; font-size:12px;
    }
    .spinner {
      width:16px; height:16px; border:2px solid #30363d;
      border-top-color:#58a6ff; border-radius:50%;
      animation:spin .7s linear infinite;
    }
    @keyframes spin { to { transform:rotate(360deg); } }

    /* stats row */
    .stats { display:flex; gap:6px; padding:8px 12px; flex-wrap:wrap; }
    .pill {
      display:flex; align-items:center; gap:4px;
      background:#0d1117; border:1px solid #30363d;
      border-radius:20px; padding:2px 8px;
      font-size:11px; font-weight:500; color:#8b949e;
    }
    .pill .ico { font-size:10px; }

    /* gauge row */
    .gauge-row {
      display:flex; align-items:center; gap:10px;
      padding:0 12px 8px;
    }
    .gauge-svg { width:80px; height:60px; flex-shrink:0; }
    .score-info { flex:1; min-width:0; }
    .score-num { font-size:26px; font-weight:700; line-height:1; }
    .score-lbl { font-size:11px; color:#8b949e; margin-top:2px; }

    /* metric bars */
    .metrics { padding:0 12px 8px; display:flex; flex-direction:column; gap:5px; }
    .metric { display:flex; flex-direction:column; gap:2px; }
    .metric-top { display:flex; justify-content:space-between; }
    .metric-name { font-size:11px; color:#8b949e; }
    .metric-val  { font-size:11px; font-weight:600; }
    .bar-track { height:4px; background:#21262d; border-radius:2px; overflow:hidden; }
    .bar-fill  { height:100%; border-radius:2px; transition:width .4s ease; }

    /* dw section */
    .dw-wrap { padding:8px 12px; border-top:1px solid #21262d; }
    .dw-head { font-size:10px; font-weight:600; color:#58a6ff; letter-spacing:.06em; margin-bottom:4px; }
    .dw-text { font-size:11px; color:#8b949e; line-height:1.5; }
    .dw-chips { display:flex; flex-wrap:wrap; gap:4px; margin-top:5px; }
    .chip {
      background:rgba(88,166,255,.08); border:1px solid rgba(88,166,255,.18);
      color:#8b949e; border-radius:4px; padding:1px 7px; font-size:10px;
    }

    /* footer */
    .footer {
      display:flex; gap:6px; padding:8px 12px;
      border-top:1px solid #30363d; background:#0d1117;
    }
    .btn {
      flex:1; padding:5px 8px; border-radius:6px; font-size:11px;
      font-weight:600; cursor:pointer; border:none; text-align:center;
      font-family:inherit;
    }
    .btn-primary { background:#58a6ff; color:#fff; }
    .btn-primary:hover { background:#79b8ff; }
    .btn-secondary { background:#21262d; color:#e6edf3; border:1px solid #30363d; }
    .btn-secondary:hover { background:#30363d; }

    /* error */
    .error-wrap { padding:14px 12px; color:#8b949e; font-size:12px; text-align:center; }
  `;

  function renderLoading(shadow, owner, repo) {
    shadow.innerHTML = `
      <style>${CSS}</style>
      <div class="card">
        <div class="top-bar">
          <div class="brand">
            <div class="brand-dot"></div>
            <span class="brand-text">GITGAUGE</span>
          </div>
          <span class="repo-title"><span>${owner}/</span>${repo}</span>
          <button class="close-btn" id="gg-close">×</button>
        </div>
        <div class="loading-wrap">
          <div class="spinner"></div>
          <span>Analyzing repo…</span>
        </div>
      </div>`;
    shadow.getElementById('gg-close').onclick = () =>
      document.getElementById(HOST_ID)?.remove();
  }

  function renderDone(shadow, data) {
    const { owner, repo, stars=0, forks=0, issues=0, watchers=0,
            description='', readmeSummary=null } = data;

    const result = scoreAll(stars, forks, watchers, issues);
    const cx=40, cy=40, r=28;
    const bgPath = `M${(cx+r*Math.cos(225*Math.PI/180)).toFixed(1)} ${(cy-r*Math.sin(225*Math.PI/180)).toFixed(1)} A${r} ${r} 0 1 1 ${(cx+r*Math.cos(-45*Math.PI/180)).toFixed(1)} ${(cy-r*Math.sin(-45*Math.PI/180)).toFixed(1)}`;

    const scoreHTML = result ? (() => {
      const col  = scoreColor(result.score);
      const lbl  = scoreLabel(result.score);
      const ap   = arcPath(result.score, cx, cy, r);

      const metricBar = (name, score, ratioText) => {
        if (score === null) return '';
        const pct = ((score-1)/4*100).toFixed(1);
        const col = scoreColor(score);
        return `
          <div class="metric">
            <div class="metric-top">
              <span class="metric-name">${name}</span>
              <span class="metric-val" style="color:${col}">${score.toFixed(1)} · ${ratioText}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%;background:${col}"></div>
            </div>
          </div>`;
      };

      return `
        <div class="gauge-row">
          <svg class="gauge-svg" viewBox="0 0 80 60">
            <path d="${bgPath}" fill="none" stroke="#21262d" stroke-width="5" stroke-linecap="round"/>
            <path d="${ap}"    fill="none" stroke="${col}"   stroke-width="5" stroke-linecap="round"/>
            <text x="${cx}" y="${cy+4}" text-anchor="middle"
                  style="font-size:13px;font-weight:700;fill:${col};font-family:inherit"
                  >${result.score.toFixed(1)}</text>
          </svg>
          <div class="score-info">
            <div class="score-num" style="color:${col}">${result.score.toFixed(1)}</div>
            <div class="score-lbl">${lbl}</div>
          </div>
        </div>
        <div class="metrics">
          ${metricBar('Fork ratio',    result.fS, fmtPct(result.fR) + ' of stars')}
          ${result.wS !== null ? metricBar('Watcher ratio', result.wS, fmtPct(result.wR) + ' of stars') : ''}
          ${metricBar('Issue ratio',   result.iS, fmt(issues) + ' open issues')}
        </div>`;
    })() : `<div style="padding:8px 12px;font-size:12px;color:#8b949e">⚠ Too few stars to score</div>`;

    const overviewHTML = readmeSummary ? `
      <div class="dw-wrap">
        <div class="dw-head">REPOSITORY OVERVIEW</div>
        <div class="dw-text">${readmeSummary}</div>
      </div>` : '';

    shadow.innerHTML = `
      <style>${CSS}</style>
      <div class="card">
        <div class="top-bar">
          <div class="brand">
            <div class="brand-dot"></div>
            <span class="brand-text">GITGAUGE</span>
          </div>
          <span class="repo-title"><span>${owner}/</span>${repo}</span>
          <button class="close-btn" id="gg-close">×</button>
        </div>
        <div class="stats">
          <span class="pill"><span class="ico">⭐</span>${fmt(stars)}</span>
          <span class="pill"><span class="ico">🍴</span>${fmt(forks)}</span>
          ${watchers ? `<span class="pill"><span class="ico">👁</span>${fmt(watchers)}</span>` : ''}
          <span class="pill"><span class="ico">🐛</span>${fmt(issues)}</span>
        </div>
        ${scoreHTML}
        ${overviewHTML}
        <div class="footer">
          <button class="btn btn-secondary" id="gg-gh" style="width: 100%;">View on GitHub</button>
        </div>
      </div>`;

    shadow.getElementById('gg-close').onclick = () =>
      document.getElementById(HOST_ID)?.remove();
    shadow.getElementById('gg-gh').onclick = () =>
      window.open(`https://github.com/${owner}/${repo}`, '_blank');
  }

  function renderError(shadow, owner, repo) {
    shadow.innerHTML = `
      <style>${CSS}</style>
      <div class="card">
        <div class="top-bar">
          <div class="brand"><div class="brand-dot"></div><span class="brand-text">GITGAUGE</span></div>
          <span class="repo-title"><span>${owner}/</span>${repo}</span>
          <button class="close-btn" id="gg-close">×</button>
        </div>
        <div class="error-wrap">
          Could not load data for this repo.<br>It may not exist or is private.
        </div>
      </div>`;
    shadow.getElementById('gg-close').onclick = () =>
      document.getElementById(HOST_ID)?.remove();
  }

  // ── Message listener ────────────────────────────────────────────

  if (!window.__gitgaugeOverlayInstalled) {
    window.__gitgaugeOverlayInstalled = true;

    chrome.runtime.onMessage.addListener((msg) => {
      if (msg.action !== 'gitgauge-overlay') return;

      const host   = getOrCreateHost();
      const shadow = host._shadow;

      if (msg.phase === 'loading') {
        renderLoading(shadow, msg.owner, msg.repo);
      } else if (msg.phase === 'done') {
        if (msg.error) {
          renderError(shadow, msg.owner, msg.repo);
        } else {
          renderDone(shadow, msg);
        }
      }
    });
  }

})();
