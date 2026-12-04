/**
 * Product bridge: wayfinding strip for Resume Fit Score™ and Get Referred™.
 * Inserts a breadcrumb back to the main site and a switcher between the two tools.
 * Also makes the in-app logo return to the home page in the same tab.
 */
(function () {
  'use strict';
  function run() {
    if (document.querySelector('.mcc-bridge')) return;
    var p = location.pathname.toLowerCase();
    var isRfs = p.indexOf('/resumefitscore') === 0 || p.indexOf('/career-clinic-resume-checker') === 0;
    var current = isRfs ? 'Resume Fit Score™' : 'Get Referred™';
    var bar = document.createElement('nav');
    bar.className = 'mcc-bridge';
    bar.setAttribute('aria-label', 'Breadcrumb');
    bar.innerHTML =
      '<div class="mcc-bridge-crumbs">' +
        '<a href="/" class="mcc-bridge-mark"><i><img src="/assets/brand-emblem-sm.webp" alt="" decoding="async"></i>My Career Company</a><span class="sep" aria-hidden="true"></span>' +
        '<span class="hide-sm">Tools</span><span class="sep" aria-hidden="true"></span>' +
        '<span aria-current="page">' + current + '</span>' +
      '</div>' +
      '<div class="mcc-bridge-switch">' +
        '<a href="/ResumeFitScore"' + (isRfs ? ' aria-current="page"' : '') + '>Resume Fit Score™</a>' +
        '<a href="/getreferred"' + (!isRfs ? ' aria-current="page"' : '') + '>Get Referred™</a>' +
      '</div>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add('has-mcc-bridge');
    var logo = document.querySelector('.logo-anchor');
    if (logo) { logo.setAttribute('href', '/'); logo.removeAttribute('target'); logo.removeAttribute('rel'); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
