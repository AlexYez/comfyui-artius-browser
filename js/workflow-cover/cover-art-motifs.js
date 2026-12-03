// Adapted from Timesaver ComfyUI Launcher, workflow-manager/cover-art-motifs.js.

/**
 * Мотивы по смыслу имени workflow: «Upscaler» рисуется как пиксели, которые
 * становятся гладкими, «Mask» — силуэтом с контуром выделения и т. д.
 * Какой мотив у имени — решает словарь в cover-art.js; здесь только рисунки.
 *
 * Мотив — функция (ctx, family) → SVG поверх фона. Семейство меняет детали
 * (у видео — кадры и перфорация), но не смысл.
 */

import {
    BOX, f, fade, mix, times, around, pts, smooth, organic, blob,
} from './cover-art-draw.js';
import {
    pictureModel, pictureSvg, pictureColourAt, solidSvg, waveShape, waveSvg,
} from './cover-art-scenes.js';

/** Перфорация плёнки снизу — видео-вариант любого мотива. */
function _filmEdge(ctx) {
    const P = ctx.palette;
    return `<rect x="0" y="86" width="${BOX}" height="8" fill="${fade(P.shade, 0.75)}"/>`
        + times(16, (i) => `<rect x="${f(1.6 + i * 6.25)}" y="88.6" width="3" height="2.8" rx="0.4" fill="${fade(P.light, 0.55)}"/>`);
}

/** Силуэт «по плечи» вокруг точки (cx, top). */
function _bust(cx, top, scale) {
    const s = scale;
    const head = [[cx, top], [cx + 9 * s, top + 3 * s], [cx + 11 * s, top + 13 * s], [cx + 7 * s, top + 23 * s],
        [cx + 5 * s, top + 28 * s], [cx + 22 * s, top + 34 * s], [cx + 28 * s, top + 50 * s],
        [cx - 28 * s, top + 50 * s], [cx - 22 * s, top + 34 * s], [cx - 5 * s, top + 28 * s],
        [cx - 7 * s, top + 23 * s], [cx - 11 * s, top + 13 * s], [cx - 9 * s, top + 3 * s]];
    return smooth(head, true);
}

/** Профиль головы, смотрящий вправо (mirror — влево). */
function _profile(x, y, scale, mirror) {
    const s = scale * (mirror ? -1 : 1);
    const at = (px, py) => [x + px * s, y + py * scale];
    return smooth([at(-14, 46), at(-18, 22), at(-12, 2), at(2, -4), at(12, 4), at(15, 12), at(21, 20),
        at(16, 23), at(18, 28), at(15, 33), at(9, 37), at(7, 46)], true);
}

/** Квадратичная кривая через три точки → 16 точек (основа мазка). */
function _curve([a, b, c], steps = 16) {
    const out = [];
    for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const u = 1 - t;
        out.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]);
    }
    return out;
}

/** Мазок кисти: утолщение к середине, сужение к концам. */
function _brush(points, width) {
    const left = [];
    const right = [];
    for (let i = 0; i < points.length; i += 1) {
        const [x, y] = points[i];
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(points.length - 1, i + 1)];
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const length = Math.hypot(dx, dy) || 1;
        const w = width * Math.sin((Math.PI * (i + 0.5)) / points.length) ** 0.7;
        left.push([x - (dy / length) * w, y + (dx / length) * w]);
        right.push([x + (dy / length) * w, y - (dx / length) * w]);
    }
    return smooth(left.concat(right.reverse()), true);
}

const MOTIFS = {
    // Мозаика крупных пикселей переходит в гладкую картинку по диагонали.
    // Варианты: диагональ (в любую сторону), вертикальный разрез, лупа.
    upscale(ctx, family) {
        const P = ctx.palette;
        const r = ctx.rand;
        const m = pictureModel(ctx);
        const cells = r.int(7, 12);
        const step = BOX / cells;
        const mosaic = times(cells * cells, (i) => {
            const u = ((i % cells) + 0.5) / cells;
            const v = (Math.floor(i / cells) + 0.5) / cells;
            return `<rect x="${f((i % cells) * step)}" y="${f(Math.floor(i / cells) * step)}" width="${f(step + 0.05)}" height="${f(step + 0.05)}" fill="${pictureColourAt(m, u, v)}"/>`;
        }) + `<g opacity="0.25">${times(cells, (i) => `<path d="M${f(i * step)} 0V${BOX} M0 ${f(i * step)}H${BOX}" stroke="${P.shade}" stroke-width="0.3"/>`)}</g>`;
        const chevron = (x, y, angle) => `<polyline points="${pts([[x - 2.5, y - 3.5], [x + 1.5, y], [x - 2.5, y + 3.5]])}" transform="rotate(${f(angle)} ${f(x)} ${f(y)})" fill="none" stroke="${P.accent}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        const clip = ctx.id();
        const variant = r.pick(['diagonal', 'vertical', 'lens']);
        let region;
        let seam;
        if (variant === 'lens') {
            const lx = r.range(36, 64);
            const ly = r.range(36, 60);
            const radius = r.range(20, 27);
            region = `<circle cx="${f(lx)}" cy="${f(ly)}" r="${f(radius)}"/>`;
            const [hx, hy] = around(lx, ly, radius, 45);
            const [tx, ty] = around(lx, ly, radius + 16, 45);
            seam = `<g filter="${ctx.shadow(1.2, 2, 0.6)}"><line x1="${f(hx)}" y1="${f(hy)}" x2="${f(tx)}" y2="${f(ty)}" stroke="${mix(P.light, P.c[1], 0.3)}" stroke-width="3.6" stroke-linecap="round"/></g>`
                + `<g filter="${ctx.glow(1.2)}"><circle cx="${f(lx)}" cy="${f(ly)}" r="${f(radius)}" fill="none" stroke="${P.light}" stroke-width="1.4"/></g>`
                + `<path d="M${f(lx - radius * 0.62)} ${f(ly - radius * 0.3)} A ${f(radius * 0.7)} ${f(radius * 0.7)} 0 0 1 ${f(lx - radius * 0.1)} ${f(ly - radius * 0.68)}" fill="none" stroke="${fade('#FFFFFF', 0.55)}" stroke-width="1.2" stroke-linecap="round"/>`;
        } else if (variant === 'vertical') {
            const x = r.range(40, 60);
            region = `<rect x="${f(x)}" y="0" width="${f(BOX - x)}" height="${BOX}"/>`;
            seam = `<g filter="${ctx.glow(1.4)}"><line x1="${f(x)}" y1="0" x2="${f(x)}" y2="${BOX}" stroke="${P.light}" stroke-width="0.9"/>`
                + times(3, (i) => chevron(x - 6 + i * 6, 50, 0)) + '</g>';
        } else {
            const flip = r.chance(0.5);
            region = flip ? `<polygon points="${BOX} 0 ${BOX} ${BOX} 0 ${BOX}"/>` : `<polygon points="0 0 ${BOX} 0 ${BOX} ${BOX}"/>`;
            const line = flip ? `x1="${BOX}" y1="0" x2="0" y2="${BOX}"` : `x1="0" y1="0" x2="${BOX}" y2="${BOX}"`;
            seam = `<g filter="${ctx.glow(1.4)}"><line ${line} stroke="${P.light}" stroke-width="0.9"/>`
                + times(3, (i) => (flip ? chevron(44 + i * 6, 44 + i * 6, 45) : chevron(44 + i * 6, 56 - i * 6, -45))) + '</g>';
        }
        ctx.defs.push(`<clipPath id="${clip}">${region}</clipPath>`);
        return mosaic
            + `<g clip-path="url(#${clip})">${pictureSvg(ctx, m, 0, 0, BOX, BOX, 0)}</g>`
            + seam + (family === 'video' ? _filmEdge(ctx) : '');
    },
    // Силуэт, залитый маской, с «бегущим» контуром выделения и рамкой.
    mask(ctx, family) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(46, 56);
        const top = r.range(20, 28);
        const shape = _bust(cx, top, 1.05);
        const ghosts = family === 'video'
            ? times(2, (i) => `<path d="${_bust(cx - (i + 1) * 13, top + 2, 1.05)}" fill="none" stroke="${fade(P.c[1], 0.35 - i * 0.12)}" stroke-width="0.7" stroke-dasharray="2 1.5"/>`)
            : '';
        const box = [cx - 34, top - 6, 68, 64];
        const handles = [[box[0], box[1]], [box[0] + box[2], box[1]], [box[0], box[1] + box[3]], [box[0] + box[2], box[1] + box[3]]];
        return blob(ctx, P.c[1], cx, top + 30, 40, 0.45) + ghosts
            + `<path d="${shape}" fill="${ctx.linear([[0, P.c[0]], [1, mix(P.c[1], P.shade, 0.3)]], 0, top, 0, top + 54)}"/>`
            + `<path d="${shape}" fill="${fade(P.accent, 0.38)}" style="mix-blend-mode:screen"/>`
            + `<g filter="${ctx.glow(1)}"><path d="${shape}" fill="none" stroke="${P.light}" stroke-width="0.9" stroke-dasharray="2.4 1.6"/></g>`
            + `<rect x="${f(box[0])}" y="${f(box[1])}" width="${f(box[2])}" height="${f(box[3])}" fill="none" stroke="${fade(P.light, 0.45)}" stroke-width="0.4"/>`
            + handles.map(([x, y]) => `<rect x="${f(x - 1.4)}" y="${f(y - 1.4)}" width="2.8" height="2.8" fill="${P.light}"/>`).join('')
            + (family === 'video' ? _filmEdge(ctx) : '');
    },
    // Объект на «шахматке» прозрачности, осколки фона разлетаются.
    cutout(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const id = ctx.id();
        ctx.defs.push(`<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse">`
            + `<rect width="8" height="8" fill="${mix(P.back, P.light, 0.16)}"/><rect width="4" height="4" fill="${mix(P.back, P.light, 0.07)}"/>`
            + `<rect x="4" y="4" width="4" height="4" fill="${mix(P.back, P.light, 0.07)}"/></pattern>`);
        const cx = r.range(44, 56);
        const sphere = r.chance(0.5);
        const subject = sphere ? `M${f(cx - 21)} 52 A21 21 0 1 0 ${f(cx + 21)} 52 A21 21 0 1 0 ${f(cx - 21)} 52Z` : _bust(cx, 26, 1.05);
        const gloss = sphere
            ? `<ellipse cx="${f(cx - 7)}" cy="42" rx="8" ry="5" transform="rotate(-30 ${f(cx - 7)} 42)" fill="${fade('#FFFFFF', 0.55)}" filter="${ctx.blur(1.2)}"/>`
                + `<path d="M${f(cx + 6)} 71 A21 21 0 0 0 ${f(cx + 20)} 58" fill="none" stroke="${fade(P.light, 0.5)}" stroke-width="1.2" stroke-linecap="round"/>`
            : '';
        const shards = times(6, (i) => {
            const [x, y] = around(cx, 52, r.range(32, 42), i * 60 + r.range(-20, 20));
            const s = r.range(3, 6);
            return `<polygon points="${pts([[x, y - s], [x + s, y + s * 0.4], [x - s * 0.6, y + s]])}" fill="${fade(P.c[i % 3], 0.55)}" transform="rotate(${f(r.range(0, 90))} ${f(x)} ${f(y)})"/>`;
        });
        return `<rect x="8" y="8" width="84" height="84" rx="4" fill="url(#${id})"/>`
            + `<rect x="8" y="8" width="84" height="84" rx="4" fill="none" stroke="${fade(P.light, 0.3)}" stroke-width="0.5"/>`
            + shards
            + `<ellipse cx="${f(cx)}" cy="80" rx="20" ry="3.5" fill="${fade(P.shade, 0.6)}" filter="${ctx.blur(1.6)}"/>`
            + `<g filter="${ctx.shadow(2, 3, 0.55)}"><path d="${subject}" fill="${ctx.linear([[0, mix(P.c[0], P.light, 0.25)], [1, mix(P.c[1], P.shade, 0.25)]], cx - 22, 30, cx + 22, 78)}"/></g>`
            + gloss
            + `<g filter="${ctx.glow(1.2)}"><path d="${subject}" fill="none" stroke="${P.light}" stroke-width="0.7"/></g>`;
    },
    // Карта глубины: вложенные слои от светлого (близко) к тёмному.
    depth(ctx, family) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(42, 58);
        const cy = r.range(46, 58);
        const layers = r.int(7, 10);
        const far = mix(P.shade, P.c[1], 0.25);
        const near = mix(P.light, P.c[0], 0.3);
        const shapes = times(layers, (i) => {
            const k = i / (layers - 1);
            const radius = 46 * (1 - k * 0.86);
            return `<path d="${organic(r, cx + r.range(-3, 3), cy + r.range(-3, 3), radius, 0.18, 10)}" fill="${mix(far, near, k)}" stroke="${fade(P.accent, 0.35)}" stroke-width="0.35"/>`;
        });
        return `<rect x="0" y="0" width="${BOX}" height="${BOX}" fill="${far}"/>`
            + `<g filter="${ctx.shadow(0.6, 1.2, 0.5)}">${shapes}</g>`
            + (family === 'video' ? _filmEdge(ctx) : '');
    },
    // Картинка с выделенной областью, которую дорисовывают.
    inpaint(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const m = pictureModel(ctx);
        const ax = r.range(38, 62);
        const ay = r.range(40, 58);
        const radius = r.range(14, 20);
        const area = organic(r, ax, ay, radius, 0.25, 8);
        const clip = ctx.id();
        ctx.defs.push(`<clipPath id="${clip}"><path d="${area}"/></clipPath>`);
        // Внутри области — перерисованный фрагмент: другой пейзаж, ярче.
        const fresh = pictureModel(ctx);
        const [bx, by] = around(ax, ay, radius + 6, r.range(20, 70));
        const sparkles = times(5, () => {
            const [x, y] = [r.range(28, 74), r.range(26, 74)];
            const s = r.range(1.2, 2.4);
            return `<path d="M${f(x)} ${f(y - s)}L${f(x + s * 0.3)} ${f(y - s * 0.3)}L${f(x + s)} ${f(y)}L${f(x + s * 0.3)} ${f(y + s * 0.3)}L${f(x)} ${f(y + s)}L${f(x - s * 0.3)} ${f(y + s * 0.3)}L${f(x - s)} ${f(y)}L${f(x - s * 0.3)} ${f(y - s * 0.3)}Z" fill="${P.light}"/>`;
        });
        return `<g filter="${ctx.shadow(1.5, 2.4, 0.5)}">${pictureSvg(ctx, m, 10, 10, 80, 80, 4)}</g>`
            + `<g clip-path="url(#${clip})">${pictureSvg(ctx, fresh, 10, 10, 80, 80, 4)}`
            + `<rect x="0" y="0" width="${BOX}" height="${BOX}" fill="${fade(P.light, 0.12)}"/>`
            + `<path d="${area}" fill="none" stroke="${fade(P.light, 0.6)}" stroke-width="5" filter="${ctx.blur(2)}"/></g>`
            + `<g filter="${ctx.glow(1)}"><path d="${area}" fill="none" stroke="${P.light}" stroke-width="0.8" stroke-dasharray="2.2 1.4"/>${sparkles}`
            + `<circle cx="${f(bx)}" cy="${f(by)}" r="4.5" fill="none" stroke="${P.light}" stroke-width="0.7"/>`
            + `<circle cx="${f(bx)}" cy="${f(by)}" r="0.8" fill="${P.light}"/></g>`;
    },
    // Маленький кадр в центре, картинка достраивается за его пределами.
    outpaint(ctx) {
        const P = ctx.palette;
        const m = pictureModel(ctx);
        const arrows = [[50, 6, 0], [94, 50, 90], [50, 94, 180], [6, 50, 270]].map(([x, y, a]) =>
            `<polyline points="${pts([[x - 3, y + 2], [x, y - 1], [x + 3, y + 2]])}" transform="rotate(${a} ${x} ${y})" fill="none" stroke="${P.light}" stroke-width="1" stroke-linecap="round"/>`).join('');
        return `<g opacity="0.55" filter="${ctx.blur(0.6)}">${pictureSvg(ctx, m, 0, 0, BOX, BOX, 0)}</g>`
            + `<rect x="0" y="0" width="${BOX}" height="${BOX}" fill="${fade(P.back, 0.25)}"/>`
            + `<g filter="${ctx.shadow(2, 3, 0.6)}">${pictureSvg(ctx, m, 28, 28, 44, 44, 1)}</g>`
            + `<rect x="28" y="28" width="44" height="44" rx="1" fill="none" stroke="${P.light}" stroke-width="0.8"/>`
            + `<rect x="12" y="12" width="76" height="76" rx="2" fill="none" stroke="${fade(P.light, 0.5)}" stroke-width="0.5" stroke-dasharray="2 1.6"/>`
            + `<g filter="${ctx.glow(0.8)}">${arrows}</g>`;
    },
    // Сетка опорных точек лица (как у детекторов лиц).
    face(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = 50;
        const cy = r.range(48, 54);
        const w = r.range(22, 26);
        const h = w * 1.3;
        const outline = [];
        for (let i = 0; i < 16; i += 1) {
            const a = (i / 16) * Math.PI * 2;
            const narrow = Math.sin(a) > 0 ? 1 - Math.sin(a) * 0.2 : 1;
            outline.push([cx + Math.cos(a) * w * narrow, cy + Math.sin(a) * h]);
        }
        const marks = [[-0.42, -0.12], [0.42, -0.12], [-0.6, -0.3], [-0.22, -0.3], [0.22, -0.3], [0.6, -0.3],
            [0, 0.08], [-0.14, 0.24], [0.14, 0.24], [-0.36, 0.48], [0, 0.56], [0.36, 0.48], [0, 0.4]]
            .map(([u, v]) => [cx + u * w, cy + v * h]);
        const all = outline.concat(marks);
        const links = all.map(([x, y], i) => {
            const near = all.map((p, j) => [j, Math.hypot(p[0] - x, p[1] - y)]).filter(([j]) => j !== i)
                .sort((a, b) => a[1] - b[1]).slice(0, 3);
            return near.map(([j]) => `<line x1="${f(x)}" y1="${f(y)}" x2="${f(all[j][0])}" y2="${f(all[j][1])}"/>`).join('');
        }).join('');
        return blob(ctx, P.c[0], cx, cy, h * 1.5, 0.45)
            + `<path d="${smooth(outline, true)}" fill="${fade(P.c[1], 0.3)}"/>`
            + `<g stroke="${fade(P.light, 0.35)}" stroke-width="0.3">${links}</g>`
            + `<g filter="${ctx.glow(1)}">${all.map(([x, y], i) => `<circle cx="${f(x)}" cy="${f(y)}" r="${i < 16 ? 0.7 : 1.1}" fill="${i < 16 ? P.c[0] : P.accent}"/>`).join('')}</g>`
            + `<rect x="${f(cx - w - 8)}" y="${f(cy - h - 8)}" width="${f(w * 2 + 16)}" height="${f(h * 2 + 16)}" rx="2" fill="none" stroke="${fade(P.c[0], 0.8)}" stroke-width="0.6"/>`;
    },
    // Два профиля друг напротив друга и стрелки обмена.
    swap(ctx) {
        const P = ctx.palette;
        const left = _profile(28, 34, 1, false);
        const right = _profile(72, 34, 1, true);
        const arc = (y, flip) => `<path d="M34 ${y} Q50 ${y + (flip ? 9 : -9)} 66 ${y}" fill="none" stroke="${P.light}" stroke-width="1" stroke-linecap="round"/>`
            + `<polyline points="${flip ? pts([[37, y - 2.6], [34, y], [37.6, y + 1.6]]) : pts([[63, y - 2.6], [66, y], [62.4, y + 1.6]])}" fill="none" stroke="${P.light}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`;
        return blob(ctx, P.c[0], 28, 50, 34, 0.5) + blob(ctx, P.accent, 72, 50, 34, 0.5)
            + `<g filter="${ctx.shadow(1.6, 2.4, 0.5)}">`
            + `<path d="${left}" fill="${ctx.linear([[0, mix(P.c[0], P.light, 0.25)], [1, P.c[1]]], 10, 30, 46, 80)}"/>`
            + `<path d="${right}" fill="${ctx.linear([[0, mix(P.accent, P.light, 0.25)], [1, mix(P.accent, P.shade, 0.35)]], 90, 30, 54, 80)}"/></g>`
            + `<g filter="${ctx.glow(1)}">${arc(22, false)}${arc(86, true)}</g>`;
    },
    // Один предмет — четыре ракурса.
    multiview(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const kind = r.pick(['icosahedron', 'cube', 'octahedron']);
        const ax = r.range(0.2, 0.6);
        const ay = r.range(0, Math.PI);
        return times(4, (i) => {
            const x = 8 + (i % 2) * 44;
            const y = 8 + Math.floor(i / 2) * 44;
            return `<rect x="${x}" y="${y}" width="40" height="40" rx="3" fill="${fade(P.light, 0.05)}" stroke="${fade(P.light, 0.25)}" stroke-width="0.5"/>`
                + `<g filter="${ctx.shadow(1, 1.6, 0.4)}">${solidSvg(ctx, { kind, cx: x + 20, cy: y + 20, size: 13, ax: ax + (i === 3 ? 0.9 : 0), ay: ay + i * (Math.PI / 2) })}</g>`;
        });
    },
    // QR-код, который растворяется в картинке.
    qr(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const n = 25;
        const size = 76 / n;
        const x0 = 12;
        const y0 = 12;
        const finder = (gx, gy) => gx < 7 && gy < 7 ? [gx, gy] : gx >= n - 7 && gy < 7 ? [gx - n + 7, gy] : gx < 7 && gy >= n - 7 ? [gx, gy - n + 7] : null;
        const ink = mix(P.shade, P.c[1], 0.25);
        const modules = times(n * n, (i) => {
            const gx = i % n;
            const gy = Math.floor(i / n);
            const local = finder(gx, gy);
            const x = x0 + gx * size;
            const y = y0 + gy * size;
            if (local) {
                const [lx, ly] = local;
                const ring = Math.max(Math.abs(lx - 3), Math.abs(ly - 3));
                return ring === 3 || ring <= 1 ? `<rect x="${f(x)}" y="${f(y)}" width="${f(size + 0.05)}" height="${f(size + 0.05)}" fill="${ink}"/>` : '';
            }
            if (!r.chance(0.5)) return '';
            const d = Math.hypot(gx - n * 0.62, gy - n * 0.6) / n;
            if (d < 0.32) {
                const colour = [P.c[0], P.c[1], P.accent][r.int(0, 2)];
                return `<circle cx="${f(x + size / 2)}" cy="${f(y + size / 2)}" r="${f(size * (0.25 + d))}" fill="${colour}"/>`;
            }
            return `<rect x="${f(x)}" y="${f(y)}" width="${f(size + 0.05)}" height="${f(size + 0.05)}" rx="${f(size * 0.2)}" fill="${ink}"/>`;
        });
        return `<g filter="${ctx.shadow(2, 3, 0.5)}"><rect x="6" y="6" width="88" height="88" rx="4" fill="${mix(P.light, P.c[0], 0.12)}"/></g>`
            + `<circle cx="${f(x0 + n * size * 0.62)}" cy="${f(y0 + n * size * 0.6)}" r="${f(n * size * 0.34)}" fill="${ctx.radial(P.c[0], 0.6)}"/>`
            + modules;
    },
    // Общая волна расходится на отдельные дорожки.
    stems(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const lanes = 4;
        const colours = [P.c[0], P.c[1], P.accent, P.c[2]];
        const mixed = waveSvg(ctx, waveShape(r), 4, 50, 30, 18, fade(P.light, 0.85));
        const split = times(lanes, (i) => {
            const y = 20 + i * 20;
            return `<path d="M34 50 C44 50, 42 ${y}, 52 ${y}" stroke="${fade(colours[i], 0.7)}" stroke-width="0.8" fill="none"/>`
                + waveSvg(ctx, waveShape(r), 52, y, 44, 7.5, colours[i], 60);
        });
        return `<g filter="${ctx.glow(1.2)}">${mixed}${split}</g>`;
    },
    // Речь: слоги-всплески и звук от источника.
    voice(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const syllables = r.int(4, 6);
        const envelope = (u) => {
            const k = u * syllables;
            const local = k - Math.floor(k);
            return Math.sin(Math.PI * local) ** 1.6 * (0.5 + 0.5 * Math.abs(Math.sin(Math.floor(k) * 2.3 + 1)));
        };
        const arcs = times(3, (i) => {
            const radius = 6 + i * 4.5;
            const [sx, sy] = around(16, 50, radius, -50);
            const [ex, ey] = around(16, 50, radius, 50);
            return `<path d="M${f(sx)} ${f(sy)} A ${f(radius)} ${f(radius)} 0 0 1 ${f(ex)} ${f(ey)}" fill="none" stroke="${fade(P.c[0], 0.9 - i * 0.2)}" stroke-width="1.2" stroke-linecap="round"/>`;
        });
        return blob(ctx, P.c[1], 60, 50, 40, 0.4)
            + `<circle cx="16" cy="50" r="3.2" fill="${P.light}"/>`
            + `<g filter="${ctx.glow(1.4)}">${arcs}`
            + waveSvg(ctx, envelope, 34, 50, 60, 26, ctx.linear([[0, P.c[0]], [1, P.accent]], 34, 0, 94, 0), 120) + '</g>';
    },
    // Спектр и ноты.
    music(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const bars = 18;
        const shape = waveShape(r);
        const columns = times(bars, (i) => {
            const h = 8 + shape(i / (bars - 1)) * 36;
            return `<rect x="${f(8 + i * 4.8)}" y="${f(88 - h)}" width="3.4" height="${f(h)}" rx="1.2" fill="${mix(P.c[1], P.c[0], i / bars)}"/>`;
        });
        const note = (x, y, s, colour) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)}) rotate(-12)">`
            + `<ellipse cx="0" cy="0" rx="3.4" ry="2.4" fill="${colour}"/>`
            + `<rect x="2.6" y="-16" width="0.9" height="16" fill="${colour}"/>`
            + `<path d="M3.5 -16 C7 -14, 9 -12, 7.5 -7 C7.5 -10, 6 -12, 3.5 -12.5Z" fill="${colour}"/></g>`;
        return `<g filter="${ctx.glow(1.2)}">${columns}</g>`
            + `<g filter="${ctx.glow(1.6)}">${note(r.range(22, 34), r.range(30, 40), 1.3, P.light)}${note(r.range(52, 62), r.range(18, 28), 1, P.accent)}${note(r.range(72, 80), r.range(34, 44), 0.8, P.c[0])}</g>`;
    },
    // Звуковой эффект: вспышка-удар, ударные волны, импульсы.
    sfx(ctx) {
        const P = ctx.palette;
        const r = ctx.rand;
        const cx = r.range(42, 58);
        const cy = r.range(40, 52);
        const spikes = r.int(10, 16);
        const star = [];
        for (let i = 0; i < spikes * 2; i += 1) {
            star.push(around(cx, cy, i % 2 ? r.range(6, 9) : r.range(16, 26), (180 / spikes) * i));
        }
        const impulses = times(30, (i) => {
            const h = (i % 7 === 0 ? r.range(8, 14) : r.range(0.6, 3)) * (1 - i / 40);
            return `<rect x="${f(8 + i * 2.8)}" y="${f(84 - h)}" width="1.2" height="${f(h * 2)}" fill="${fade(P.c[1], 0.85)}"/>`;
        });
        return blob(ctx, P.accent, cx, cy, 40, 0.7)
            + times(3, (i) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(22 + i * 9)}" fill="none" stroke="${fade(P.c[0], 0.6 - i * 0.15)}" stroke-width="${f(1.6 - i * 0.4)}"/>`)
            + `<g filter="${ctx.glow(1.6)}"><polygon points="${pts(star)}" fill="${mix(P.light, P.accent, 0.25)}"/></g>`
            + `<g filter="${ctx.glow(0.8)}">${impulses}</g>`;
    },
    // Старый снимок слева, восстановленный — справа.
    restore(ctx) {
        const P = ctx.palette;
        const m = pictureModel(ctx);
        const r = ctx.rand;
        const clip = ctx.id();
        const sepia = ctx.id();
        ctx.defs.push(`<clipPath id="${clip}"><polygon points="0 0 58 0 42 ${BOX} 0 ${BOX}"/></clipPath>`);
        ctx.defs.push(`<filter id="${sepia}"><feColorMatrix type="matrix" values="0.39 0.77 0.19 0 0 0.35 0.69 0.17 0 0 0.27 0.53 0.13 0 0 0 0 0 1 0"/></filter>`);
        const scratches = times(9, () => {
            const x = r.range(2, 48);
            return `<line x1="${f(x)}" y1="${f(r.range(0, 40))}" x2="${f(x + r.range(-4, 4))}" y2="${f(r.range(50, 100))}" stroke="${fade('#FFFFFF', r.range(0.15, 0.4))}" stroke-width="${f(r.range(0.2, 0.5))}"/>`;
        });
        return `<g filter="${ctx.shadow(1.6, 2.4, 0.5)}">${pictureSvg(ctx, m, 8, 8, 84, 84, 3)}</g>`
            + `<g clip-path="url(#${clip})"><g filter="url(#${sepia})">${pictureSvg(ctx, m, 8, 8, 84, 84, 3)}</g>${scratches}</g>`
            + `<g filter="${ctx.glow(1.2)}"><line x1="58" y1="8" x2="42" y2="92" stroke="${P.light}" stroke-width="0.9"/></g>`;
    },
    // Мазки кисти поверх картинки и палитра образцов.
    restyle(ctx, family) {
        const P = ctx.palette;
        const r = ctx.rand;
        const m = pictureModel(ctx);
        const count = r.int(3, 5);
        const strokes = times(count, (i) => {
            const y = 18 + (i * 58) / count + r.range(-4, 4);
            const line = _curve([[r.range(2, 18), y + r.range(-12, 12)], [r.range(38, 62), y + r.range(-22, 22)], [r.range(82, 99), y + r.range(-12, 12)]], 24);
            const width = r.range(3.5, 7);
            const colour = [P.c[0], P.accent, P.c[1], P.light, P.c[2]][i];
            // Ворс: тонкие линии вдоль мазка, светлее и темнее основы.
            const bristles = times(7, (k) => {
                const shift = (k / 6 - 0.5) * width * 1.4;
                const hair = line.map(([x, yy], j) => {
                    const taper = Math.sin((Math.PI * (j + 0.5)) / line.length) ** 0.7;
                    return [x, yy + shift * taper];
                });
                return `<polyline points="${pts(hair.slice(r.int(0, 3), hair.length - r.int(0, 3)))}" fill="none" stroke="${fade(k % 2 ? P.light : P.shade, 0.18)}" stroke-width="${f(r.range(0.25, 0.6))}" stroke-linecap="round"/>`;
            });
            const stroke = _brush(line, width);
            return `<path d="${stroke}" fill="${fade(colour, 0.9)}"/>${bristles}`;
        });
        const swatches = times(4, (i) => `<circle cx="${f(62 + i * 8)}" cy="86" r="3.2" fill="${[P.c[0], P.c[1], P.accent, P.c[2]][i]}" stroke="${fade(P.light, 0.6)}" stroke-width="0.4"/>`);
        return `<g opacity="0.75">${pictureSvg(ctx, m, 0, 0, BOX, BOX, 0)}</g>`
            + `<g transform="rotate(${f(r.range(-30, 30))} 50 48)" filter="${ctx.shadow(1, 1.6, 0.45)}">${strokes}</g>`
            + `<g filter="${ctx.shadow(0.8, 1.2, 0.5)}">${swatches}</g>`
            + (family === 'video' ? _filmEdge(ctx) : '');
    },
    // Модели: стопка «картриджей»-файлов, подключённых к узлу.
    models(ctx) {
        const P = ctx.palette;
        const slab = (y, colour) => {
            const top = [[50, y - 7], [72, y], [50, y + 7], [28, y]];
            const front = [[28, y], [50, y + 7], [50, y + 12], [28, y + 5]];
            const side = [[72, y], [50, y + 7], [50, y + 12], [72, y + 5]];
            return `<polygon points="${pts(front)}" fill="${mix(colour, P.shade, 0.35)}"/>`
                + `<polygon points="${pts(side)}" fill="${mix(colour, P.shade, 0.6)}"/>`
                + `<polygon points="${pts(top)}" fill="${mix(colour, P.light, 0.2)}" stroke="${fade(P.light, 0.45)}" stroke-width="0.35"/>`
                + `<line x1="31" y1="${f(y + 3)}" x2="38" y2="${f(y + 5.2)}" stroke="${fade(P.light, 0.7)}" stroke-width="1" stroke-linecap="round"/>`;
        };
        return blob(ctx, P.c[0], 50, 50, 46, 0.45)
            + `<g filter="${ctx.shadow(1.6, 2.4, 0.5)}">${slab(66, P.c[2])}${slab(52, P.c[1])}${slab(38, P.c[0])}</g>`
            + `<g filter="${ctx.glow(1)}"><path d="M50 26V12 M50 12H82 M82 12V20" stroke="${P.accent}" stroke-width="0.8" fill="none"/>`
            + `<circle cx="82" cy="22" r="2.4" fill="${P.accent}"/><circle cx="50" cy="26" r="1.4" fill="${P.light}"/></g>`;
    },
};

export { MOTIFS };
