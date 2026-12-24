(function () {
  'use strict';
  var KEY = 'neonbyte_consent';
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
  function initActiveLane() {
    var path = window.location.pathname;
    var links = document.querySelectorAll('.nb-rail-link, .nb-strip-link');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href') || '';
      if (href !== '/' && href.charAt(0) === '/' && path.indexOf(href.replace(/\/$/, '')) === 0) {
        links[i].setAttribute('aria-current', 'true');
        if (links[i].scrollIntoView && links[i].closest('.nb-strip')) {
          links[i].scrollIntoView({ block: 'nearest', inline: 'center' });
        }
      }
    }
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
  function init() { initConsent(); initActiveLane(); initGameReload(); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
