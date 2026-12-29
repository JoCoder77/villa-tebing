// The character editor, used on the join screen and in the in-game Style panel.
import { OPTIONS, COLORS } from './looks.js';
const TABS = {
  Body: [['skin', 'Skin'], ['body', 'Build'], ['beard', 'Facial hair']],
  Hair: [['hair', 'Hairstyle'], ['hairColor', 'Hair colour']],
  Outfit: [['top', 'Top'], ['topColor', 'Top colour'], ['bottom', 'Bottoms'], ['bottomColor', 'Bottoms colour'], ['shoes', 'Shoes'], ['shoeColor', 'Shoe colour']],
  Extras: [['hat', 'Headwear'], ['hatColor', 'Headwear colour'], ['eyewear', 'Eyewear'], ['chain', 'Necklace']],
};

export function styleEditor(tabs, box, get, set, start = 'Hair') {
  let tab = start;
  const draw = () => {
    const look = get(), scroll = box.scrollTop;
    tabs.replaceChildren(...Object.keys(TABS).map((name) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = name; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', name === tab);
      b.onclick = () => { tab = name; box.scrollTop = 0; draw(); };
      return b;
    }));
    box.replaceChildren(...TABS[tab].map(([key, label]) => {
      const sec = document.createElement('section'), h = document.createElement('h3'), list = document.createElement('div');
      sec.className = 'opt'; h.textContent = label;
      const pick = (v) => { set({ ...get(), [key]: v }); draw(); };
      if (COLORS[key]) {
        list.className = 'swatches';
        COLORS[key].forEach((c, i) => {
          const b = document.createElement('button');
          b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', `${label} ${i + 1}`); b.setAttribute('aria-pressed', look[key] === c); b.onclick = () => pick(c);
          list.append(b);
        });
        const l = document.createElement('label'), input = document.createElement('input');
        l.title = 'Any colour'; input.type = 'color'; input.value = look[key]; input.setAttribute('aria-label', `${label}: any colour`);
        input.oninput = () => set({ ...get(), [key]: input.value }); input.onchange = draw;
        if (!COLORS[key].includes(look[key])) l.setAttribute('aria-pressed', 'true');
        l.append(input); list.append(l);
      } else {
        list.className = 'chips';
        for (const [v, name] of Object.entries(OPTIONS[key])) {
          const b = document.createElement('button');
          b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', look[key] === v); b.onclick = () => pick(v);
          list.append(b);
        }
      }
      sec.append(h, list);
      return sec;
    }));
    box.scrollTop = scroll;
  };
  draw();
  return draw;
}
