import { sfx } from '../audio/audio';
import { input, type Action } from '../engine/input';
import { icon } from './icons';

export const $ = (id: string) => document.getElementById(id)!;

let overlayKeys: ((a: Action) => void) | null = null;
input.onAction((a) => { if (overlayKeys) overlayKeys(a); });

export function overlayOpen() { return !$('overlay').classList.contains('hidden'); }

export function showOverlay(html: string, onKey?: (a: Action) => void) {
  const o = $('overlay');
  o.innerHTML = html;
  o.classList.remove('hidden');
  overlayKeys = onKey ?? null;
  return o;
}

export function hideOverlay() {
  const o = $('overlay');
  o.classList.add('hidden');
  o.innerHTML = '';
  overlayKeys = null;
  input.pressed.clear();
}

export function bind(root: HTMLElement, sel: string, fn: (el: HTMLElement, ev: Event) => void) {
  root.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener('click', (ev) => { sfx.ui(); fn(el, ev); }));
}

let toastTimer = 0;
export function toast(text: string, sub = '', ms = 1800) {
  const t = $('toast');
  t.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('on'), ms);
}

export function prompt(text: string | null) {
  const p = $('prompt');
  if (!text) { p.classList.add('hidden'); return; }
  if (p.dataset.t !== text) { p.innerHTML = text; p.dataset.t = text; }
  p.className = 'paper';
}

export function fadeTo(cb: () => void) {
  const f = $('fade');
  f.classList.add('on');
  setTimeout(() => {
    cb();
    setTimeout(() => f.classList.remove('on'), 80);
  }, 360);
}

export interface CardOpt { id: string; tag: string; name: string; desc: string; icon: string; lv: number; max: number; isNew?: boolean; evo?: boolean }

/** Seviye / sandık kartları. Seçilen kartın indeksini döndürür. */
export function showCards(title: string, sub: string, cards: CardOpt[], rerolls: number, onPick: (i: number) => void, onReroll: () => void) {
  const html = `
    <div>
      <div class="cards-head"><h2>${title}</h2><p>${sub}</p></div>
      <div class="cards">
        ${cards.map((c, i) => `
          <div class="card paper ${c.isNew ? 'mut-new' : ''}" data-i="${i}">
            <span class="k key">${i + 1}</span>
            ${c.evo ? '<span class="seal evo">EVRİM</span>' : ''}
            <div class="tag">${c.tag}</div>
            <div class="ic">${icon(c.icon)}</div>
            <h3>${c.name}</h3>
            ${c.max > 1 ? `<div class="lvl">${Array.from({ length: c.max }, (_, k) => `<i class="${k < c.lv - 1 ? 'on' : k === c.lv - 1 ? 'new' : ''}"></i>`).join('')}</div>` : ''}
            <p>${c.desc}</p>
          </div>`).join('')}
      </div>
      <div class="cards-foot">
        <button class="btn" id="reroll" ${rerolls > 0 ? '' : 'disabled'}>Yenile <span class="k">R</span> · ${rerolls}</button>
      </div>
    </div>`;
  let picked = false;
  const pick = (i: number) => {
    if (picked || i < 0 || i >= cards.length) return;
    picked = true;
    sfx.paper();
    hideOverlay();
    onPick(i);
  };
  const o = showOverlay(html, (a) => {
    if (a === 'one') pick(0); else if (a === 'two') pick(1); else if (a === 'three') pick(2);
    else if (a === 'reroll' && rerolls > 0) { hideOverlay(); onReroll(); }
  });
  o.querySelectorAll<HTMLElement>('.card').forEach((el) => el.addEventListener('click', () => pick(+el.dataset.i!)));
  bind(o, '#reroll', () => { if (rerolls > 0) { hideOverlay(); onReroll(); } });
  sfx.paper();
}

/** Hikâye kartı: satır satır, tıklayınca ilerler. */
export function showStory(who: string, lines: string[], onDone: () => void) {
  let i = 0;
  const render = () => {
    const o = showOverlay(`
      <div class="paper story panel">
        <div class="who">${who}</div>
        <p>${lines[i]}</p>
        <div class="row"><span style="color:var(--ink-soft)">${i + 1} / ${lines.length}</span><span class="spacer"></span>
        <button class="btn ${i === lines.length - 1 ? 'primary' : ''}" id="next">${i === lines.length - 1 ? 'Tamam' : 'Devam'} <span class="k">E</span></button></div>
      </div>`, (a) => { if (a === 'use' || a === 'dash') next(); });
    bind(o, '#next', next);
  };
  const next = () => {
    sfx.paper();
    i++;
    if (i >= lines.length) { hideOverlay(); onDone(); } else render();
  };
  render();
}
