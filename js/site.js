(function () {
  'use strict';
  var KEY = 'neonbyte_consent';
  var RECENT_KEY = 'neonbyte_recent_v1';

  function getStored() { try { return window.localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { window.localStorage.setItem(KEY, v); } catch (e) {} }

  function applyConsent(choice) {
    if (typeof window.gtag !== 'function') { return; }
    var value = choice === 'all' ? 'granted' : 'denied';
    window.gtag('consent', 'update', {
      ad_storage: value,
      ad_user_data: value,
      ad_personalization: value,
      analytics_storage: value
    });
  }

  function initConsent() {
    var banner = document.getElementById('nb-consent');
    var stored = getStored();
    if (stored === 'all' || stored === 'essential') { applyConsent(stored); }
    if (banner && !stored) { banner.hidden = false; }
    document.addEventListener('click', function (ev) {
      var target = ev.target;
      if (!target || !target.closest) { return; }
      var choiceBtn = target.closest('[data-consent-choice]');
      if (choiceBtn) {
        var choice = choiceBtn.getAttribute('data-consent-choice');
        store(choice);
        applyConsent(choice);
        if (banner) { banner.hidden = true; }
        return;
      }
      var openBtn = target.closest('[data-consent-open]');
      if (openBtn && banner) { banner.hidden = false; }
    });
  }

  // --- Header menus: hamburger drawer + lanes popover ---
  function initMenus() {
    var drawer = document.getElementById('nb-drawer');
    var drawerBtn = document.querySelector('[data-nb-drawer-toggle]');
    var lanes = document.getElementById('nb-lanes');
    var lanesBtn = document.querySelector('[data-nb-lanes-toggle]');

    function setDrawer(open) {
      if (!drawer || !drawerBtn) { return; }
      drawer.hidden = !open;
      drawerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawerBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    function setLanes(open) {
      if (!lanes || !lanesBtn) { return; }
      lanes.hidden = !open;
      lanesBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    if (drawerBtn && drawer) {
      drawerBtn.addEventListener('click', function () { setLanes(false); setDrawer(drawer.hidden); });
    }
    if (lanesBtn && lanes) {
      lanesBtn.addEventListener('click', function () { setDrawer(false); setLanes(lanes.hidden); });
    }
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) { return; }
      if (drawer && !drawer.hidden && !t.closest('#nb-drawer') && !t.closest('[data-nb-drawer-toggle]')) { setDrawer(false); }
      if (lanes && !lanes.hidden && !t.closest('#nb-lanes') && !t.closest('[data-nb-lanes-toggle]')) { setLanes(false); }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') { return; }
      if (lanes && !lanes.hidden) { setLanes(false); if (lanesBtn) { lanesBtn.focus(); } return; }
      if (drawer && !drawer.hidden) { setDrawer(false); if (drawerBtn) { drawerBtn.focus(); } }
    });
  }

  // --- Expandable search + live filter ---
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function withinOneEdit(a, b) {
    if (a === b) { return true; }
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) { return false; }
    if (la === lb) {
      var diff = 0, i;
      for (i = 0; i < la; i++) { if (a.charAt(i) !== b.charAt(i)) { diff++; } if (diff > 2) { return false; } }
      if (diff === 1) { return true; }
      var swapped = false;
      for (i = 0; i < la - 1; i++) {
        if (a.charAt(i) === b.charAt(i)) { continue; }
        if (!swapped && a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i)) { swapped = true; i++; continue; }
        return false;
      }
      return swapped;
    }
    var sh = la < lb ? a : b, lo = la < lb ? b : a, i2 = 0, j2 = 0, skip = 0;
    while (i2 < sh.length && j2 < lo.length) {
      if (sh.charAt(i2) === lo.charAt(j2)) { i2++; j2++; continue; }
      skip++;
      if (skip > 1) { return false; }
      j2++;
    }
    return true;
  }
  function tokenMatches(tok, hay) {
    if (hay.indexOf(tok) !== -1) { return true; }
    if (tok.length < 3) { return false; }
    if (hay.split(' ').some(function (w) { return w && withinOneEdit(tok, w); })) { return true; }
    return false;
  }

  function initSearch() {
    var bar = document.getElementById('nb-search');
    var toggle = document.querySelector('[data-nb-search-toggle]');
    var form = document.querySelector('[data-nb-search-form]');
    var input = document.querySelector('[data-nb-search]');
    var clearBtn = document.querySelector('[data-nb-search-clear]');
    if (!bar || !input) { return; }
    var grid = document.querySelector('[data-nb-grid]');
    var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll('[data-nb-card]')) : [];
    var items = cards.map(function (c) { return { el: c, hay: norm(c.getAttribute('data-search')) }; });
    var total = items.length;
    var countEl = document.querySelector('[data-nb-count]');
    var listTitle = document.querySelector('[data-nb-list-title]');
    var emptyEl = document.querySelector('[data-nb-empty]');

    function setOpen(open) {
      bar.hidden = !open;
      if (toggle) { toggle.setAttribute('aria-expanded', open ? 'true' : 'false'); }
      if (open) { input.focus(); }
    }
    if (toggle) {
      toggle.addEventListener('click', function () {
        var opening = bar.hidden;
        setOpen(opening);
        if (!opening && input.value) { input.value = ''; apply(); }
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', function () { input.value = ''; apply(); input.focus(); });
    }
    function apply() {
      if (!grid) { return; }
      var q = norm(input.value);
      var tokens = q ? q.split(' ').filter(Boolean) : [];
      var shown = 0;
      items.forEach(function (item) {
        var ok = tokens.every(function (t) { return tokenMatches(t, item.hay); });
        item.el.hidden = !ok;
        item.el.style.display = ok ? '' : 'none';
        if (ok) { shown++; }
      });
      document.body.classList.toggle('nb-home-searching', tokens.length > 0);
      if (emptyEl) { emptyEl.hidden = shown !== 0; }
      if (countEl) { countEl.textContent = tokens.length ? ('Showing ' + shown + ' of ' + total) : (total + ' games'); }
      if (listTitle) { listTitle.textContent = tokens.length ? 'Search results' : 'All games'; }
    }
    input.addEventListener('input', apply);
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!grid) {
          var q = input.value.trim();
          window.location.href = '/' + (q ? ('?q=' + encodeURIComponent(q)) : '') + '#games';
        }
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !bar.hidden && document.activeElement === input) { setOpen(false); }
    });
    if (grid) {
      try {
        var preset = new URLSearchParams(window.location.search).get('q');
        if (preset) { input.value = preset; setOpen(true); }
      } catch (e) {}
      apply();
    }
  }

  // --- Real recent games from localStorage ---
  function readRecent() {
    try {
      var raw = window.localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (s) { return typeof s === 'string'; }) : [];
    } catch (e) { return []; }
  }
  function recordRecent(slug) {
    if (!slug) { return; }
    var list = readRecent().filter(function (s) { return s !== slug; });
    list.unshift(slug);
    try { window.localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) {}
  }
  function initRecentRecording() {
    var stage = document.querySelector('[data-nb-slug]');
    if (stage) { recordRecent(stage.getAttribute('data-nb-slug')); }
  }
  function initRecentStrip() {
    var row = document.querySelector('[data-nb-recent]');
    var catalogEl = document.getElementById('nb-catalog');
    if (!row || !catalogEl) { return; }
    var catalog;
    try { catalog = JSON.parse(catalogEl.textContent || '[]'); } catch (e) { return; }
    if (!Array.isArray(catalog)) { return; }
    var map = {};
    catalog.forEach(function (g) { if (g && g.slug) { map[g.slug] = g; } });
    var recent = readRecent().filter(function (s) { return !!map[s]; });
    if (!recent.length) { return; }
    var note = document.querySelector('[data-nb-recent-note]');
    if (note) { note.textContent = 'Jump back in'; }
    row.textContent = '';
    recent.forEach(function (slug) {
      var game = map[slug];
      var tile = document.createElement('a');
      tile.className = 'nb-rtile';
      tile.href = '/game/' + slug + '/';
      var img = document.createElement('img');
      img.className = 'nb-rtile-img';
      img.src = game.cover;
      img.width = 640;
      img.height = 480;
      img.alt = '';
      img.loading = 'eager';
      img.decoding = 'async';
      var name = document.createElement('span');
      name.className = 'nb-rtile-name';
      name.textContent = game.name;
      tile.appendChild(img);
      tile.appendChild(name);
      row.appendChild(tile);
    });
  }

  function initGameReload() {
    document.addEventListener('click', function (ev) {
      var target = ev.target;
      if (!target || !target.closest) { return; }
      var btn = target.closest('[data-game-reload]');
      if (!btn) { return; }
      var stage = btn.closest('.game-stage');
      if (!stage) { return; }
      var frame = stage.querySelector('.game-frame iframe');
      if (frame) { frame.src = frame.src; }
    });
  }

  function initSurprise() {
    var btn = document.querySelector('[data-nb-surprise]');
    if (!btn) { return; }
    btn.addEventListener('click', function () {
      var links = Array.prototype.slice.call(document.querySelectorAll('[data-nb-card] a'));
      if (!links.length) { return; }
      var pick = links[Math.floor(Math.random() * links.length)];
      var href = pick.getAttribute('href');
      if (href) { window.location.href = href; }
    });
  }

  function init() { initConsent(); initMenus(); initSearch(); initSurprise(); initRecentRecording(); initRecentStrip(); initGameReload(); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
