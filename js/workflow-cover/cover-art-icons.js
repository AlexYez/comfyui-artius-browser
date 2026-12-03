// Adapted from Timesaver ComfyUI Launcher, workflow-manager/cover-art-icons.js.

/**
 * Пиктограммы категорий для бейджа обложки: контуры на сетке 24×24, линия
 * без заливки (кроме отмеченных точек). Нарисованы здесь же — без библиотек
 * значков и их лицензий. Текста нет: одна обложка годится для любого языка.
 */

import { f, fade } from './cover-art-draw.js';

/** Контур каждой пиктограммы; `dots` — залитые кружки [x, y, r]. */
const ICONS = Object.freeze({
    image: {
        path: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M3 16l5-5 4 4 3-3 6 6',
        dots: [[15.5, 9.5, 1.6]],
    },
    video: {
        path: 'M5 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M16 10.5l5-3v9l-5-3',
        dots: [],
    },
    audio: {
        path: 'M9 18V6l11-2v12',
        dots: [[6.5, 18, 2.6], [17.5, 16, 2.6]],
    },
    '3d': {
        path: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9',
        dots: [],
    },
    text: {
        path: 'M5 6h14 M12 6v13 M9 19h6',
        dots: [],
    },
    tools: {
        path: 'M4 7h16 M4 12h16 M4 17h16',
        dots: [[9, 7, 2.2], [15, 12, 2.2], [7.5, 17, 2.2]],
    },
    generic: {
        path: 'M12 3l1.9 7.1L21 12l-7.1 1.9L12 21l-1.9-7.1L3 12l7.1-1.9z',
        dots: [],
    },
});

/**
 * Бейдж категории: круг ЦВЕТА КАТЕГОРИИ с тёмной пиктограммой в левом
 * верхнем углу — категорию видно и по значку, и по цвету.
 * @param {string} family семейство (ключ ICONS; неизвестное — generic)
 * @param {{ fill: string, ink: string }} colours заливка круга и линия значка
 * @param {any} ctx контекст рисования (для тени)
 */
function badgeSvg(family, colours, ctx) {
    const icon = ICONS[family] || ICONS.generic;
    const cx = 11.5;
    const cy = 11.5;
    const radius = 7.2;
    const scale = 0.4;
    const shift = (v) => f(v - 12 * scale);
    return `<g data-badge="${ICONS[family] ? family : 'generic'}"><g filter="${ctx.shadow(0.8, 1.4, 0.45)}">`
        + `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${colours.fill}"/>`
        + `<circle cx="${cx}" cy="${cy}" r="${f(radius - 0.3)}" fill="none" stroke="${fade('#FFFFFF', 0.45)}" stroke-width="0.6"/>`
        + `<path d="M${f(cx - radius * 0.72)} ${f(cy - radius * 0.32)} A ${radius} ${radius} 0 0 1 ${f(cx + radius * 0.5)} ${f(cy - radius * 0.62)}" fill="none" stroke="${fade('#FFFFFF', 0.55)}" stroke-width="0.7" stroke-linecap="round"/>`
        + '</g>'
        + `<g transform="translate(${shift(cx)} ${shift(cy)}) scale(${scale})">`
        + `<path d="${icon.path}" fill="none" stroke="${colours.ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`
        + icon.dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${colours.ink}"/>`).join('')
        + '</g></g>';
}

export { ICONS, badgeSvg };
