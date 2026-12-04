/**
 * MY CAREER COMPANY — Engraved illustration library
 * Hand-drawn, banknote / old-campus engraving style. Line work + hatching only.
 * Usage: <div data-engraving="bridge"></div>  — filled on DOMContentLoaded.
 * Every drawing uses currentColor so it inherits brass on felt, ink on paper.
 */
(function () {
  'use strict';

  let uid = 0;

  // Shared hatch patterns (unique per drawing so multiple SVGs can coexist)
  function defs(id) {
    return `
    <defs>
      <pattern id="h1-${id}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" stroke-width="0.9"/>
      </pattern>
      <pattern id="h2-${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
        <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" stroke-width="0.7"/>
      </pattern>
      <pattern id="hx-${id}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" stroke-width="0.8"/>
        <line x1="0" y1="0" x2="4" y2="0" stroke="currentColor" stroke-width="0.8"/>
      </pattern>
      <pattern id="hv-${id}" width="3.2" height="3.2" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="3.2" stroke="currentColor" stroke-width="0.7"/>
      </pattern>
      <pattern id="dots-${id}" width="5" height="5" patternUnits="userSpaceOnUse">
        <circle cx="2.5" cy="2.5" r="0.7" fill="currentColor"/>
      </pattern>
    </defs>`;
  }

  // Engraved horizon / plinth lines under each object — gives the "printed plate" feel
  function plinth(y, w = 300, x = 50) {
    let s = '';
    for (let i = 0; i < 4; i++) {
      const inset = i * 22;
      s += `<line x1="${x + inset}" y1="${y + i * 6}" x2="${x + w - inset}" y2="${y + i * 6}" stroke="currentColor" stroke-width="${1.2 - i * 0.25}" opacity="${1 - i * 0.2}"/>`;
    }
    return s;
  }

  const DRAW = {
    /* Stone arch bridge with the keystone missing — The Readiness Gap */
    bridge(id) {
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
        <path d="M40 300 L40 210 Q40 200 50 200 L350 200 Q360 200 360 210 L360 300"/>
        <path d="M80 300 Q80 225 150 222 L178 222" />
        <path d="M222 222 L250 222 Q320 225 320 300" />
        <path d="M40 200 L40 182 L360 182 L360 200" />
        <rect x="181" y="150" width="38" height="44" transform="rotate(-9 200 172)" />
        <path d="M150 222 L148 200 M120 228 L114 200 M98 244 L84 222 M250 222 L252 200 M280 228 L286 200 M302 244 L316 222"/>
      </g>
      <path d="M80 300 Q80 225 150 222 L178 222 L178 200 L40 200 L40 300 Z" fill="url(#h1-${id})" opacity=".55"/>
      <path d="M222 222 L250 222 Q320 225 320 300 L360 300 L360 200 L222 200 Z" fill="url(#h1-${id})" opacity=".55"/>
      <rect x="181" y="150" width="38" height="44" transform="rotate(-9 200 172)" fill="url(#hx-${id})" opacity=".7"/>
      <g stroke="currentColor" stroke-width="1" opacity=".7">
        <path d="M186 126 l4 -10 M200 120 v-12 M214 126 l-4 -10"/>
      </g>
      <g fill="none" stroke="currentColor" stroke-width="1.1" opacity=".75">
        <path d="M60 330 q30 -8 60 0 t60 0 t60 0 t60 0 t60 0"/>
        <path d="M80 344 q25 -6 50 0 t50 0 t50 0 t50 0 t50 0"/>
      </g>`;
    },

    /* Drafting dividers walking a path — the 6-stage Framework */
    compass(id) {
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
        <circle cx="200" cy="78" r="16"/>
        <circle cx="200" cy="78" r="5"/>
        <path d="M200 62 v-18"/>
        <path d="M190 92 L120 300 M210 92 L280 300"/>
        <path d="M196 94 L131 290 M204 94 L269 290"/>
        <path d="M150 220 L250 220" />
        <path d="M120 300 l-4 16 M280 300 l3 16"/>
      </g>
      <path d="M190 92 L120 300 L131 290 L196 94 Z" fill="url(#h1-${id})"/>
      <path d="M210 92 L280 300 L269 290 L204 94 Z" fill="url(#h2-${id})"/>
      <g fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2 5" opacity=".85">
        <path d="M60 330 Q120 300 116 316 T200 332 T284 316 T344 330"/>
      </g>
      <g fill="currentColor">
        <circle cx="60" cy="330" r="3"/><circle cx="116" cy="316" r="3"/><circle cx="170" cy="328" r="3"/>
        <circle cx="230" cy="328" r="3"/><circle cx="284" cy="316" r="3"/><circle cx="344" cy="330" r="4.5"/>
      </g>`;
    },

    /* Hourglass — the 5-Day Career Clinic */
    hourglass(id) {
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.6">
        <rect x="110" y="50" width="180" height="22" rx="3"/>
        <rect x="110" y="318" width="180" height="22" rx="3"/>
        <path d="M128 72 v246 M272 72 v246" stroke-width="2.4"/>
        <path d="M150 72 C150 150 196 170 196 195 C196 220 150 240 150 318"/>
        <path d="M250 72 C250 150 204 170 204 195 C204 220 250 240 250 318"/>
      </g>
      <path d="M160 110 C175 150 196 168 198 192 L202 192 C204 168 225 150 240 110 Z" fill="url(#hv-${id})"/>
      <path d="M150 318 C160 285 185 268 200 262 C215 268 240 285 250 318 Z" fill="url(#hx-${id})"/>
      <line x1="200" y1="195" x2="200" y2="262" stroke="currentColor" stroke-width="1" stroke-dasharray="1 3"/>
      <rect x="110" y="50" width="180" height="22" rx="3" fill="url(#h1-${id})" opacity=".6"/>
      <rect x="110" y="318" width="180" height="22" rx="3" fill="url(#h1-${id})" opacity=".6"/>
      <g stroke="currentColor" stroke-width="1.2">
        ${[0,1,2,3,4].map(i => `<circle cx="${150 + i * 25}" cy="365" r="5" fill="${i < 4 ? 'currentColor' : 'none'}"/>`).join('')}
      </g>`;
    },

    /* Aneroid barometer — the Career Readiness Score (needle animates to the score) */
    gauge(id) {
      const ticks = [];
      for (let i = 0; i <= 50; i++) {
        const a = (-220 + (i / 50) * 260) * Math.PI / 180;
        const r1 = 128, r2 = i % 5 === 0 ? 112 : 120;
        ticks.push(`<line x1="${200 + r1 * Math.cos(a)}" y1="${200 + r1 * Math.sin(a)}" x2="${200 + r2 * Math.cos(a)}" y2="${200 + r2 * Math.sin(a)}" stroke="currentColor" stroke-width="${i % 5 === 0 ? 1.6 : 0.8}"/>`);
      }
      return `
      <circle cx="200" cy="200" r="160" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="200" cy="200" r="148" fill="none" stroke="currentColor" stroke-width="0.8"/>
      <path d="M200 40 A160 160 0 0 1 360 200 L348 200 A148 148 0 0 0 200 52 Z" fill="url(#h1-${id})" opacity=".6"/>
      <path d="M200 360 A160 160 0 0 1 40 200 L52 200 A148 148 0 0 0 200 348 Z" fill="url(#hx-${id})" opacity=".5"/>
      ${ticks.join('')}
      <path d="M88 286 A140 140 0 0 1 72 246" fill="none" stroke="currentColor" stroke-width="5" opacity=".5"/>
      <g class="eng-needle" style="transform-origin:200px 200px">
        <path d="M200 200 L198 88 L200 76 L202 88 Z" fill="currentColor"/>
        <path d="M200 200 L200 236" stroke="currentColor" stroke-width="3"/>
      </g>
      <circle cx="200" cy="200" r="10" fill="currentColor"/>
      <circle cx="200" cy="200" r="4" fill="none" stroke="currentColor"/>`;
    },

    /* Unrolled map with a dotted route — the Personal Placement Plan */
    map(id) {
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
        <path d="M60 90 L150 70 L250 96 L340 76 L340 300 L250 320 L150 294 L60 314 Z"/>
        <path d="M150 70 V294 M250 96 V320"/>
      </g>
      <path d="M150 70 L250 96 L250 320 L150 294 Z" fill="url(#h1-${id})" opacity=".35"/>
      <path d="M250 96 L340 76 L340 300 L250 320 Z" fill="url(#h2-${id})" opacity=".5"/>
      <g fill="none" stroke="currentColor" stroke-width="0.9" opacity=".7">
        <path d="M70 150 q30 -20 60 0 t40 10" /><path d="M76 168 q30 -18 56 0"/>
        <path d="M270 230 q20 -30 50 -10"/><path d="M276 246 q20 -22 44 -6"/>
      </g>
      <path class="eng-route" d="M84 280 C120 250 110 210 160 200 S230 230 240 180 S290 120 312 120" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 6" stroke-linecap="round"/>
      <circle cx="84" cy="280" r="5" fill="currentColor"/>
      <g stroke="currentColor" stroke-width="1.6" fill="currentColor">
        <line x1="312" y1="120" x2="312" y2="76"/>
        <path d="M312 76 L340 86 L312 96 Z"/>
      </g>
      <g fill="none" stroke="currentColor" stroke-width="1"><circle cx="100" cy="116" r="18"/><path d="M100 94 v44 M78 116 h44"/></g>`;
    },

    /* Open book with a quill — Students */
    book(id) {
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
        <path d="M200 120 C160 96 100 96 56 110 L56 300 C100 286 160 286 200 310 Z"/>
        <path d="M200 120 C240 96 300 96 344 110 L344 300 C300 286 240 286 200 310 Z"/>
        <path d="M56 300 L48 312 C100 300 160 302 200 322 C240 302 300 300 352 312 L344 300"/>
      </g>
      <path d="M200 120 C240 96 300 96 344 110 L344 300 C300 286 240 286 200 310 Z" fill="url(#h1-${id})" opacity=".35"/>
      <g stroke="currentColor" stroke-width="0.9" opacity=".75">
        ${[0,1,2,3,4,5,6,7].map(i => `<path d="M76 ${140 + i * 18} C110 ${132 + i * 18} 150 ${132 + i * 18} 184 ${144 + i * 18}" fill="none"/>`).join('')}
      </g>
      <g fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M232 260 C270 190 320 100 372 50 C350 110 300 190 240 262"/>
        <path d="M240 262 L226 286"/>
      </g>
      <path d="M232 260 C270 190 320 100 372 50 C350 110 300 190 240 262 Z" fill="url(#h2-${id})"/>`;
    },

    /* Classical portico — Institutions */
    portico(id) {
      const cols = [100, 160, 240, 300].map(x => `
        <rect x="${x - 14}" y="160" width="28" height="140" fill="url(#hv-${id})" opacity=".55"/>
        <path d="M${x - 14} 160 V300 M${x + 14} 160 V300" stroke="currentColor" stroke-width="1.5"/>
        <path d="M${x - 20} 152 h40 v8 h-40 Z M${x - 20} 300 h40 v8 h-40 Z" fill="none" stroke="currentColor" stroke-width="1.4"/>`).join('');
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
        <path d="M60 140 L200 70 L340 140 Z"/>
        <path d="M86 132 L200 82 L314 132 Z"/>
        <rect x="60" y="140" width="280" height="12"/>
      </g>
      <path d="M86 132 L200 82 L314 132 Z" fill="url(#h1-${id})" opacity=".45"/>
      <circle cx="200" cy="114" r="10" fill="none" stroke="currentColor" stroke-width="1.2"/>
      ${cols}
      ${plinth(312, 320, 40)}`;
    },

    /* Chess knight — Leadership */
    knight(id) {
      const p = 'M150 300 C150 260 168 240 178 220 C160 214 140 216 124 206 C114 198 118 184 128 178 C150 160 176 126 186 96 C190 84 196 74 206 70 L210 54 L222 70 C262 82 290 130 286 200 C284 240 270 270 266 300 Z';
      return `
      <path d="${p}" fill="url(#h1-${id})" opacity=".4"/>
      <path d="M226 80 C262 100 284 150 282 200 C280 240 270 270 266 300 L230 300 C238 260 250 220 248 180 C246 140 238 104 226 80 Z" fill="url(#hx-${id})" opacity=".8"/>
      <path d="${p}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="196" cy="114" r="5" fill="currentColor"/>
      <path d="M134 186 l10 4" stroke="currentColor" stroke-width="1.4"/>
      <g fill="none" stroke="currentColor" stroke-width="1.6">
        <rect x="130" y="300" width="156" height="16" rx="2"/>
        <rect x="116" y="316" width="184" height="20" rx="2"/>
      </g>
      <rect x="116" y="316" width="184" height="20" rx="2" fill="url(#hv-${id})" opacity=".55"/>`;
    },

    /* Laurel wreath — Experience */
    laurel(id) {
      const leaves = [];
      const R = 112;
      for (let i = 0; i < 10; i++) {
        const t = i / 9;
        [[105 + t * 145, -180], [75 - t * 145, 0]].forEach(([deg, off], side) => {
          const a = deg * Math.PI / 180;
          const rr = R + (i % 2 ? 9 : -9);
          const cx = 200 + rr * Math.cos(a), cy = 196 + rr * Math.sin(a);
          const rot = deg + off + (i % 2 ? (side ? 18 : -18) : (side ? -18 : 18));
          leaves.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot.toFixed(1)})">
            <path d="M0 0 C9 -9 9 -24 0 -34 C-9 -24 -9 -9 0 0 Z" fill="url(#h${i % 2 ? 1 : 2}-${id})" stroke="currentColor" stroke-width="1.3"/>
            <path d="M0 -2 V-30" stroke="currentColor" stroke-width="0.7"/></g>`);
        });
      }
      return `
      <path d="M190 312 A112 112 0 0 1 96 140 M210 312 A112 112 0 0 0 304 140" fill="none" stroke="currentColor" stroke-width="1.6"/>
      ${leaves.join('')}
      <path d="M176 316 L200 306 L224 316 L216 340 L200 330 L184 340 Z" fill="currentColor" opacity=".85"/>
      <path d="M200 150 l11 33 h35 l-28 21 l11 33 l-29 -20 l-29 20 l11 -33 l-28 -21 h35 Z" fill="url(#hx-${id})" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`;
    },

    /* Envelope with wax seal — Contact */
    envelope(id) {
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
        <rect x="60" y="110" width="280" height="190" rx="4"/>
        <path d="M60 114 L200 220 L340 114"/>
        <path d="M60 300 L170 196 M340 300 L230 196"/>
      </g>
      <path d="M60 300 L170 196 L200 220 L230 196 L340 300 Z" fill="url(#h1-${id})" opacity=".4"/>
      <circle cx="200" cy="222" r="30" fill="url(#hx-${id})" stroke="currentColor" stroke-width="1.8"/>
      <circle cx="200" cy="222" r="21" fill="none" stroke="currentColor" stroke-width="1"/>
      <path d="M190 232 C192 216 200 206 212 202 C208 214 204 224 194 234 Z" fill="currentColor"/>
      <path d="M176 248 c-6 10 -2 18 6 22 M224 248 c6 10 2 18 -6 22" fill="none" stroke="currentColor" stroke-width="1.6"/>
      ${plinth(330, 260, 70)}`;
    },

    /* Antique key — Sign in */
    key(id) {
      return `
      <g fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="120" cy="200" r="52"/>
        <circle cx="120" cy="200" r="30"/>
        <path d="M172 192 H330 M172 208 H310"/>
        <path d="M290 208 v26 h14 v-16 h12 v24 h14 V192"/>
      </g>
      <path d="M120 148 A52 52 0 0 1 172 200 L150 200 A30 30 0 0 0 120 170 Z" fill="url(#hx-${id})"/>
      <path d="M120 252 A52 52 0 0 1 68 200 L90 200 A30 30 0 0 0 120 230 Z" fill="url(#h1-${id})"/>
      <rect x="172" y="192" width="158" height="16" fill="url(#hv-${id})" opacity=".6"/>
      <g fill="currentColor">${[0,1,2,3,4,5].map(i => `<circle cx="${120 + 44 * Math.cos(i * Math.PI / 3)}" cy="${200 + 44 * Math.sin(i * Math.PI / 3)}" r="2.6"/>`).join('')}</g>`;
    },

    /* Cue ball rolling off the plate — 404 */
    stray(id) {
      return `
      <circle cx="210" cy="190" r="96" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M210 94 A96 96 0 0 1 306 190 A96 96 0 0 1 210 286 A70 96 0 0 0 210 94 Z" fill="url(#hx-${id})" opacity=".7"/>
      <ellipse cx="176" cy="150" rx="22" ry="14" fill="none" stroke="currentColor" stroke-width="1" transform="rotate(-30 176 150)"/>
      <g stroke="currentColor" stroke-width="1.3" opacity=".8">
        <path d="M60 180 h50 M40 206 h66 M72 232 h40"/>
      </g>
      ${plinth(300, 280, 60)}`;
    },

    /* Pocket for the final CTA — a brass-ringed table pocket */
    pocket(id) {
      return `
      <circle cx="200" cy="200" r="120" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="200" cy="200" r="98" fill="url(#hx-${id})" opacity=".55"/>
      <circle cx="200" cy="200" r="98" fill="none" stroke="currentColor" stroke-width="1"/>
      <circle cx="200" cy="200" r="132" fill="none" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2 4"/>`;
    }
  };

  function render(el) {
    const name = el.getAttribute('data-engraving');
    if (!DRAW[name] || el.dataset.engraved) return;
    const id = 'e' + (uid++);
    el.innerHTML = `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true" focusable="false">${defs(id)}${DRAW[name](id)}</svg>`;
    el.dataset.engraved = '1';
  }

  window.MCCEngrave = { render, names: Object.keys(DRAW) };
  const run = () => document.querySelectorAll('[data-engraving]').forEach(render);
  if (document.readyState !== 'loading') run(); else document.addEventListener('DOMContentLoaded', run);
})();
