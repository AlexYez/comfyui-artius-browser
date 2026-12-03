// Adapted from Timesaver ComfyUI Launcher, workflow-manager/cover-art.js.

/**
 * Процедурная обложка workflow: (имя, категория) → SVG. Одна и та же пара
 * даёт одну и ту же разметку. Браузер рисует её в видимых карточках.
 *
 * Обложка собирается из четырёх уровней:
 *   • семейство — из категории (папки): изображения, видео, аудио, 3D, текст,
 *     инструменты; задаёт цветовую гамму, фоновую фактуру, набор сцен и
 *     пиктограмму бейджа;
 *   • мотив — из СЛОВ имени: «Upscaler» → пиксели становятся гладкими,
 *     «Mask» → силуэт с выделением и т. д. Нет слова — сцена семейства;
 *   • вариация — генератор от пары «категория/имя»: раскладка и палитра;
 *   • отделка — виньетка, блик, бейдж категории и название файла.
 *
 * Идея генератора — из проекта YuE (FNV-1a → xorshift32, цвета в OKLCH).
 * Из текста на обложке — только имя файла (оно одно на все языки); категорию
 * показывают цвет и пиктограмма, а не слово (решения владельца).
 */

import {
    BOX, fnv1a, createRandom, oklch, lightnessOf, hue, mix, f, fade, createContext, blob,
} from './cover-art-draw.js';
import { TEXTURES, SCENES } from './cover-art-scenes.js';
import { MOTIFS } from './cover-art-motifs.js';
import { badgeSvg } from './cover-art-icons.js';
import { getOrCreateWorkflowCover } from './cover-storage.js';

/** Семейства и их слова-категории (папки) на английском и русском. */
const FAMILY_WORDS = Object.freeze({
    image: ['images', 'image', 'img', 'imgs', 'photo', 'photos', 'picture', 'pictures', 'pic', 'pics', 'art',
        'изображения', 'изображение', 'картинки', 'картинка', 'фото', 'графика'],
    video: ['video', 'videos', 'vid', 'movie', 'movies', 'animation', 'animations', 'anim', 'clip', 'clips',
        'видео', 'анимация', 'ролики'],
    audio: ['audio', 'sound', 'sounds', 'music', 'voice', 'voices', 'speech', 'tts', 'sfx',
        'аудио', 'звук', 'музыка', 'голос'],
    '3d': ['3d', 'mesh', 'meshes', '3д'],
    text: ['text', 'texts', 'llm', 'prompt', 'prompts', 'chat', 'caption', 'captions', 'текст', 'промпты'],
    tools: ['tools', 'tool', 'utils', 'util', 'utility', 'utilities', 'misc', 'helpers', 'service',
        'инструменты', 'утилиты', 'разное', 'сервис'],
});

/**
 * Цвет категории — тон OKLCH: по нему категорию узнают раньше, чем по
 * рисунку. Тона разнесены по кругу через ~60°, разброс внутри категории
 * мал (HUE_SPREAD), чтобы соседние категории не путались (решение владельца).
 */
const FAMILY_HUE = Object.freeze({
    image: 42, tools: 100, text: 148, audio: 200, '3d': 262, video: 322,
});
const HUE_SPREAD = 10;

/**
 * Мотивы по словам имени, в порядке ПРИОРИТЕТА: первое совпадение решает.
 * `exact` — слово целиком, `stems` — начало слова (ловит формы: masks,
 * upscaler, маски). Порядок важен: «Face Swap» — обмен, а не просто лицо;
 * «Image Edit HR» — правка, а не апскейл.
 */
const MOTIF_RULES = Object.freeze([
    { motif: 'qr', exact: ['qr', 'qrcode'], stems: [] },
    { motif: 'cutout', exact: ['bg', 'nobg', 'rembg'], stems: ['background', 'cutout', 'фон'] },
    { motif: 'mask', exact: ['sam', 'sam2'], stems: ['mask', 'matte', 'segment', 'маск', 'сегмент'] },
    { motif: 'depth', exact: ['normal', 'normals'], stems: ['depth', 'глубин'] },
    { motif: 'outpaint', exact: [], stems: ['outpaint', 'uncrop', 'дорисов', 'расшир'] },
    { motif: 'inpaint', exact: ['lama', 'fill'], stems: ['inpaint', 'cleanup', 'eras', 'ретуш'] },
    { motif: 'swap', exact: [], stems: ['swap', 'замен'] },
    { motif: 'face', exact: [], stems: ['face', 'portrait', 'лиц', 'портрет'] },
    { motif: 'multiview', exact: ['views'], stems: ['multiview', 'turnaround', 'ракурс'] },
    { motif: 'stems', exact: [], stems: ['separat', 'stem', 'vocal', 'разделен', 'вокал'] },
    { motif: 'voice', exact: ['tts'], stems: ['voice', 'speech', 'голос', 'озвуч'] },
    { motif: 'music', exact: [], stems: ['music', 'song', 'melod', 'музык', 'песн'] },
    { motif: 'sfx', exact: [], stems: ['sfx', 'foley', 'sound', 'звук'] },
    { motif: 'restore', exact: [], stems: ['restor', 'colori', 'реставр', 'восстан', 'раскрас'] },
    { motif: 'restyle', exact: [], stems: ['edit', 'styl', 'редакт', 'стил'] },
    { motif: 'upscale', exact: ['hr', 'sr', '2k', '4k', '8k', 'x2', 'x4'], stems: ['upscal', 'seedvr', 'superres', 'апскейл', 'увелич'] },
    { motif: 'models', exact: ['lora', 'loras'], stems: ['model', 'checkpoint', 'модел'] },
]);

/**
 * Характер палитры: светлота и насыщенность подложки и основных цветов.
 * Повтор в списке — вес при выборе. Фон всегда тёмный: обложки стоят рядом
 * в тёмных интерфейсах лаунчера и ComfyUI, а бейдж читается одинаково.
 */
const MOODS = Object.freeze({
    vivid: { back: 0.18, backC: 0.035, light: [0.64, 0.8], chroma: [0.15, 0.22], accent: 0.15 },
    dusk: { back: 0.2, backC: 0.03, light: [0.6, 0.76], chroma: [0.12, 0.17], accent: 0.13 },
    noir: { back: 0.13, backC: 0.025, light: [0.56, 0.86], chroma: [0.11, 0.16], accent: 0.16 },
    electric: { back: 0.15, backC: 0.045, light: [0.7, 0.86], chroma: [0.19, 0.27], accent: 0.2 },
});
const MOOD_DRAW = Object.freeze(['vivid', 'vivid', 'vivid', 'dusk', 'dusk', 'noir', 'noir', 'electric', 'electric']);

/** Наименьшая разница светлоты с подложкой, при которой рисунок виден. */
const SPREAD = 0.26;

function _norm(text) { return String(text == null ? '' : text).normalize('NFC').trim(); }

/** Имя без `.json`, Unicode в NFC («й» одной и двумя точками — одно имя). */
function _name(name) { return _norm(name).replace(/\.json$/i, '').trim(); }

/** Категория: NFC, нижний регистр — папки «Video» и «video» одно и то же. */
function _category(category) { return _norm(category).toLowerCase(); }

/**
 * Ключ обложки: из чего она строится. `/` в имени папки невозможен — это
 * надёжный разделитель.
 * @param {{ name: string, category?: string }} input
 */
function coverKey(input) {
    return `${_category(input && input.category)}/${_name(input && input.name)}`;
}

/** Слова строки: границы — не-буквы и переход «строчная → Прописная». */
function nameWords(text) {
    return _name(text)
        .replace(/([a-zа-яё])([A-ZА-ЯЁ])/gu, '$1 $2')
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean);
}

/**
 * Семейство категории. Сначала категория целиком, потом её слова
 * («Image Tools» → image); не узнали — generic.
 * @param {string} [category]
 */
function categoryFamily(category) {
    const whole = _category(category);
    if (!whole) return 'generic';
    const words = [whole, ...nameWords(whole)];
    for (const word of words) {
        for (const family of Object.keys(FAMILY_WORDS)) {
            if (FAMILY_WORDS[family].includes(word)) return family;
        }
    }
    return 'generic';
}

/**
 * Мотив по словам имени или null.
 * @param {string} name
 */
function nameMotif(name) {
    const words = nameWords(name);
    for (const rule of MOTIF_RULES) {
        if (words.some((w) => rule.exact.includes(w) || rule.stems.some((s) => w.startsWith(s)))) return rule.motif;
    }
    return null;
}

/** Цвет, отодвинутый по светлоте от подложки, если с ней сливается. */
function _separated(colour, backLightness) {
    let current = colour;
    for (let step = 0; step < 8; step += 1) {
        const hex = oklch(current);
        if (lightnessOf(hex) - backLightness >= SPREAD) return hex;
        current = { l: Math.min(0.97, current.l + 0.06), c: current.c, h: current.h };
    }
    return oklch(current);
}

/**
 * Тон категории: у семейства — свой; у незнакомой папки — постоянный из её
 * имени (та же папка — тот же цвет); без папки — любой.
 * @returns {{ centre: number, spread: number }}
 */
function _categoryHue(family, category) {
    if (FAMILY_HUE[family] != null) return { centre: FAMILY_HUE[family], spread: HUE_SPREAD };
    if (category) return { centre: fnv1a(category) % 360, spread: HUE_SPREAD };
    return { centre: 0, spread: 180 };
}

/**
 * Палитра: три основных цвета РЯДОМ с тоном категории (обложки категории
 * узнаются по цвету), подложка того же тона, акцент — постоянный сдвиг от
 * тона категории (одинаковый у всех её обложек), светлый «блик» и тень.
 */
function _palette(rand, family, category) {
    const mood = MOODS[rand.pick(MOOD_DRAW)];
    const { centre, spread } = _categoryHue(family, category);
    const h0 = hue(centre + rand.range(-spread, spread));
    const turn = rand.sign();
    const h1 = hue(h0 + turn * rand.range(12, 22));
    const h2 = hue(h0 - turn * rand.range(8, 18));
    // Акцент — соседний тон той же категории, а не противоположный: иначе
    // у оранжевых «изображений» акцент бирюзовый — цвет «аудио».
    const accentHue = hue(centre + 32);
    const back = oklch({ l: mood.back + rand.range(-0.02, 0.02), c: mood.backC, h: hue(h0 + rand.range(-8, 8)) });
    const back2 = oklch({ l: mood.back + 0.1, c: mood.backC + 0.02, h: h1 });
    const backLightness = lightnessOf(back);
    const tone = (h) => _separated({
        l: rand.range(mood.light[0], mood.light[1]),
        c: rand.range(mood.chroma[0], mood.chroma[1]),
        h,
    }, backLightness);
    return {
        mood: Object.keys(MOODS).find((k) => MOODS[k] === mood),
        hue: h0,
        // Цвет бейджа — тон категории без разброса: у всех её обложек один.
        badge: oklch({ l: 0.74, c: 0.15, h: centre }),
        back, back2,
        c: [tone(h0), tone(h1), tone(h2)],
        accent: _separated({ l: 0.85, c: mood.accent, h: accentHue }, backLightness),
        light: oklch({ l: 0.96, c: 0.025, h: h0 }),
        shade: oklch({ l: 0.12, c: 0.03, h: h0 }),
    };
}

/**
 * Рецепт и генератор, готовый рисовать (его состояние — продолжение рецепта).
 * @param {{ name: string, category?: string }} input
 */
function _prepare(input) {
    const key = coverKey(input);
    const category = _category(input && input.category);
    const rand = createRandom(key);
    const family = categoryFamily(category);
    const motif = nameMotif(input && input.name);
    const palette = _palette(rand, family, category);
    const scenes = Object.keys(SCENES[family]);
    const scene = motif ? null : rand.pick(scenes);
    return { recipe: { key, family, motif, scene, mood: palette.mood, palette, hasCategory: !!category }, rand };
}

/** Текст для SVG: экранируются символы разметки (имя файла — ввод пользователя). */
function _escapeXml(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));
}

/** Средняя ширина символа в долях кегля (полужирный системный шрифт). */
const CHAR_WIDTH = 0.56;
const TITLE_WIDTH = 86;

/**
 * Разбивка названия на 1–2 строки под ширину подложки. Ширину шрифта SVG
 * не измеряет, поэтому оценка по средней ширине символа; не влезло в две
 * строки даже мелким кеглем — хвост с многоточием.
 * @returns {{ lines: string[], size: number }}
 */
function _titleLines(title) {
    const fits = (text, size) => text.length * CHAR_WIDTH * size <= TITLE_WIDTH;
    for (const size of [8.8, 7.6]) {
        if (fits(title, size)) return { lines: [title], size };
        const words = title.split(/\s+/);
        for (let cut = words.length - 1; cut > 0; cut -= 1) {
            const first = words.slice(0, cut).join(' ');
            const second = words.slice(cut).join(' ');
            if (fits(first, size) && fits(second, size)) return { lines: [first, second], size };
        }
    }
    const size = 7.6;
    const max = Math.floor(TITLE_WIDTH / (CHAR_WIDTH * size));
    const words = title.split(/\s+/);
    let first = '';
    while (words.length && fits(first ? `${first} ${words[0]}` : words[0], size)) first = first ? `${first} ${words.shift()}` : words.shift();
    if (!first) first = title.slice(0, max);
    const rest = title.slice(first.length).trim();
    return { lines: [first, rest.length > max ? rest.slice(0, max - 1).trimEnd() + '…' : rest], size };
}

/** Подложка под названием. Фиксированные цвета не зависят от темы приложения. */
function _titleSvg(P, title) {
    const { lines, size } = _titleLines(title);
    const lineHeight = size * 1.18;
    const height = 7 + lines.length * lineHeight;
    const top = BOX - height;
    const ink = mix('#FFFFFF', P.c[0], 0.14);
    const centred = lines.length > 1;
    const text = lines.map((line, i) => `<tspan x="${centred ? BOX / 2 : 6}" y="${f(top + 4.6 + size * 0.86 + i * lineHeight)}">${_escapeXml(line)}</tspan>`).join('');
    return `<rect x="0" y="${f(top)}" width="${BOX}" height="${f(height)}" fill="${fade(mix(P.shade, P.c[0], 0.16), 0.88)}"/>`
        + `<rect x="0" y="${f(top)}" width="${BOX}" height="0.45" fill="${fade(P.badge, 0.75)}"/>`
        + `<text font-family="'Segoe UI Semibold','Segoe UI',system-ui,sans-serif" font-weight="600" font-size="${f(size)}" fill="${ink}" text-anchor="${centred ? 'middle' : 'start'}">${text}</text>`;
}

function coverSvg(input) {
    const size = 256;
    const { recipe, rand } = _prepare(input);
    const P = recipe.palette;
    const ctx = createContext('c' + fnv1a(recipe.key).toString(36), rand, P);

    const background = `<rect x="0" y="0" width="${BOX}" height="${BOX}" fill="${ctx.linear([[0, P.back2], [1, P.back]], 0, 0, BOX, BOX)}"/>`
        + blob(ctx, P.c[0], rand.range(10, 90), rand.range(10, 60), rand.range(45, 70), 0.32)
        + blob(ctx, P.c[1], rand.range(10, 90), rand.range(50, 95), rand.range(35, 55), 0.2);
    const texture = TEXTURES[recipe.family](ctx);
    const art = recipe.motif ? MOTIFS[recipe.motif](ctx, recipe.family) : SCENES[recipe.family][recipe.scene](ctx);

    const vignette = ctx.id();
    ctx.defs.push(`<radialGradient id="${vignette}" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="#00000000"/><stop offset="100%" stop-color="#00000073"/></radialGradient>`);
    const sheen = ctx.linear([[0, '#FFFFFF', 0.1], [0.45, '#FFFFFF', 0]], 0, 0, BOX * 0.7, BOX * 0.7);
    const badge = recipe.hasCategory ? badgeSvg(recipe.family, { fill: P.badge, ink: P.shade }, ctx) : '';
    const title = _titleSvg(P, _name(input && input.name));

    return `<svg preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}" width="${size}" height="${size}" `
        + `data-family="${recipe.family}" data-motif="${recipe.motif || ''}" data-scene="${recipe.scene || ''}">`
        + `<defs>${ctx.defs.join('')}</defs>`
        + background + texture + art
        + `<rect x="0" y="0" width="${BOX}" height="${BOX}" fill="${sheen}"/>`
        + `<rect x="0" y="0" width="${BOX}" height="${BOX}" fill="url(#${vignette})"/>`
        + title
        + badge
        + '</svg>';
}

// Retain the artwork cached by 1.20.15 and adapt its framing only for display.
const legacyCoverFrame = /<rect x="0" y="0" width="100" height="100" fill="none" stroke="#[0-9a-f]{8}" stroke-width="1\.6"\/>/i;
const coverPreviewCache = new Map();
const coverPreviewPending = new Map();
const coverPreviewLimit = 192;

export async function tsWorkflowCoverURL(item) {
    const name = String(item.filename || '').normalize('NFC');
    const cached = coverPreviewCache.get(name);
    if (cached) return cached;

    let pending = coverPreviewPending.get(name);
    if (!pending) {
        // A folder provides the palette only when a cover is first made.
        // Only the filename identifies the stored artwork after that.
        let generatedSVG;
        const create = () => {
            if (generatedSVG) return generatedSVG;
            const folders = String(item.folder_path || '').split('/').filter(Boolean);
            const family = categoryFamily(name);
            const category = folders.findLast((folder) => categoryFamily(folder) !== 'generic')
                || (family !== 'generic' ? family : folders.at(-1));
            generatedSVG = coverSvg({ name, category }).toWellFormed();
            return generatedSVG;
        };
        pending = getOrCreateWorkflowCover(name, create).catch(() => create()).then((svg) => {
            const artwork = svg.startsWith('<svg preserveAspectRatio="none" ')
                ? svg
                : svg.replace('<svg ', '<svg preserveAspectRatio="none" ').replace(legacyCoverFrame, '');
            const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(artwork);
            coverPreviewCache.set(name, url);
            if (coverPreviewCache.size > coverPreviewLimit) {
                coverPreviewCache.delete(coverPreviewCache.keys().next().value);
            }
            return url;
        }).finally(() => coverPreviewPending.delete(name));
        coverPreviewPending.set(name, pending);
    }
    return pending;
}
