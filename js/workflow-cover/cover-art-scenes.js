// Adapted from Timesaver ComfyUI Launcher, workflow-manager/cover-art-scenes.js.

/**
 * Сцены семейств: что рисуется на обложке, когда в имени workflow нет слова
 * с особым мотивом (см. cover-art-motifs.js). У каждого семейства свой набор
 * сцен и своя фоновая фактура — категорию видно с первого взгляда, а сцену
 * внутри набора выбирает имя.
 *
 * Сцена — функция (ctx) → SVG-разметка поверх фона. Палитра — ctx.palette,
 * случайность — ctx.rand (порядок вызовов — часть рисунка).
 *
 * Здесь же общие заготовки, нужные и мотивам: «картинка»-пейзаж (с точным
 * цветом в любой точке — для пиксельной половины апскейла) и многогранник.
 */

import {
    BOX, f, fade, mix, times, around, pts, smooth, organic, blob,
} from './cover-art-draw.js';

// ---- заготовка: картинка-пейзаж ---------------------------------------------

/**
 * Параметры пейзажа в долях кадра (0…1): горизонт, солнце, гребни.
 * @param {any} ctx
 */
function pictureModel(ctx) {
    const r = ctx.rand;
    const P = ctx.palette;
    const horizon = r.range(0.5, 0.66);
    return {
        horizon,
        sun: { x: r.range(0.25, 0.75), y: horizon - r.range(0.12, 0.28), r: r.range(0.09, 0.15) },
        waves: [r.range(4, 9), r.range(0, 6), r.range(10, 18), r.range(0, 6), r.range(0.05, 0.11)],
        near: [r.range(3, 7), r.range(0, 6), r.range(0.1, 0.16)],
        colours: {
            skyTop: mix(P.back2, P.c[1], 0.45),
            skyLow: mix(P.c[0], P.light, 0.15),
            sun: mix(P.light, P.c[0], 0.2),
            far: mix(P.c[1], P.back, 0.35),
            near: mix(P.c[2], P.shade, 0.5),
        },
    };
}

function _ridge(m, u) {
    const [f1, p1, f2, p2, amp] = m.waves;
    return m.horizon + amp * (Math.sin(u * f1 + p1) * 0.6 + Math.sin(u * f2 + p2) * 0.4) - amp * 0.4;
}
function _near(m, u) {
    const [f1, p1, lift] = m.near;
    return 1 - lift + Math.sin(u * f1 + p1) * 0.04;
}

/** Цвет картинки в точке (u, v) — для пиксельной мозаики. */
function pictureColourAt(m, u, v) {
    const c = m.colours;
    const dx = u - m.sun.x;
    const dy = v - m.sun.y;
    if (v > _near(m, u)) return c.near;
    if (v > _ridge(m, u)) return mix(c.far, c.near, (v - m.horizon) * 1.5);
    if (dx * dx + dy * dy < m.sun.r * m.sun.r) return c.sun;
    return mix(c.skyTop, c.skyLow, Math.min(1, v / m.horizon));
}

/** Пейзаж в прямоугольнике (x, y, w, h), обрезанный по скруглённой рамке. */
function pictureSvg(ctx, m, x, y, w, h, radius = 3) {
    const c = m.colours;
    const clip = ctx.id();
    ctx.defs.push(`<clipPath id="${clip}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(radius)}"/></clipPath>`);
    const line = (fn, steps = 24) => times(steps + 1, (i) => {
        const u = i / steps;
        return `${i === 0 ? 'M' : ' L'}${f(x + u * w)} ${f(y + fn(u) * h)}`;
    });
    const sx = x + m.sun.x * w;
    const sy = y + m.sun.y * h;
    return `<g clip-path="url(#${clip})">`
        + `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${ctx.linear([[0, c.skyTop], [1, c.skyLow]], 0, y, 0, y + m.horizon * h)}"/>`
        + `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(m.sun.r * w * 2.6)}" fill="${ctx.radial(c.sun, 0.55)}"/>`
        + `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(m.sun.r * w)}" fill="${c.sun}"/>`
        + `<path d="${line((u) => _ridge(m, u))} L${f(x + w)} ${f(y + h)} L${f(x)} ${f(y + h)}Z" fill="${ctx.linear([[0, c.far], [1, c.near]], 0, y + m.horizon * h, 0, y + h)}"/>`
        + `<path d="${line((u) => _near(m, u))} L${f(x + w)} ${f(y + h)} L${f(x)} ${f(y + h)}Z" fill="${c.near}"/>`
        + '</g>';
}

// ---- заготовка: многогранник -------------------------------------------------

const PHI = (1 + Math.sqrt(5)) / 2;
const SOLIDS = Object.freeze({
    cube: {
        vertices: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
        faces: [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]],
        scale: 0.62,
    },
    octahedron: {
        vertices: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
        faces: [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]],
        scale: 1.05,
    },
    icosahedron: {
        vertices: [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI],
            [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]],
        faces: [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2],
            [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11],
            [6, 2, 10], [8, 6, 7], [9, 8, 1]],
        scale: 0.55,
    },
});

/**
 * Многогранник с плоским освещением: грани сортируются от дальних к
 * ближним (выпуклое тело — «художник» без отсечения задних граней).
 * @param {any} ctx
 * @param {{ kind: string, cx: number, cy: number, size: number, ax: number, ay: number, edges?: boolean }} o
 */
function solidSvg(ctx, o) {
    const P = ctx.palette;
    const solid = SOLIDS[o.kind] || SOLIDS.icosahedron;
    const [sx, cxr, sy, cyr] = [Math.sin(o.ay), Math.cos(o.ay), Math.sin(o.ax), Math.cos(o.ax)];
    const turned = solid.vertices.map(([x, y, z]) => {
        const x1 = x * cxr + z * sx;
        const z1 = -x * sx + z * cxr;
        return [x1, y * cyr - z1 * sy, y * sy + z1 * cyr];
    });
    const light = [-0.45, 0.6, 0.66];
    const k = o.size * solid.scale;
    const faces = solid.faces.map((face) => {
        const centre = [0, 1, 2].map((axis) => face.reduce((s, i) => s + turned[i][axis], 0) / face.length);
        const length = Math.hypot(centre[0], centre[1], centre[2]) || 1;
        const lit = (centre[0] * light[0] + centre[1] * light[1] + centre[2] * light[2]) / length;
        return { face, depth: centre[2], lit };
    }).sort((a, b) => a.depth - b.depth);
    const dark = mix(P.c[1], P.shade, 0.55);
    const bright = mix(P.c[0], P.light, 0.35);
    return faces.map(({ face, lit }) => {
        const points = face.map((i) => [o.cx + turned[i][0] * k, o.cy - turned[i][1] * k]);
        const tone = mix(dark, bright, (lit + 1) / 2);
        const edge = o.edges === false ? 'none' : fade(P.light, 0.55);
        return `<polygon points="${pts(points)}" fill="${tone}" stroke="${edge}" stroke-width="0.45" stroke-linejoin="round"/>`;
    }).join('');
}

// ---- фоновые фактуры семейств ------------------------------------------------

function _pattern(ctx, size, body, opacity) {
    const id = ctx.id();
    ctx.defs.push(`<pattern id="${id}" width="${f(size)}" height="${f(size)}" patternUnits="userSpaceOnUse">${body}</pattern>`);
    return `<rect x="0" y="0" width="${BOX}" height="${BOX}" fill="url(#${id})" opacity="${f(opacity)}"/>`;
}

const TEXTURES = {
    // Растр печати: точки по сетке.
    image(ctx) {
        return _pattern(ctx, 3, `<circle cx="1.5" cy="1.5" r="0.42" fill="${ctx.palette.light}"/>`, 0.07);
    },
    // Строки развёртки и кашетирование сверху/снизу — «кадр».
    video(ctx) {
        const shade = ctx.palette.shade;
        return _pattern(ctx, 1.4, `<rect x="0" y="0" width="1.4" height="0.45" fill="${shade}"/>`, 0.22)
            + `<rect x="0" y="0" width="${BOX}" height="6" fill="${fade(shade, 0.5)}"/>`
            + `<rect x="0" y="94" width="${BOX}" height="6" fill="${fade(shade, 0.5)}"/>`;
    },
    // Сетка дорожек звукового редактора.
    audio(ctx) {
        const ink = ctx.palette.light;
        return _pattern(ctx, 12.5, `<path d="M0 0.2H12.5 M0.2 0V12.5" stroke="${ink}" stroke-width="0.25" fill="none"/>`, 0.06);
    },
    // Чертёжная сетка: мелкая и крупная.
    tools(ctx) {
        const ink = ctx.palette.light;
        return _pattern(ctx, 5, `<path d="M0 0.1H5 M0.1 0V5" stroke="${ink}" stroke-width="0.15" fill="none"/>`, 0.08)
            + _pattern(ctx, 25, `<path d="M0 0.2H25 M0.2 0V25" stroke="${ink}" stroke-width="0.35" fill="none"/>`, 0.1);
    },
    // Точечная сетка пространства.
    '3d'(ctx) {
        return _pattern(ctx, 6, `<circle cx="3" cy="3" r="0.35" fill="${ctx.palette.light}"/>`, 0.12);
    },
    // Линовка страницы.
    text(ctx) {
        return _pattern(ctx, 6, `<path d="M0 5.8H6" stroke="${ctx.palette.light}" stroke-width="0.2"/>`, 0.08);
    },
    generic() { return ''; },
};

// ---- сцены: изображения --------------------------------------------------------

const IMAGE = {
    // Пейзаж на весь кадр с отражением в воде.
    landscape(ctx) {
        const m = pictureModel(ctx);
        const P = ctx.palette;
        const water = ctx.rand.chance(0.5);
        let out = pictureSvg(ctx, m, 0, 0, BOX, BOX, 0);
        if (water) {
            const top = BOX * (m.horizon + 0.12);
            out += `<rect x="0" y="${f(top)}" width="${BOX}" height="${f(BOX - top)}" fill="${ctx.linear([[0, P.c[1], 0.55], [1, P.shade, 0.9]], 0, top, 0, BOX)}"/>`
                + times(7, (i) => {
                    const y = top + 3 + i * ((BOX - top) / 8);
                    const w = ctx.rand.range(8, 30) * (1 - i * 0.08);
                    const x = BOX * m.sun.x - w / 2 + ctx.rand.range(-4, 4);
                    return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="0.9" rx="0.45" fill="${fade(m.colours.sun, 0.7 - i * 0.08)}"/>`;
                });
        }
        return out;
    },
    // Призма: белый луч входит, спектр расходится веером.
    prism(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(38, 58);
        const cy = r.range(46, 60);
        const size = r.range(16, 27);
        const top = [cx, cy - size];
        const left = [cx - size * 0.9, cy + size * 0.6];
        const right = [cx + size * 0.9, cy + size * 0.6];
        const inPoint = [cx - size * 0.45, cy - size * 0.2];
        const outPoint = [cx + size * 0.45, cy - size * 0.2];
        const palette = [P.c[0], P.accent, P.c[1], P.c[2], mix(P.c[0], P.accent, 0.5), mix(P.c[1], P.light, 0.3), mix(P.c[2], P.accent, 0.4)];
        const count = r.int(4, 7);
        const spread = r.range(3.5, 7);
        const fan = r.range(4, 18);
        const beams = times(count, (i) => {
            const end = [BOX + 20, outPoint[1] + (i - count / 2) * spread + fan];
            const end2 = [BOX + 20, end[1] + spread * 0.9];
            return `<polygon points="${pts([outPoint, end, end2])}" fill="${fade(palette[i], 0.85)}"/>`;
        });
        const entry = r.range(8, 24);
        const glints = times(r.int(2, 4), () => {
            const [x, y] = [r.range(outPoint[0] + 10, 94), r.range(outPoint[1] + fan - 4, outPoint[1] + fan + count * spread)];
            return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r.range(0.6, 1.4))}" fill="${P.light}"/>`;
        });
        return `<g transform="rotate(${f(r.range(-22, 22))} 50 50)">`
            + blob(ctx, P.c[0], cx, cy, size * 2.2, 0.35)
            + `<g filter="${ctx.glow(1.6)}">`
            + `<path d="M-20 ${f(inPoint[1] - entry)} L${f(inPoint[0])} ${f(inPoint[1])}" stroke="${P.light}" stroke-width="1.6" stroke-linecap="round"/>`
            + beams + glints + '</g>'
            + `<polygon points="${pts([top, left, right])}" fill="${fade(P.light, 0.12)}" stroke="${fade(P.light, 0.75)}" stroke-width="0.8" stroke-linejoin="round"/>`
            + `<polygon points="${pts([top, [cx, cy + size * 0.6], right])}" fill="${fade(P.light, 0.08)}"/>`
            + '</g>';
    },
    // Цветок из полупрозрачных лепестков со «светлым» наложением.
    bloom(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(42, 58);
        const cy = r.range(44, 58);
        const petals = r.int(7, 13);
        const length = r.range(26, 36);
        const turn = r.range(0, 360);
        const layer = (scale, alpha, shift) => times(petals, (i) => {
            const angle = turn + shift + (360 / petals) * i;
            const colour = P.c[i % 3];
            return `<ellipse cx="${f(cx)}" cy="${f(cy - length * scale * 0.5)}" rx="${f(length * scale * 0.2)}" ry="${f(length * scale * 0.5)}" `
                + `transform="rotate(${f(angle)} ${f(cx)} ${f(cy)})" fill="${fade(colour, alpha)}" style="mix-blend-mode:screen"/>`;
        });
        return blob(ctx, P.c[0], cx, cy, length * 1.5, 0.45)
            + `<g filter="${ctx.glow(1.2)}">${layer(1, 0.42, 0)}${layer(0.66, 0.5, 180 / petals)}</g>`
            + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(length * 0.12)}" fill="${P.light}"/>`;
    },
    // Веер фотокарточек.
    frames(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cards = 3;
        const base = r.range(-14, -6);
        return times(cards, (i) => {
            const angle = base + i * r.range(8, 13);
            const m = pictureModel(ctx);
            const w = 46;
            const h = 56;
            const x = 27 + i * 4;
            const y = 22 + i * 2;
            return `<g transform="rotate(${f(angle)} 50 60)" filter="${ctx.shadow(1.6, 2.4, 0.5)}">`
                + `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 9}" rx="1.5" fill="${mix(P.light, P.c[0], 0.08)}"/>`
                + pictureSvg(ctx, m, x, y, w, h, 0.8) + '</g>';
        });
    },
    // «Жидкие» пятна, искажённые шумом.
    fluid(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const shapes = times(5, (i) => `<path d="${organic(r, r.range(15, 85), r.range(15, 85), r.range(18, 34), 0.35)}" `
            + `fill="${fade([P.c[0], P.c[1], P.c[2], P.accent, P.light][i], i === 4 ? 0.35 : 0.8)}"/>`);
        return `<g filter="${ctx.warp(r.range(10, 18), r.range(0.025, 0.05))}"><g filter="${ctx.blur(2.2)}">${shapes}</g></g>`;
    },
};

// ---- сцены: видео ---------------------------------------------------------------

/** Кинолента: полоса с перфорацией и кадрами-пейзажами. */
function _filmStrip(ctx, x, y, length, height, frames) {
    const P = ctx.palette;
    const hole = height * 0.09;
    const frameW = (length - 4) / frames;
    return `<rect x="${f(x)}" y="${f(y)}" width="${f(length)}" height="${f(height)}" rx="1.2" fill="${mix(P.shade, P.back, 0.3)}"/>`
        + times(Math.floor(length / (hole * 2.2)), (i) => {
            const hx = x + 1 + i * hole * 2.2;
            return `<rect x="${f(hx)}" y="${f(y + hole * 0.6)}" width="${f(hole)}" height="${f(hole)}" rx="0.3" fill="${fade(P.light, 0.6)}"/>`
                + `<rect x="${f(hx)}" y="${f(y + height - hole * 1.6)}" width="${f(hole)}" height="${f(hole)}" rx="0.3" fill="${fade(P.light, 0.6)}"/>`;
        })
        + times(frames, (i) => pictureSvg(ctx, pictureModel(ctx), x + 2 + i * frameW + 0.6, y + hole * 2.4, frameW - 1.2, height - hole * 4.8, 0.6));
}

const VIDEO = {
    filmstrip(ctx) {
        const r = ctx.rand;
        const angle = r.range(-24, -10);
        return `<g transform="rotate(${f(angle)} 50 50)" filter="${ctx.shadow(2, 3, 0.6)}">`
            + _filmStrip(ctx, -20, 30, 140, 34, 4) + '</g>';
    },
    // Шар со шлейфом движения.
    motion(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const y = r.range(40, 60);
        const x = r.range(62, 74);
        const radius = r.range(9, 13);
        const streaks = times(9, (i) => {
            const dy = (i - 4) * radius * 0.2;
            const length = r.range(30, 70) * (1 - Math.abs(i - 4) * 0.12);
            return `<rect x="${f(x - length)}" y="${f(y + dy - 0.6)}" width="${f(length)}" height="1.2" rx="0.6" `
                + `fill="${ctx.linear([[0, P.c[i % 3], 0], [1, P.c[i % 3], 0.9]], x - length, 0, x, 0)}"/>`;
        });
        const ghosts = times(4, (i) => `<circle cx="${f(x - (i + 1) * radius * 1.3)}" cy="${f(y)}" r="${f(radius * (0.9 - i * 0.12))}" fill="${fade(P.c[1], 0.32 - i * 0.07)}"/>`);
        return `<g filter="${ctx.glow(1.4)}">${streaks}</g>${ghosts}`
            + blob(ctx, P.c[0], x, y, radius * 2.6, 0.6)
            + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(radius)}" fill="${ctx.linear([[0, P.light], [1, P.c[0]]], x - radius, y - radius, x + radius, y + radius)}"/>`;
    },
    // Кадры анимации «луковой кожурой».
    onion(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const count = 5;
        const m = pictureModel(ctx);
        const step = r.range(6, 8);
        return times(count, (i) => {
            const x = 14 + i * step;
            const y = 18 + i * step * 0.55;
            const last = i === count - 1;
            const frame = `<rect x="${f(x)}" y="${f(y)}" width="44" height="34" rx="2" fill="${last ? 'none' : fade(P.c[i % 3], 0.18)}" stroke="${fade(P.light, last ? 0.9 : 0.25 + i * 0.1)}" stroke-width="${last ? 0.8 : 0.5}"/>`;
            return last ? `<g filter="${ctx.shadow(1.5, 2.5, 0.6)}">${pictureSvg(ctx, m, x, y, 44, 34, 2)}</g>${frame}` : frame;
        });
    },
    // Монтажный стол: кадр сверху, дорожки с клипами и курсор.
    timeline(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const head = r.range(30, 72);
        const tracks = times(3, (t) => {
            let x = 8 + r.range(0, 6);
            let out = '';
            while (x < 90) {
                const w = Math.min(92 - x, r.range(10, 26));
                out += `<rect x="${f(x)}" y="${f(66 + t * 8)}" width="${f(w)}" height="6" rx="1.2" fill="${fade(P.c[(t + Math.round(x)) % 3], 0.85)}"/>`;
                x += w + r.range(1, 4);
            }
            return out;
        });
        return `<g filter="${ctx.shadow(1.2, 2, 0.5)}">${pictureSvg(ctx, pictureModel(ctx), 18, 12, 64, 40, 2)}</g>`
            + `<polygon points="${pts([[46, 25], [46, 39], [57, 32]])}" fill="${fade(P.light, 0.9)}"/>`
            + tracks
            + `<g filter="${ctx.glow(1)}"><rect x="${f(head)}" y="60" width="0.8" height="34" fill="${P.accent}"/>`
            + `<polygon points="${pts([[head - 2, 58], [head + 2.8, 58], [head + 0.4, 61.5]])}" fill="${P.accent}"/></g>`;
    },
    // Туннель из рамок к точке схода.
    tunnel(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const vx = r.range(40, 60);
        const vy = r.range(40, 58);
        const rings = r.int(9, 14);
        return blob(ctx, P.c[0], vx, vy, 20, 0.9)
            + `<g filter="${ctx.glow(0.9)}">` + times(rings, (i) => {
                const k = (i + 1) / rings;
                const w = 6 + k * k * 120;
                const h = w * 0.62;
                return `<rect x="${f(vx - w / 2)}" y="${f(vy - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(w * 0.04)}" fill="none" `
                    + `stroke="${fade(P.c[i % 3], 0.3 + k * 0.6)}" stroke-width="${f(0.3 + k * 1.4)}"/>`;
            }) + '</g>';
    },
};

// ---- сцены: аудио ---------------------------------------------------------------

/**
 * Огибающая волны: сумма синусов с затуханием к краям, значения 0…1.
 * @param {any} r генератор
 */
function waveShape(r) {
    const parts = [0, 1, 2, 3].map(() => [r.range(2, 9), r.range(0, 6), r.range(0.2, 1)]);
    return (u) => {
        let v = 0;
        let total = 0;
        for (const [freq, phase, weight] of parts) { v += Math.abs(Math.sin(u * freq + phase)) * weight; total += weight; }
        return (v / total) * Math.sin(Math.PI * u) ** 0.6;
    };
}

/** Зеркальная волна как заливка между верхней и нижней огибающей. */
function waveSvg(ctx, shape, x, y, w, amp, colour, steps = 90) {
    const top = [];
    const bottom = [];
    for (let i = 0; i <= steps; i += 1) {
        const u = i / steps;
        const jitter = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7));
        const v = shape(u) * jitter * amp;
        top.push([x + u * w, y - v]);
        bottom.push([x + u * w, y + v]);
    }
    return `<path d="M${pts(top)} L${pts(bottom.reverse())}Z" fill="${colour}"/>`;
}

const AUDIO = {
    waveform(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const y = r.range(46, 56);
        const shape = waveShape(r);
        return `<rect x="6" y="${f(y - 0.25)}" width="88" height="0.5" fill="${fade(P.light, 0.35)}"/>`
            + `<g filter="${ctx.glow(1.6)}">`
            + waveSvg(ctx, shape, 6, y, 88, 30, ctx.linear([[0, P.c[1]], [0.5, P.c[0]], [1, P.accent]], 6, 0, 94, 0))
            + '</g>'
            + `<g opacity="0.55">${waveSvg(ctx, shape, 6, y, 88, 14, fade(P.light, 0.45))}</g>`;
    },
    // Круговой спектр.
    radial(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(44, 56);
        const cy = r.range(46, 56);
        const bars = r.int(48, 72);
        const inner = r.range(14, 19);
        const shape = waveShape(r);
        return blob(ctx, P.c[0], cx, cy, inner * 2.4, 0.5)
            + `<g filter="${ctx.glow(1)}">` + times(bars, (i) => {
                const u = i / bars;
                const length = 4 + shape((u * 2) % 1) * r.range(14, 26);
                const [x1, y1] = around(cx, cy, inner + 1.5, u * 360 - 90);
                const [x2, y2] = around(cx, cy, inner + 1.5 + length, u * 360 - 90);
                return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${mix(P.c[0], P.accent, u)}" stroke-width="1.6" stroke-linecap="round"/>`;
            }) + '</g>'
            + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(inner)}" fill="${mix(P.back, P.c[1], 0.3)}" stroke="${fade(P.light, 0.5)}" stroke-width="0.6"/>`
            + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(inner * 0.25)}" fill="${P.light}"/>`;
    },
    // Круги от источника звука.
    ripples(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(14, 30);
        const cy = r.range(40, 60);
        const count = r.int(8, 13);
        return blob(ctx, P.c[0], cx, cy, 16, 0.9)
            + `<circle cx="${f(cx)}" cy="${f(cy)}" r="3.4" fill="${P.light}"/>`
            + `<g filter="${ctx.glow(0.9)}">` + times(count, (i) => {
                const radius = 9 + i * r.range(5.5, 8);
                const [sx, sy] = around(cx, cy, radius, -62);
                const [ex, ey] = around(cx, cy, radius, 62);
                return `<path d="M${f(sx)} ${f(sy)} A ${f(radius)} ${f(radius)} 0 0 1 ${f(ex)} ${f(ey)}" fill="none" `
                    + `stroke="${fade(P.c[i % 3], 0.95 - i * 0.06)}" stroke-width="${f(r.range(0.6, 2.2))}" stroke-linecap="round"/>`;
            }) + '</g>';
    },
    // Фигура Лиссажу на экране осциллографа.
    lissajous(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const a = r.int(2, 5);
        const b = a + r.int(1, 3);
        const delta = r.range(0, Math.PI);
        const trace = (scale, colour, width) => {
            const points = [];
            for (let i = 0; i <= 360; i += 1) {
                const t = (i / 360) * Math.PI * 2;
                points.push([50 + Math.sin(a * t + delta) * 34 * scale, 52 + Math.sin(b * t) * 30 * scale]);
            }
            return `<polyline points="${pts(points)}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round"/>`;
        };
        return `<circle cx="50" cy="52" r="40" fill="${fade(P.c[1], 0.12)}" stroke="${fade(P.light, 0.2)}" stroke-width="0.5"/>`
            + `<path d="M10 52H90 M50 12V92" stroke="${fade(P.light, 0.15)}" stroke-width="0.4"/>`
            + `<g filter="${ctx.glow(1.5)}">${trace(1, P.c[0], 1.1)}${trace(0.82, fade(P.accent, 0.8), 0.6)}</g>`;
    },
    // Спектрограмма: тепловая карта частот во времени.
    spectrogram(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cols = 26;
        const rows = 18;
        const ridges = [0, 1, 2].map(() => [r.range(0.2, 0.8), r.range(1, 4), r.range(0, 6), r.range(0.04, 0.09)]);
        const ramp = [P.back, mix(P.c[1], P.back, 0.4), P.c[0], P.light];
        const cw = 88 / cols;
        const ch = 74 / rows;
        return times(cols * rows, (i) => {
            const u = (i % cols) / cols;
            const v = Math.floor(i / cols) / rows;
            let level = 0;
            for (const [base, freq, phase, width] of ridges) {
                const centre = base + Math.sin(u * freq * 3 + phase) * 0.12;
                level += Math.exp(-((v - centre) ** 2) / (2 * width * width));
            }
            level = Math.min(1, level * (0.55 + 0.45 * Math.abs(Math.sin(u * 23 + v * 7))));
            const at = level * (ramp.length - 1);
            const k = Math.min(ramp.length - 2, Math.floor(at));
            return `<rect x="${f(6 + (i % cols) * cw)}" y="${f(14 + Math.floor(i / cols) * ch)}" width="${f(cw - 0.3)}" height="${f(ch - 0.3)}" rx="0.3" fill="${mix(ramp[k], ramp[k + 1], at - k)}"/>`;
        });
    },
};

// ---- сцены: 3D ------------------------------------------------------------------

const SPACE = {
    // Многогранник над полом с тенью.
    solid(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const kind = r.pick(['icosahedron', 'cube', 'octahedron']);
        return `<ellipse cx="50" cy="82" rx="26" ry="5" fill="${fade(P.shade, 0.7)}" filter="${ctx.blur(2)}"/>`
            + blob(ctx, P.c[0], 50, 46, 44, 0.45)
            + `<g filter="${ctx.shadow(1.5, 2, 0.4)}">${solidSvg(ctx, { kind, cx: 50, cy: 48, size: 30, ax: r.range(0.3, 0.9), ay: r.range(0, Math.PI) })}</g>`;
    },
    // Изометрические кубы разной высоты.
    isometric(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const a = 8.5;
        const b = 4.9;
        const lift = 9.8;
        let out = '';
        for (let s = 0; s <= 4; s += 1) {
            for (let i = 0; i <= s; i += 1) {
                const j = s - i;
                if (i > 2 || j > 2) continue;
                const height = r.int(1, 3);
                for (let k = 0; k < height; k += 1) {
                    const x = 50 + (i - j) * a;
                    const y = 40 + (i + j) * b - k * lift;
                    const colour = P.c[(i + j + k) % 3];
                    const top = [[x, y - b], [x + a, y], [x, y + b], [x - a, y]];
                    const left = [[x - a, y], [x, y + b], [x, y + b + lift], [x - a, y + lift]];
                    const right = [[x + a, y], [x, y + b], [x, y + b + lift], [x + a, y + lift]];
                    out += `<polygon points="${pts(left)}" fill="${mix(colour, P.shade, 0.35)}"/>`
                        + `<polygon points="${pts(right)}" fill="${mix(colour, P.shade, 0.6)}"/>`
                        + `<polygon points="${pts(top)}" fill="${mix(colour, P.light, 0.25)}" stroke="${fade(P.light, 0.4)}" stroke-width="0.3"/>`;
                }
            }
        }
        return blob(ctx, P.c[0], 50, 40, 46, 0.4) + `<g transform="translate(0 14)" filter="${ctx.shadow(1.6, 2.4, 0.5)}">${out}</g>`;
    },
    // Сетчатый рельеф в перспективе.
    terrain(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const horizon = r.range(38, 46);
        const waves = [r.range(0.15, 0.4), r.range(0, 6), r.range(0.3, 0.7), r.range(0, 6)];
        const height = (x, z) => (Math.sin(x * waves[0] + waves[1] + z * 0.3) + Math.sin(z * waves[2] + waves[3] + x * 0.1)) * 1.6;
        const project = (x, z) => {
            const depth = 1 + z * 0.55;
            return [50 + (x * 5) / depth, horizon + ((7 - height(x, z)) * 7.5) / depth];
        };
        const rows = times(14, (zi) => {
            const z = 13 - zi;
            const points = [];
            for (let x = -14; x <= 14; x += 1) points.push(project(x, z));
            return `<polyline points="${pts(points)}" fill="none" stroke="${fade(P.c[zi % 2 ? 0 : 1], 0.25 + (zi / 14) * 0.7)}" stroke-width="${f(0.3 + (zi / 14) * 0.7)}"/>`;
        });
        const cols = times(29, (xi) => {
            const x = xi - 14;
            const points = [];
            for (let z = 0; z <= 13; z += 1) points.push(project(x, z));
            return `<polyline points="${pts(points)}" fill="none" stroke="${fade(P.c[2], 0.35)}" stroke-width="0.35"/>`;
        });
        return blob(ctx, P.accent, 50, horizon - 4, 26, 0.9)
            + `<circle cx="50" cy="${f(horizon - 4)}" r="9" fill="${mix(P.accent, P.light, 0.3)}"/>`
            + `<rect x="0" y="${f(horizon)}" width="${BOX}" height="${f(BOX - horizon)}" fill="${fade(P.shade, 0.85)}"/>`
            + `<g filter="${ctx.glow(0.8)}">${cols}${rows}</g>`;
    },
};

// ---- сцены: текст ----------------------------------------------------------------

/** Абзац скруглёнными полосками: «текст» без букв. */
function _lines(ctx, x, y, width, count, colour, gap = 4.2) {
    const r = ctx.rand;
    return times(count, (i) => {
        const w = i === count - 1 ? width * r.range(0.3, 0.6) : width * r.range(0.75, 1);
        return `<rect x="${f(x)}" y="${f(y + i * gap)}" width="${f(w)}" height="1.8" rx="0.9" fill="${colour}"/>`;
    });
}

const TEXT = {
    page(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cursor = r.int(2, 5);
        return `<g transform="rotate(${f(r.range(-6, 6))} 50 52)" filter="${ctx.shadow(2, 3, 0.55)}">`
            + `<rect x="22" y="14" width="56" height="74" rx="3" fill="${mix(P.back2, P.light, 0.1)}" stroke="${fade(P.light, 0.3)}" stroke-width="0.5"/>`
            + `<rect x="29" y="21" width="${f(r.range(22, 34))}" height="3.4" rx="1.7" fill="${P.c[0]}"/>`
            + _lines(ctx, 29, 31, 42, 5, fade(P.light, 0.55))
            + _lines(ctx, 29, 56, 42, cursor, fade(P.light, 0.55))
            + `<rect x="${f(29 + r.range(12, 30))}" y="${f(55 + (cursor - 1) * 4.2)}" width="1.2" height="4" fill="${P.accent}" filter="${ctx.glow(0.8)}"/>`
            + '</g>';
    },
    // Диалог пузырями.
    chat(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        let y = 16;
        let out = '';
        for (let i = 0; i < 4 && y < 80; i += 1) {
            const mine = i % 2 === 1;
            const lines = r.int(1, 3);
            const w = r.range(36, 54);
            const h = 5 + lines * 4.2;
            const x = mine ? 90 - w : 10;
            const fill = mine ? P.c[0] : mix(P.back2, P.light, 0.14);
            const ink = mine ? fade(P.shade, 0.55) : fade(P.light, 0.6);
            out += `<g filter="${ctx.shadow(1, 1.8, 0.45)}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="4" fill="${fill}"/></g>`
                + _lines(ctx, x + 4, y + 3.2, w - 8, lines, ink);
            y += h + r.range(3, 6);
        }
        return out;
    },
};

// ---- сцены: инструменты ---------------------------------------------------------

/** Шестерня: зубцы по окружности, отверстие по центру. */
function _gear(ctx, cx, cy, radius, teeth, turn, colour) {
    const P = ctx.palette;
    const points = [];
    const step = 360 / teeth;
    for (let i = 0; i < teeth; i += 1) {
        const a = turn + i * step;
        points.push(around(cx, cy, radius * 0.84, a - step * 0.32), around(cx, cy, radius, a - step * 0.2),
            around(cx, cy, radius, a + step * 0.2), around(cx, cy, radius * 0.84, a + step * 0.32));
    }
    return `<polygon points="${pts(points)}" fill="${ctx.linear([[0, mix(colour, P.light, 0.3)], [1, mix(colour, P.shade, 0.35)]], cx - radius, cy - radius, cx + radius, cy + radius)}" stroke="${fade(P.light, 0.4)}" stroke-width="0.4"/>`
        + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(radius * 0.55)}" fill="none" stroke="${fade(P.shade, 0.35)}" stroke-width="${f(radius * 0.08)}"/>`
        + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(radius * 0.2)}" fill="${P.back}"/>`;
}

const TOOLS = {
    // Граф нод — как в самом ComfyUI.
    nodes(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const columns = [[12, r.int(1, 2)], [40, r.int(2, 3)], [68, r.int(1, 2)]];
        const nodes = [];
        for (const [x, count] of columns) {
            for (let i = 0; i < count; i += 1) {
                const h = r.range(14, 20);
                const y = 50 - (count * 24) / 2 + i * 24 + r.range(-2, 2);
                nodes.push({ x, y, h, column: x, colour: P.c[nodes.length % 3] });
            }
        }
        const wires = nodes.filter((n) => n.column !== 68).map((from) => {
            const targets = nodes.filter((n) => n.column === from.column + 28);
            const to = targets[Math.floor(r.range(0, targets.length - 0.01))];
            const x1 = from.x + 22;
            const y1 = from.y + 9;
            const x2 = to.x;
            const y2 = to.y + 9;
            return `<path d="M${f(x1)} ${f(y1)} C${f(x1 + 9)} ${f(y1)}, ${f(x2 - 9)} ${f(y2)}, ${f(x2)} ${f(y2)}" stroke="${from.colour}" stroke-width="1.1" fill="none"/>`;
        }).join('');
        const boxes = nodes.map((n) => `<g filter="${ctx.shadow(1, 1.8, 0.5)}">`
            + `<rect x="${f(n.x)}" y="${f(n.y)}" width="22" height="${f(n.h)}" rx="1.6" fill="${mix(P.back2, P.light, 0.1)}" stroke="${fade(P.light, 0.25)}" stroke-width="0.4"/></g>`
            + `<rect x="${f(n.x)}" y="${f(n.y)}" width="22" height="4" rx="1.6" fill="${n.colour}"/>`
            + _lines(ctx, n.x + 3, n.y + 7.5, 13, Math.floor((n.h - 6) / 4.2), fade(P.light, 0.35))
            + `<circle cx="${f(n.x)}" cy="${f(n.y + 9)}" r="1.2" fill="${n.colour}"/><circle cx="${f(n.x + 22)}" cy="${f(n.y + 9)}" r="1.2" fill="${n.colour}"/>`).join('');
        return `<g filter="${ctx.glow(0.9)}">${wires}</g>${boxes}`;
    },
    gears(ctx) {
        const r = ctx.rand;
        const P = ctx.palette;
        const big = r.range(22, 28);
        const small = big * r.range(0.5, 0.68);
        const angle = r.range(-50, -20);
        const [sx, sy] = around(40, 58, big + small * 0.82, angle);
        return blob(ctx, P.c[0], 44, 54, 50, 0.4)
            + `<g filter="${ctx.shadow(1.6, 2.4, 0.55)}">`
            + _gear(ctx, 40, 58, big, 16, r.range(0, 22), P.c[0])
            + _gear(ctx, sx, sy, small, 10, r.range(0, 36), P.c[1]) + '</g>';
    },
    // Технический чертёж: окружности, оси, размерные линии.
    blueprint(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(42, 56);
        const cy = r.range(46, 56);
        const radius = r.range(18, 26);
        const ink = fade(P.light, 0.85);
        const thin = fade(P.light, 0.4);
        return `<g filter="${ctx.glow(0.7)}" fill="none" stroke-linecap="round">`
            + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(radius)}" stroke="${ink}" stroke-width="0.8"/>`
            + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(radius * 0.45)}" stroke="${P.c[0]}" stroke-width="0.8"/>`
            + `<path d="M${f(cx - radius - 8)} ${f(cy)}H${f(cx + radius + 8)} M${f(cx)} ${f(cy - radius - 8)}V${f(cy + radius + 8)}" stroke="${thin}" stroke-width="0.4" stroke-dasharray="3 1.4 0.6 1.4"/>`
            + `<rect x="${f(cx - radius * 1.5)}" y="${f(cy - radius * 0.35)}" width="${f(radius * 3)}" height="${f(radius * 0.7)}" stroke="${fade(P.accent, 0.8)}" stroke-width="0.6"/>`
            + `<path d="M${f(cx - radius)} ${f(cy + radius + 6)}H${f(cx + radius)} M${f(cx - radius)} ${f(cy + radius + 4)}v4 M${f(cx + radius)} ${f(cy + radius + 4)}v4" stroke="${ink}" stroke-width="0.5"/>`
            + `<path d="M${f(cx - radius + 2.5)} ${f(cy + radius + 5)}L${f(cx - radius)} ${f(cy + radius + 6)}L${f(cx - radius + 2.5)} ${f(cy + radius + 7)} M${f(cx + radius - 2.5)} ${f(cy + radius + 5)}L${f(cx + radius)} ${f(cy + radius + 6)}L${f(cx + radius - 2.5)} ${f(cy + radius + 7)}" stroke="${ink}" stroke-width="0.5"/>`
            + `<path d="M${f(cx)} ${f(cy)}L${f(around(cx, cy, radius, -40)[0])} ${f(around(cx, cy, radius, -40)[1])}" stroke="${P.c[1]}" stroke-width="0.6"/>`
            + '</g>';
    },
    // Печатная плата: дорожки к контактам, микросхема в центре.
    circuit(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const traces = times(14, (i) => {
            const side = i % 4;
            const offset = 34 + (Math.floor(i / 4) + 1) * 6 + r.range(-1, 1);
            const start = [[38, offset - 4], [62, offset - 4], [offset - 4, 38], [offset - 4, 62]][side];
            const dir = [[-1, 0], [1, 0], [0, -1], [0, 1]][side];
            const run = r.range(6, 14);
            const bend = r.sign();
            const mid = [start[0] + dir[0] * run, start[1] + dir[1] * run];
            const diag = [mid[0] + (dir[0] || bend) * 6, mid[1] + (dir[1] || bend) * 6];
            const end = [diag[0] + dir[0] * r.range(6, 16), diag[1] + dir[1] * r.range(6, 16)];
            const colour = P.c[i % 3];
            return `<polyline points="${pts([start, mid, diag, end])}" fill="none" stroke="${colour}" stroke-width="0.9" stroke-linejoin="round"/>`
                + `<circle cx="${f(end[0])}" cy="${f(end[1])}" r="1.6" fill="${P.back}" stroke="${colour}" stroke-width="0.8"/>`;
        });
        return `<g filter="${ctx.glow(0.9)}">${traces}</g>`
            + `<g filter="${ctx.shadow(1.2, 2, 0.6)}"><rect x="37" y="37" width="26" height="26" rx="2" fill="${mix(P.shade, P.back2, 0.5)}" stroke="${fade(P.light, 0.4)}" stroke-width="0.5"/></g>`
            + `<circle cx="50" cy="50" r="5" fill="${ctx.radial(P.c[0], 1)}"/>`;
    },
};

// ---- сцены: без семейства --------------------------------------------------------

const GENERIC = {
    aurora(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        return `<g filter="${ctx.blur(1.6)}" style="mix-blend-mode:screen">` + times(4, (i) => {
            const y = 22 + i * r.range(12, 18);
            const bend = r.range(20, 50);
            return `<path d="M-10 ${f(y)} C${f(bend)} ${f(y - r.range(10, 30))}, ${f(BOX - bend)} ${f(y + r.range(10, 30))}, ${BOX + 10} ${f(y + r.range(-14, 14))}" `
                + `stroke="${fade([P.c[0], P.c[1], P.accent, P.c[2]][i], 0.7)}" stroke-width="${f(r.range(8, 20))}" stroke-linecap="round" fill="none"/>`;
        }) + '</g>';
    },
    orbs(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        return times(r.int(4, 7), (i) => {
            const radius = r.range(7, 20);
            const x = r.range(16, 84);
            const y = r.range(18, 84);
            const colour = [P.c[0], P.c[1], P.c[2], P.accent][i % 4];
            return blob(ctx, colour, x, y, radius * 2, 0.45)
                + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(radius)}" fill="${ctx.linear([[0, mix(colour, P.light, 0.35)], [1, mix(colour, P.shade, 0.2)]], x - radius, y - radius, x + radius, y + radius)}"/>`;
        });
    },
    spiral(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const turns = r.range(2.4, 4.4);
        const turn = r.range(0, 360);
        const points = [];
        for (let i = 0; i < 220; i += 1) {
            const share = i / 219;
            points.push(around(50, 50, share * 44, share * turns * 360 + turn));
        }
        return blob(ctx, P.c[1], 50, 50, 50, 0.45)
            + `<g filter="${ctx.glow(1.4)}"><polyline points="${pts(points)}" fill="none" stroke="${ctx.linear([[0, P.light], [1, P.c[0]]], 50, 50, 94, 50)}" stroke-width="${f(r.range(1.4, 3))}" stroke-linecap="round"/></g>`;
    },
    waves(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const layers = r.int(4, 6);
        return times(layers, (i) => {
            const base = 34 + (i * 62) / layers;
            const points = [];
            const freq = r.range(0.05, 0.12);
            const phase = r.range(0, 6);
            const amp = r.range(3, 8);
            for (let x = -5; x <= 105; x += 5) points.push([x, base + Math.sin(x * freq + phase) * amp]);
            return `<path d="${smooth(points, false)} L105 105 L-5 105Z" fill="${fade(mix(P.c[i % 3], P.shade, i * 0.12), 0.85)}"/>`;
        });
    },
};

/** Наборы сцен по семействам. */
const SCENES = Object.freeze({
    image: IMAGE, video: VIDEO, audio: AUDIO, '3d': SPACE, text: TEXT, tools: TOOLS, generic: GENERIC,
});

export {
    pictureModel, pictureSvg, pictureColourAt, solidSvg, waveShape, waveSvg, SOLIDS, TEXTURES, SCENES,
};
