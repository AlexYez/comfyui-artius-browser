// Adapted from Timesaver ComfyUI Launcher, workflow-manager/cover-art-draw.js.

/**
 * Примитивы рисования процедурных обложек: генератор случайных чисел от
 * строки, цвет OKLCH → sRGB, вывод чисел в SVG и повторяющиеся элементы
 * (мягкое пятно, градиент, свечение, сглаженный контур).
 *
 * Детерминизм — инвариант всех модулей обложек: ни Math.random, ни Date, ни
 * шрифтов. Числа в SVG округляются до сотых — строка не зависит от тонкостей
 * вывода чисел с плавающей точкой.
 */

/** Сторона координатной сетки обложки (viewBox 0 0 100 100). */
const BOX = 100;

/** FNV-1a по кодовым единицам строки (свёртка из генератора YuE). */
function fnv1a(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

/** Перемешивание битов (финал MurmurHash3): близкие свёртки → далёкие зёрна. */
function _scramble(h) {
    let v = h;
    v ^= v >>> 16;
    v = Math.imul(v, 0x85ebca6b);
    v ^= v >>> 13;
    v = Math.imul(v, 0xc2b2ae35);
    v ^= v >>> 16;
    return v >>> 0;
}

/**
 * xorshift32 от строки. Зерно перемешивается, первые числа отбрасываются:
 * у xorshift первые выходы от похожих зёрен похожи, и «Image Gen A» с
 * «Image Gen B» получали бы одну сцену. Порядок вызовов — часть рисунка:
 * поменял порядок — подними COVER_ART_VERSION (cover-art.js).
 * @param {string} seedText
 */
function createRandom(seedText) {
    let state = _scramble(fnv1a(seedText)) || 1;
    const next = () => {
        let v = state;
        v ^= v << 13;
        v ^= v >>> 17;
        v ^= v << 5;
        state = v >>> 0;
        return state / 4294967296;
    };
    for (let i = 0; i < 8; i += 1) next();
    const range = (min, max) => min + next() * (max - min);
    return {
        next,
        range,
        int: (min, max) => Math.min(max, Math.floor(range(min, max + 1))),
        pick: (list) => list[Math.min(list.length - 1, Math.floor(next() * list.length))],
        chance: (p) => next() < p,
        sign: () => (next() < 0.5 ? -1 : 1),
    };
}

// ---- цвет: OKLCH ↔ sRGB (матрицы Оттосона) ---------------------------------

function _toLinear(c) { return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
function _fromLinear(c) {
    const v = Math.min(1, Math.max(0, c));
    return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** @param {{ l: number, c: number, h: number }} colour */
function oklch({ l, c, h }) {
    const rad = (h * Math.PI) / 180;
    const a = c * Math.cos(rad);
    const b = c * Math.sin(rad);
    const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const ch = (v) => Math.round(_fromLinear(v) * 255).toString(16).padStart(2, '0');
    return ('#' + ch(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S)
        + ch(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S)
        + ch(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S)).toUpperCase();
}

/** Воспринимаемая светлота (OKLab L) готового цвета #RRGGBB. */
function lightnessOf(hex) {
    const n = parseInt(hex.slice(1, 7), 16);
    const r = _toLinear(((n >> 16) & 255) / 255);
    const g = _toLinear(((n >> 8) & 255) / 255);
    const b = _toLinear((n & 255) / 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
}

/** Угол цветового тона в круг 0…360. */
function hue(h) { return ((h % 360) + 360) % 360; }

/** Смесь двух цветов #RRGGBB: t=0 — первый, t=1 — второй. */
function mix(a, b, t) {
    const x = parseInt(a.slice(1, 7), 16);
    const y = parseInt(b.slice(1, 7), 16);
    const k = Math.min(1, Math.max(0, t));
    const ch = (shift) => {
        const v = Math.round(((x >> shift) & 255) * (1 - k) + ((y >> shift) & 255) * k);
        return v.toString(16).padStart(2, '0');
    };
    return ('#' + ch(16) + ch(8) + ch(0)).toUpperCase();
}

// ---- вывод SVG ---------------------------------------------------------------

/** Число в SVG: сотые, без хвостовых нулей. */
function f(value) {
    const rounded = Math.round(value * 100) / 100;
    return String(Object.is(rounded, -0) ? 0 : rounded);
}

/** Цвет с прозрачностью суффиксом #RRGGBBAA. */
function fade(colour, alpha) {
    const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
    return colour.slice(0, 7) + a.toString(16).padStart(2, '0').toUpperCase();
}

function times(n, fn) {
    let out = '';
    for (let i = 0; i < n; i += 1) out += fn(i);
    return out;
}

function around(cx, cy, radius, degrees) {
    const rad = (degrees * Math.PI) / 180;
    return [cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius];
}

/** Точки → `x y x y …` для points/polyline. */
function pts(points) { return points.map(([x, y]) => `${f(x)} ${f(y)}`).join(' '); }

/**
 * Сглаженный контур через точки (Catmull-Rom → кубические Безье).
 * @param {number[][]} points
 * @param {boolean} closed
 */
function smooth(points, closed) {
    const n = points.length;
    if (n < 3) return `M${pts(points)}`;
    const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${f(points[0][0])} ${f(points[0][1])}`;
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i += 1) {
        const p0 = at(i - 1);
        const p1 = at(i);
        const p2 = at(i + 1);
        const p3 = at(i + 2);
        d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)},`
            + ` ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)},`
            + ` ${f(p2[0])} ${f(p2[1])}`;
    }
    return closed ? d + 'Z' : d;
}

/**
 * Неровный замкнутый контур вокруг центра — «органическая» форма.
 * @param {ReturnType<typeof createRandom>} rand
 */
function organic(rand, cx, cy, radius, wobble, count = 9) {
    const points = [];
    const turn = rand.range(0, 360);
    for (let i = 0; i < count; i += 1) {
        points.push(around(cx, cy, radius * (1 + rand.range(-wobble, wobble)), turn + (360 / count) * i));
    }
    return smooth(points, true);
}

/**
 * Контекст рисования одной обложки: общие defs, уникальные id, генератор и
 * палитра. id несут приставку обложки — в одном документе их может быть много.
 * @param {string} prefix
 * @param {ReturnType<typeof createRandom>} rand
 * @param {any} palette
 */
function createContext(prefix, rand, palette) {
    let n = 0;
    const defs = [];
    const filters = new Map();
    const ctx = {
        defs,
        rand,
        palette,
        id: () => `${prefix}-${n++}`,
        /** Радиальный градиент от цвета к прозрачному. */
        radial(colour, alpha = 0.85, middle = 0.45) {
            const id = ctx.id();
            defs.push(`<radialGradient id="${id}"><stop offset="0%" stop-color="${fade(colour, alpha)}"/>`
                + `<stop offset="50%" stop-color="${fade(colour, alpha * middle)}"/>`
                + `<stop offset="100%" stop-color="${fade(colour, 0)}"/></radialGradient>`);
            return `url(#${id})`;
        },
        /** Линейный градиент по точкам [доля, цвет, прозрачность]. */
        linear(stops, x1, y1, x2, y2) {
            const id = ctx.id();
            defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}">`
                + stops.map(([at, colour, alpha]) => `<stop offset="${f(at * 100)}%" stop-color="${fade(colour, alpha == null ? 1 : alpha)}"/>`).join('')
                + '</linearGradient>');
            return `url(#${id})`;
        },
        /** Фильтр по имени-рецепту: один на документ для одинаковых параметров. */
        filter(key, body) {
            if (filters.has(key)) return filters.get(key);
            const id = ctx.id();
            defs.push(`<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">${body}</filter>`);
            filters.set(key, `url(#${id})`);
            return filters.get(key);
        },
        /** Свечение: размытая копия под оригиналом. */
        glow(radius = 2.4) {
            return ctx.filter(`glow-${radius}`, `<feGaussianBlur stdDeviation="${f(radius)}" result="b"/>`
                + '<feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>');
        },
        /** Размытие целиком — для атмосферы и дальних планов. */
        blur(radius) {
            return ctx.filter(`blur-${radius}`, `<feGaussianBlur stdDeviation="${f(radius)}"/>`);
        },
        /** Мягкая тень под формой. */
        shadow(dy = 1.6, radius = 2.2, alpha = 0.55) {
            return ctx.filter(`shadow-${dy}-${radius}-${alpha}`,
                `<feDropShadow dx="0" dy="${f(dy)}" stdDeviation="${f(radius)}" flood-color="#000000" flood-opacity="${f(alpha)}"/>`);
        },
        /** «Жидкое» искажение формы шумом: seed — из генератора обложки. */
        warp(scale, frequency) {
            const seed = rand.int(1, 9999);
            return ctx.filter(`warp-${scale}-${frequency}-${seed}`,
                `<feTurbulence type="fractalNoise" baseFrequency="${f(frequency)}" numOctaves="2" seed="${seed}" result="n"/>`
                + `<feDisplacementMap in="SourceGraphic" in2="n" scale="${f(scale)}" xChannelSelector="R" yChannelSelector="G"/>`);
        },
    };
    return ctx;
}

/** Мягкое круглое пятно. */
function blob(ctx, colour, x, y, radius, alpha = 0.85, middle = 0.45) {
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(radius)}" fill="${ctx.radial(colour, alpha, middle)}"/>`;
}

export {
    BOX, fnv1a, createRandom, oklch, lightnessOf, hue, mix,
    f, fade, times, around, pts, smooth, organic, createContext, blob,
};
