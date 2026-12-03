import { setVolumes } from '../audio/audio';
import { persist, save } from './save';

export function settingsHtml() {
  const s = save.settings;
  return `
    <label class="slider">Müzik <input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-set="music"></label>
    <label class="slider">Efekt <input type="range" min="0" max="100" value="${Math.round(s.sfx * 100)}" data-set="sfx"></label>
    <label class="slider"><input type="checkbox" ${s.shake ? 'checked' : ''} data-set="shake" style="flex:0"> Ekran sarsıntısı</label>`;
}

export function bindSettings(root: HTMLElement) {
  root.querySelectorAll<HTMLInputElement>('[data-set]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.dataset.set!;
      if (k === 'shake') save.settings.shake = el.checked;
      else (save.settings as any)[k] = +el.value / 100;
      setVolumes(save.settings.music, save.settings.sfx);
      persist();
    });
  });
}
