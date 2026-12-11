/* Corolla Gleam — vanilla port of the Originkit React component (WebGL2).
   Usage: const g = createCorolla(el, props); g.set(props); g.destroy();
   Draws only while on screen and moving; resolution steps down on slow devices. */

const STAGE_H = 800, MAX_BLADES = 41, CONTENT_ASPECT = 1.0, RING_FIT = 352, CONTACT_W = 24, FOLD_A = 75;

const DEFAULT_ADVANCED = {
  bladeWidth: 282, bladeLength: 600, thickness: 26, bevel: 3.5, tailLength: 120, pivotY: 400, fanAngle: 180, twistGain: 100,
  pinkColor: "#B51F66", deepColor: "#3300CC", lightColor: "#B0A8EC", tealColor: "#008989", hotColor: "#F6DDA8",
  filmShift: 30, rimFilm: 50, rimTop: 0, teal: 60, shadow: 0, contact: 45, specular: 70, shininess: 60, sheen: 25,
  grain: 0, vignette: 0, cycleMs: 6000, staggerMs: 80, wobble: 3, sway: 4, lightTravel: 100,
};
const DEFAULTS = { warm: "#D9703E", cool: "#5B61CF", count: 27, innerRadius: 22, scale: 100, hover: 100, breathe: 60, speed: 50, spin: 10 };

const FILM_S = [0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9];
const FACE_C = [0.1998, 0.3677, 0.5051, 0.6153, 0.7027, 0.7713];
const WALL_C = [1.0, 0.9798, 0.9299, 0.8631, 0.7883, 0.7115, 0.6365, 0.56, 0.49, 0.4, 0.29, 0.0];
const rep = (s, n = 9) => Array(n).fill(s);
const RECIPES = {
  faceL: [
    ["TK 0.85 0.95", "WK 0.85 0.50", "WP 0.15 0.25", "WK 0.55 1.20", "WK 0.55 1.20", "WK 0.30 1.30", "WK 0.30 1.30", "WP 0.15 0.80", "WP 0.35 0.85"],
    ["DT 0.10 0.20", "DK 0.70 1.15", "PD 0.95 0.45", "DK 0.20 0.60", "WD 0.95 0.60", "PD 0.85 0.80", "PD 0.80 0.60", "PD 0.85 0.40", "PD 0.75 0.55"],
    ["DT 0.40 0.70", "DT 0.40 0.70", "DT 0.50 0.95", "DT 0.55 1.10", "DT 0.50 1.10", "CD 0.35 1.05", "DL 0.20 1.05", "DL 0.30 1.00", "DL 0.50 1.05"],
    ["LT 0.55 0.65", "LT 0.55 0.65", "LT 0.55 0.65", "DT 0.90 0.90", "CT 0.45 1.00", "CT 0.30 1.15", "CL 0.45 0.95", "CL 0.40 1.00", "CL 0.65 1.05"],
    ["CT 0.60 0.90", "CT 0.60 0.90", "CT 0.60 0.90", "CT 0.60 0.90", "CT 0.45 1.00", "CT 0.30 1.05", "CL 0.30 0.95", "CL 0.45 1.00", "CL 0.75 1.00"],
    rep("DL 0.70 0.95"),
  ],
  faceR: [
    ["CK 0.90 0.95", "WK 0.70 0.40", "WP 0.30 0.50", "WK 0.35 1.20", "WK 0.35 1.20", "WL 0.35 0.95", "WL 0.35 0.95", "WK 0.15 1.10", "WP 0.20 0.90"],
    ["DK 0.90 0.70", "DK 0.85 1.30", "DK 0.70 1.25", "PD 0.85 0.55", "PD 0.85 0.65", "PD 0.80 0.60", "DK 0.80 1.20", "WD 0.90 0.20", "PD 0.60 0.25"],
    ["DT 0.30 0.50", "DT 0.30 0.50", "DT 0.40 0.75", "DT 0.45 0.95", "DT 0.45 0.85", "CD 0.50 0.90", "CD 0.05 0.70", "DL 0.55 0.55", "DL 0.40 0.95"],
    ["DT 0.80 0.75", "DT 0.80 0.75", "DT 0.80 0.75", "DT 0.90 0.80", "CT 0.45 0.85", "CT 0.15 1.05", "CL 0.50 0.85", "LT 0.15 0.75", "DL 0.80 1.00"],
    ["CT 0.60 0.90", "CT 0.60 0.90", "CT 0.60 0.90", "CT 0.60 0.90", "CT 0.45 1.00", "CT 0.30 1.05", "CL 0.30 0.95", "CL 0.45 1.00", "CL 0.75 1.00"],
    rep("CP 0.05 1.05"),
  ],
  wallL: [
    ["CL 0.75 0.90", "WP 0.20 1.00", "WP 0.90 1.20", "PD 0.20 1.30", "PD 0.40 1.20", "PD 0.25 0.95", "PD 0.25 1.15", "PD 0.25 1.30", "WH 0.30 0.95"],
    ["LT 0.15 1.00", "WP 0.30 1.00", "WP 0.45 1.10", "PD 0.10 1.20", "PD 0.40 0.95", "PK 0.50 1.25", "WP 0.60 0.85", "WP 0.25 1.00", "WH 0.35 0.95"],
    ["CH 0.55 1.15", "WP 0.30 1.00", "WP 0.20 1.10", "WH 0.05 1.00", "WT 0.30 1.00", "WT 0.20 0.60", "WP 0.20 0.75", "WK 0.15 1.15", "LH 0.65 0.85"],
    ["WP 0.55 1.15", "WP 0.55 1.15", "WD 0.15 1.20", "WL 0.20 1.10", "LH 0.90 0.75", "WT 0.60 1.15", "WT 0.50 0.70", "WP 0.05 0.70", "PH 0.75 0.85"],
    ["PD 0.10 0.95", "PD 0.10 0.95", "PD 0.10 0.95", "PD 0.10 0.95", "PD 0.20 1.15", "WD 0.40 1.15", "LH 0.10 0.70", "CT 0.35 0.85", "WH 0.15 0.85"],
    [...rep("WP 0.20 0.85", 7), "WT 0.20 0.95", "WT 0.20 0.95"],
    [...rep("WP 0.20 0.85", 7), "WT 0.20 0.95", "WT 0.20 0.95"],
    rep("LH 0.50 0.35"), rep("DT 0.80 0.40"), rep("PD 0.60 0.30"), rep("WT 0.20 0.80"), rep("WL 0.80 0.90"),
  ],
  wallR: [
    ["CL 0.75 0.90", "WP 0.20 1.00", "WP 0.90 1.20", "PD 0.20 1.30", "PD 0.40 1.20", "PD 0.25 0.95", "PD 0.25 1.15", "PD 0.25 1.30", "WH 0.30 0.95"],
    ["DH 0.40 1.05", "WT 0.20 1.15", "PH 0.25 0.95", "WP 0.90 1.15", "WP 0.80 1.05", "WP 0.80 1.00", "WP 0.95 1.10", "PD 0.15 1.25", "WT 0.25 1.30"],
    ["LT 0.15 0.85", "WT 0.20 1.15", "WT 0.40 1.30", "WT 0.20 1.10", "WK 0.10 1.15", "WP 0.10 1.00", "WP 0.20 1.00", "WP 0.15 1.00", "CH 0.65 1.10"],
    ["WH 0.55 0.95", "WH 0.55 0.95", "TH 0.90 0.90", "TH 0.75 0.90", "CH 0.85 0.80", "WH 0.75 0.90", "WH 0.50 1.00", "WT 0.15 1.20", "WC 0.25 1.10"],
    ["WL 0.50 1.00", "WL 0.50 1.00", "WL 0.50 1.00", "WL 0.50 1.00", "CH 0.60 1.05", "CH 0.40 1.10", "PL 0.95 0.95", "WL 0.80 1.05", "DH 0.80 0.90"],
    [...rep("LT 0.20 1.00", 7), "CL 0.65 0.95", "CL 0.65 0.95"],
    [...rep("LT 0.20 1.00", 7), "CL 0.65 0.95", "CL 0.65 0.95"],
    rep("LH 0.50 0.35"), rep("DT 0.80 0.40"), rep("PD 0.60 0.30"), rep("WT 0.20 0.80"), rep("WL 0.80 0.90"),
  ],
};
const RING = { S: 0.65, SIG: 0.07, AMOUNT: 0.65, HUE0: 0.36, HUE1: -0.3, LIFT: 0.4, C: 0.28 };

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const CC = new Map();
function parseColor(input, fallback) {
  const key = typeof input === "string" ? input.trim() : "";
  if (CC.has(key)) return CC.get(key);
  let out = null, m = key.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
    if (h.length >= 6) out = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  if (!out && (m = key.match(/^rgba?\(([^)]+)\)$/i))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (p.length >= 3) out = [p[0] / 255, p[1] / 255, p[2] / 255];
  }
  if (!out) out = key === fallback ? [0, 0, 0] : parseColor(fallback, fallback);
  CC.set(key, out);
  return out;
}
const mixRGB = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scaleRGB = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

const TAB_W = 32, TAB_ROWS = 32, TAB_S0 = 0.2, TAB_S1 = 1.0;
function swatch(p, k) {
  return { W: p.warm, C: p.cool, P: p.pink, D: p.deep, L: p.lite, T: p.teal, H: p.hot }[k] || [0, 0, 0];
}
function recipe(p, r) {
  const [ab, t, g] = r.split(" ");
  return scaleRGB(mixRGB(swatch(p, ab[0]), swatch(p, ab[1]), parseFloat(t)), parseFloat(g));
}
function lerpTable(st, rows, c, k) {
  const n = st.length, asc = st[n - 1] > st[0];
  let i = 0;
  while (i < n - 2 && (asc ? c > st[i + 1] : c < st[i + 1])) i++;
  const t = clamp((c - st[i]) / (st[i + 1] - st[i]), 0, 1);
  return mixRGB(rows[i][k], rows[i + 1][k], t);
}
function bakeTables(p, out) {
  const tabs = [[RECIPES.faceL, FACE_C], [RECIPES.faceR, FACE_C], [RECIPES.wallL, WALL_C], [RECIPES.wallR, WALL_C]];
  for (let t = 0; t < 4; t++) {
    const [rec, st] = tabs[t];
    const rows = rec.map((row) => row.map((r) => recipe(p, r)));
    const c0 = st[0], c1 = st[st.length - 1];
    for (let y = 0; y < TAB_ROWS; y++) {
      const c = c0 + ((c1 - c0) * y) / (TAB_ROWS - 1);
      const keys = FILM_S.map((_, k) => lerpTable(st, rows, c, k));
      for (let x = 0; x < TAB_W; x++) {
        const sv = TAB_S0 + ((TAB_S1 - TAB_S0) * x) / (TAB_W - 1);
        let k = 0;
        while (k < FILM_S.length - 2 && sv > FILM_S[k + 1]) k++;
        const f = clamp((sv - FILM_S[k]) / (FILM_S[k + 1] - FILM_S[k]), 0, 1);
        const col = mixRGB(keys[k], keys[k + 1], f);
        const o = ((t * TAB_ROWS + y) * TAB_W + x) * 4;
        for (let ch = 0; ch < 3; ch++) out[o + ch] = Math.round(clamp(col[ch], 0, 1) * 255);
        out[o + 3] = 255;
      }
    }
  }
}

const SLAB_VS = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uSA[${MAX_BLADES}];
uniform vec4 uSB[${MAX_BLADES}];
uniform vec4 uSC[${MAX_BLADES}];
uniform vec4 uGeo;
uniform vec2 uPivot;
uniform vec4 uMap;
uniform vec4 uPl;
uniform vec4 uPl2;
uniform vec4 uPl3;
uniform vec3 uRes;
uniform vec2 uShade;
out vec2 vP;
flat out vec4 vA;
flat out vec4 vB;
flat out vec4 vC;
void main() {
    int id = gl_VertexID / 6;
    int c = gl_VertexID - id * 6;
    int corner = c < 3 ? c : (c == 3 ? 2 : (c == 4 ? 1 : 3));
    vec4 A = uSA[id];
    vec4 B = uSB[id];
    vec4 C = uSC[id];
    vec2 u = A.xy;
    vec2 nO = B.x * vec2(u.y, -u.x);
    float pad = 4.0 / uMap.w + uShade.y;
    float r0 = uGeo.w + C.x;
    float s = (corner >> 1) == 0 ? r0 - pad : r0 + uGeo.y + pad;
    float k = ((corner & 1) == 0 ? -1.0 : 1.0) * (B.y + pad);
    vec2 local = s * u + k * nO;
    vP = local;
    vA = A;
    vB = B;
    vC = C;
    vec2 px = uMap.xy + uPivot * uMap.z + local * uMap.w;
    vec2 rel = px - uPl.xy;
    float D = uRes.z;
    float x2 = rel.x * uPl3.x - rel.y * uPl2.w * uPl3.y;
    float y2 = rel.y * uPl2.z;
    float w = max((D + rel.y * uPl2.w * uPl3.x + rel.x * uPl3.y) / D, 0.05);
    vec2 r = vec2(uPl2.x * x2 + uPl2.y * y2, -uPl2.y * x2 + uPl2.x * y2);
    vec2 scr = r + (uPl.xy + uPl.zw) * w;
    gl_Position = vec4(scr / uRes.xy * 2.0 - w, 0.0, w);
}`;

const SLAB_FS = `#version 300 es
precision highp float;
precision highp int;
in vec2 vP;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vC;
uniform vec4 uGeo;
uniform vec4 uGeo2;
uniform sampler2D uTab;
uniform vec4 uTabC;
uniform vec4 uFilm;
uniform vec4 uRing;
uniform vec4 uRing2;
uniform vec3 uLite;
uniform vec3 uHot;
uniform vec3 uPink;
uniform vec3 uWarm;
uniform vec3 uLight;
uniform vec4 uLook;
uniform vec2 uShade;
out vec4 outColor;
const float PI = 3.14159265;
vec3 film(float row0, float c, float sl) {
    float u = (0.5 + clamp(sl, 0.0, 1.0) * 31.0) / 32.0;
    float v = (row0 + 0.5 + clamp(c, 0.0, 1.0) * 31.0) / 128.0;
    return textureLod(uTab, vec2(u, v), 0.0).rgb;
}
vec3 film2(float row0, float c, float sl, float side) {
    if (side <= 0.001) return film(row0, c, sl);
    if (side >= 0.999) return film(row0 + 32.0, c, sl);
    return mix(film(row0, c, sl), film(row0 + 32.0, c, sl), side);
}
float sdEllipse(vec2 p, vec2 ab) {
    p = abs(p);
    if (abs(ab.x - ab.y) < 1e-3 * ab.y) return length(p) - ab.x;
    if (p.x > p.y) { p = p.yx; ab = ab.yx; }
    float l = ab.y * ab.y - ab.x * ab.x;
    float m = ab.x * p.x / l;
    float m2 = m * m;
    float n = ab.y * p.y / l;
    float n2 = n * n;
    float c = (m2 + n2 - 1.0) / 3.0;
    float c3 = c * c * c;
    float q = c3 + m2 * n2 * 2.0;
    float d = c3 + m2 * n2;
    float g = m + m * n2;
    float co;
    if (d < 0.0) {
        float h = acos(clamp(q / c3, -1.0, 1.0)) / 3.0;
        float s = cos(h);
        float t = sin(h) * sqrt(3.0);
        float rx = sqrt(max(-c * (s + t + 2.0) + m2, 0.0));
        float ry = sqrt(max(-c * (s - t + 2.0) + m2, 0.0));
        co = (ry + sign(l) * rx + abs(g) / max(rx * ry, 1e-12) - m) / 2.0;
    } else {
        float h = 2.0 * m * n * sqrt(d);
        float s = sign(q + h) * pow(abs(q + h), 1.0 / 3.0);
        float u = sign(q - h) * pow(abs(q - h), 1.0 / 3.0);
        float rx = -s - u - c * 4.0 + 2.0 * m2;
        float ry = (s - u) * sqrt(3.0);
        float rm = sqrt(rx * rx + ry * ry);
        co = (ry / sqrt(max(rm - rx, 1e-12)) + 2.0 * g / max(rm, 1e-12) - m) / 2.0;
    }
    co = clamp(co, 0.0, 1.0);
    vec2 r = ab * vec2(co, sqrt(1.0 - co * co));
    return length(r - p) * sign(p.y - r.y);
}
void main() {
    vec2 u = vA.xy;
    float st = vA.z;
    float ct = vA.w;
    vec2 nO = vB.x * vec2(u.y, -u.x);
    float s = dot(vP, u);
    float k = dot(vP, nO);
    float px = max(sqrt(length(dFdx(vP)) * length(dFdy(vP))), 1e-4);
    float R = uGeo.x;
    float L = uGeo.y;
    float B = 0.5 * uGeo.z;
    float rho = clamp(max(uGeo2.x, 0.8 * px), 1e-3, min(B, R) - 1e-3);
    float r0 = uGeo.w + vC.x;
    float dsg = s - (r0 + 0.5 * L);
    float capS = dsg < 0.0 ? -1.0 : 1.0;
    float dc = abs(dsg) - (0.5 * L - R);
    float Rp = R - rho;
    float Bp = B - rho;
    float dcc = min(dc, Rp);
    float Ap = dc > 0.0 ? sqrt(max(Rp * Rp - dcc * dcc, 0.0)) : Rp;
    float eps = min(0.25 * px, 0.5 * Bp * ct + 1e-4);
    float ea = Rp * st + eps;
    float xk = max(abs(k) - (Bp * ct - eps), 0.0);
    float dcore = xk - ea;
    if (dc > 0.5 * px) {
        vec2 ep = vec2(xk, dc);
        vec2 er = vec2(ea, Rp);
        float k0 = length(ep / er);
        float k1 = max(length(ep / (er * er)), 1e-6);
        dcore = k0 * (k0 - 1.0) / k1;
        if (abs(dcore - rho) < 4.0 * px + 0.3 * abs(dcore) || ea < 6.0 * px) dcore = sdEllipse(ep, er);
    }
    float dist = dcore - rho;
    float cov = clamp(0.5 - dist / px, 0.0, 1.0);
    if (!(cov >= 0.0 && cov <= 1.0)) cov = 0.0;
    if (cov <= 0.0) {
        float sh = uShade.x * pow(1.0 - clamp(dist / max(uShade.y, 1e-3), 0.0, 1.0), 2.0);
        if (!(sh > 0.004)) discard;
        outColor = vec4(0.0, 0.0, 0.0, sh);
        return;
    }
    vec3 p3 = vec3(nO, 0.0);
    vec3 u3 = vec3(u, 0.0);
    vec3 w3 = st * p3 + vec3(0.0, 0.0, ct);
    vec3 n3 = ct * p3 - vec3(0.0, 0.0, st);
    float dcp = max(dc, 0.0);
    vec3 Wn = normalize(Ap * w3 + capS * dcp * u3 + 1e-4 * w3);
    vec3 Wi = normalize(-Ap * w3 + capS * dcp * u3 - 1e-4 * w3);
    float tau = atan(st, ct);
    float kF0 = -Ap * st - B * ct;
    float kF1 = Ap * st - B * ct;
    float kW0 = (Ap + rho) * st - Bp * ct;
    float kW1 = (Ap + rho) * st + Bp * ct;
    float sAl = clamp(0.2 + 0.8 * (s - r0) / L, 0.0, 1.0);
    float phase = uGeo2.z * 2.0 * PI;
    float travel = uGeo2.w;
    float side = vB.z;
    float sF = 0.6 + (sAl - 0.6) * uFilm.x + 0.025 * travel * sin(phase - sAl * 3.0);
    float sl = (sF - ${TAB_S0.toFixed(2)}) / ${(TAB_S1 - TAB_S0).toFixed(2)};
    int part = k < kF0 ? 0 : (k <= kF1 ? 1 : (k < kW0 ? 2 : (k <= kW1 ? 3 : 4)));
    float capIn = smoothstep(0.0, 0.6, dcp / R);
    vec3 face = vec3(0.0);
    vec3 wall = vec3(0.0);
    float cf = st;
    float lf = clamp((k - kF0) / max(kF1 - kF0, 1e-3), 0.0, 1.0);
    if (part <= 2) {
        float ci = (cf + uFilm.w - uTabC.x) / (uTabC.y - uTabC.x);
        face = film2(0.0, ci, sl, side);
        if (cf < 0.42) face *= mix(1.0, clamp(exp(1.6 * (0.5 - lf)), 0.45, 1.35), 1.0 - smoothstep(0.25, 0.42, cf));
        if (cf < uRing2.z + 0.06) {
            float rr = (sF - uRing.x - 0.02 * travel * sin(phase)) / uRing.y;
            float g = exp(-rr * rr) * uRing.z * (1.0 - smoothstep(uRing2.z - 0.06, uRing2.z + 0.06, cf));
            vec3 rb = 0.5 + 0.5 * cos(2.0 * PI * (uRing.w + uRing2.x * rr + vec3(0.0, 1.0 / 3.0, 2.0 / 3.0)));
            rb = uRing2.y + (1.0 - uRing2.y) * 0.9 * rb;
            face = mix(face, rb, clamp(g, 0.0, 1.0));
        }
        if (abs(cf - 0.37) < 0.24) {
            float dk = exp(-pow((cf - 0.37) / 0.08, 2.0)) * pow(1.0 - lf, 5.0) * smoothstep(0.55, 0.8, sF);
            face = mix(face, uWarm * vec3(0.48, 0.03, 0.05), clamp(dk * 1.2, 0.0, 1.0));
        }
        face *= mix(0.35, 1.0, smoothstep(0.0, max(uGeo2.y, 1e-3), (s - r0) / L));
    }
    if (part >= 2 || capIn > 0.0) {
        float wi = (Wn.z - uFilm.y + uFilm.w - uTabC.z) / (uTabC.w - uTabC.z);
        wall = film2(64.0, wi, sl, side);
        wall = mix(wall, uLite, clamp(uFilm.z, 0.0, 1.0) * smoothstep(0.9, 1.0, sAl));
    }
    vec3 N;
    vec3 col;
    float bev = 0.0;
    if (part == 0) {
        float phi = max(tau - acos(clamp((-(Ap * st + Bp * ct) - k) / rho, -1.0, 1.0)), 0.0);
        N = cos(phi) * (-n3) + sin(phi) * Wi;
        float a = tau > 1e-3 ? phi / tau : 1.0;
        col = mix(face * (1.0 - 0.55 * a), wall, a * capIn);
        bev = 0.35 * sin(PI * clamp(0.3 + 0.7 * a, 0.0, 1.0));
    } else if (part == 1) {
        N = -n3;
        col = face;
    } else if (part == 2) {
        float phi = clamp(acos(clamp((Ap * st - Bp * ct - k) / rho, -1.0, 1.0)) - tau, 0.0, 0.5 * PI);
        N = cos(phi) * (-n3) + sin(phi) * Wn;
        float a = phi / (0.5 * PI);
        float m = sin(PI * a);
        float capT = smoothstep(0.2, 0.7, dcp / R);
        col = mix(face, wall, smoothstep(0.25, 0.75, a)) * (1.0 - 0.6 * m * m * smoothstep(0.25, 0.5, st) * (1.0 - capT));
        bev = m * mix(1.0 - smoothstep(0.2, 0.45, st), 0.6, capT);
    } else if (part == 3) {
        N = Wn;
        col = wall;
    } else {
        float phi = clamp(asin(clamp((k - (Ap * st + Bp * ct)) / rho, -1.0, 1.0)) - tau, 0.0, 0.5 * PI);
        N = cos(phi) * Wn + sin(phi) * n3;
        float a = phi / max(0.5 * PI - tau, 1e-3);
        float capT = smoothstep(0.3, 0.9, dcp / R);
        col = mix(wall, uPink, smoothstep(0.0, 0.5, a) * (1.0 - capT)) * (1.0 - 0.8 * (1.0 - capT) * smoothstep(0.45, 1.0, a));
        bev = 0.6 * sin(PI * clamp(a * 1.6, 0.0, 1.0)) * (1.0 - smoothstep(0.2, 0.45, st));
    }
    float lit = clamp(dot(N, uLight) * 0.5 + 0.5, 0.0, 1.0);
    col *= mix(1.0 - uLook.x, 1.0, lit);
    float shin = max(uLook.z, 1.0);
    vec3 H = normalize(uLight + vec3(0.0, 0.0, 1.0));
    float glint = pow(max(dot(N, H), 0.0), 6.0);
    col += uHot * uLook.y * pow(max(bev, 0.0), 1.0 + shin * 0.05) * (0.35 + 0.75 * glint);
    col += uHot * uLook.y * 0.04 * pow(max(dot(N, H), 0.0), shin);
    col += uHot * uLook.y * vB.w * 0.8 * max(bev, 0.0) * (0.5 + 0.5 * glint);
    col *= 1.0 + 0.15 * vB.w;
    col = clamp(col, 0.0, 1.0);
    if (any(isnan(col))) col = vec3(0.0);
    outColor = vec4(col * cov, cov);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src); gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn("CorollaGleam shader:", gl.getShaderInfoLog(sh)); return null; }
  return sh;
}
function link(gl, vs, fs) {
  const a = compile(gl, gl.VERTEX_SHADER, vs), b = compile(gl, gl.FRAGMENT_SHADER, fs);
  if (!a || !b) return null;
  const p = gl.createProgram();
  gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("CorollaGleam link:", gl.getProgramInfoLog(p)); return null; }
  return p;
}
const UNI = ["uSA[0]", "uSB[0]", "uSC[0]", "uGeo", "uPivot", "uMap", "uPl", "uPl2", "uPl3", "uRes", "uShade", "uGeo2", "uTab",
  "uTabC", "uFilm", "uRing", "uRing2", "uLite", "uHot", "uPink", "uWarm", "uLight", "uLook"];

function stepSpring(sp, target, dt, t) {
  const w = 5.8 / Math.max(t, 1e-3);
  let left = dt;
  while (left > 1e-6) {
    const h = Math.min(left, 0.004);
    sp.v += (w * w * (target - sp.x) - 2 * w * sp.v) * h;
    sp.x += sp.v * h; left -= h;
  }
  if (Math.abs(target - sp.x) < 1e-4 && Math.abs(sp.v) < 1e-3) { sp.x = target; sp.v = 0; }
}
const QUALITY = [1, 0.85, 0.72, 0.6];
const MAX_PIXELS = 2.6e6;

export function createCorolla(root, props = {}) {
  let live = null;
  const set = (p) => {
    live = { ...DEFAULTS, ...p, pl: { x: 0, y: 0, angle: 0, tilt: 0, ...(p.placement || {}) }, adv: { ...DEFAULT_ADVANCED, ...(p.advanced || {}) } };
    dirty = true; wake();
  };
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  root.style.position = root.style.position || "relative";
  root.style.touchAction = "pan-y";
  root.appendChild(canvas);

  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) { canvas.remove(); root.classList.add("no-webgl2"); return { set() {}, destroy() {} }; }
  const prog = link(gl, SLAB_VS, SLAB_FS);
  if (!prog) { canvas.remove(); root.classList.add("no-webgl2"); return { set() {}, destroy() {} }; }
  const U = {};
  for (const n of UNI) U[n] = gl.getUniformLocation(prog, n);
  const vao = gl.createVertexArray();
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TAB_W, TAB_ROWS * 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const tabBytes = new Uint8Array(TAB_W * TAB_ROWS * 16);
  let palKey = "";
  const sa = new Float32Array(MAX_BLADES * 4), sb = new Float32Array(MAX_BLADES * 4), scc = new Float32Array(MAX_BLADES * 4);
  const ta = new Float32Array(MAX_BLADES * 4), tb4 = new Float32Array(MAX_BLADES * 4), tc = new Float32Array(MAX_BLADES * 4);
  const order = new Uint8Array(MAX_BLADES), front = new Float32Array(MAX_BLADES);

  let cssW = 1, cssH = 1, qLevel = 0, wantW = 1, wantH = 1;
  const requestSize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 900 ? 1.5 : 2);
    let k = dpr * QUALITY[qLevel];
    const px = cssW * cssH * k * k;
    if (px > MAX_PIXELS) k *= Math.sqrt(MAX_PIXELS / px);
    wantW = Math.max(1, Math.round(cssW * k)); wantH = Math.max(1, Math.round(cssH * k));
    dirty = true; wake();
  };
  const ro = new ResizeObserver(() => { cssW = Math.max(1, root.clientWidth); cssH = Math.max(1, root.clientHeight); requestSize(); });
  ro.observe(root);
  let onScreen = false;
  const io = new IntersectionObserver((es) => { for (const e of es) onScreen = e.isIntersecting; if (onScreen) wake(); }, { rootMargin: "100px" });
  io.observe(root);
  const onVis = () => { if (!document.hidden) wake(); };
  document.addEventListener("visibilitychange", onVis);
  const mq = matchMedia("(prefers-reduced-motion: reduce)");

  const ptr = { cx: 0, cy: 0, moved: false, over: false, down: false, u: 0.5, v: 0.5 };
  const onMove = (e) => { ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.moved = true; ptr.over = true; wake(); };
  const onLeave = () => { ptr.over = false; ptr.down = false; wake(); };
  const onDown = (e) => { ptr.down = true; onMove(e); };
  const onUp = (e) => { ptr.down = false; if (e.pointerType === "touch") ptr.over = false; wake(); };
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerenter", onMove);
  root.addEventListener("pointerleave", onLeave);
  root.addEventListener("pointerdown", onDown);
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onUp);

  let raf = 0, running = false, dirty = true, lastDraw = -1, clock = 0, spinDeg = 0, tX = 0, tY = 0;
  const spX = { x: 0, v: 0 }, spY = { x: 0, v: 0 }, spOver = { x: 0, v: 0 }, spDown = { x: 0, v: 0 }, spPu = { x: 0.5, v: 0 }, spPv = { x: 0.5, v: 0 };
  const gaps = []; let goodSince = 0;
  function wake() { if (running || !live) return; running = true; lastDraw = -1; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); raf = 0; }

  // simple resolution ladder: step down if frames take >22 ms, back up after 5 s of headroom
  function ladder(now) {
    if (gaps.length < 30) return;
    const s = gaps.slice().sort((a, b) => a - b), m = s[s.length >> 1];
    gaps.length = 0;
    if (m > 22 && qLevel < QUALITY.length - 1) { qLevel++; goodSince = now; requestSize(); }
    else if (m < 17.5 && qLevel > 0 && now - goodSince > 5000) { qLevel--; goodSince = now; requestSize(); }
  }

  function loop(now) {
    raf = 0;
    if (!running) return;
    if (gl.isContextLost() || document.hidden || !onScreen) { running = false; return; }
    raf = requestAnimationFrame(loop);
    const reduced = mq.matches;
    const animating = !reduced && live.speed > 0 && (live.breathe > 0 || live.spin !== 0 || live.adv.lightTravel > 0);
    const busy = spX.v || spY.v || spOver.v || spDown.v || spPu.v || spPv.v || spOver.x !== (ptr.over ? 1 : 0);
    if (!animating && !busy && !dirty && !ptr.moved) { running = false; return; }
    const dt = lastDraw < 0 ? 0 : Math.min((now - lastDraw) / 1000, 0.1);
    if (lastDraw >= 0 && now - lastDraw < 250) gaps.push(now - lastDraw);
    lastDraw = now;
    const adv = live.adv;
    const hov = reduced ? 0 : Math.max(0, live.hover) / 50;
    if (ptr.moved && ptr.over) {
      const r = root.getBoundingClientRect();
      ptr.u = (ptr.cx - r.left) / Math.max(r.width, 1);
      ptr.v = (ptr.cy - r.top) / Math.max(r.height, 1);
    }
    ptr.moved = false;

    const bw = wantW, bh = wantH;
    const Sbuf = Math.min(bh, bw / CONTENT_ASPECT);
    const stageU = Sbuf / STAGE_H;
    const originX = bw / 2, originY = (bh - Sbuf) / 2;
    const pl = live.pl;
    const ang = (clamp(pl.angle, -180, 180) * Math.PI) / 180, ca = Math.cos(ang), sA = Math.sin(ang);
    const offX = (clamp(pl.x, -200, 200) / 100) * bw, offY = (-clamp(pl.y, -200, 200) / 100) * bh;
    const persp = 3 * Sbuf, cenX = originX, cenY = originY + adv.pivotY * stageU;
    if (ptr.over) { tX = clamp((ptr.u - 0.5) * 2, -1, 1); tY = clamp((ptr.v - 0.5) * 2, -1, 1); }
    if (ptr.over && spOver.x < 0.02) { spPu.x = ptr.u; spPu.v = 0; spPv.x = ptr.v; spPv.v = 0; }
    if (ptr.over) { stepSpring(spPu, ptr.u, dt, 0.22); stepSpring(spPv, ptr.v, dt, 0.22); }
    stepSpring(spX, ptr.over ? tX : 0, dt, 0.14);
    stepSpring(spY, ptr.over ? tY : 0, dt, 0.14);
    stepSpring(spOver, ptr.over ? 1 : 0, dt, 0.12);
    stepSpring(spDown, ptr.down ? 1 : 0, dt, 0.12);
    const pAmt = spOver.x * hov;
    const tilt = ((clamp(pl.tilt, -60, 60) - 2.5 * spY.x * hov) * Math.PI) / 180;
    const yaw = (3 * spX.x * hov * Math.PI) / 180;
    const cT = Math.cos(tilt), sT = Math.sin(tilt);
    const tempo = Math.max(0, live.speed) / 50;
    if (animating) { clock += dt * tempo; spinDeg = (spinDeg + clamp(live.spin, -10, 10) * 3 * dt * tempo) % 360; }
    const cycle = Math.max(0.2, adv.cycleMs / 1000), stag = adv.staggerMs / 1000;
    const phase = clock > 0 ? (((clock / cycle) % 1) + 1) % 1 : 0;
    const amp = (Math.max(0, live.breathe) / 50) * 0.04;
    let n = clamp(Math.round(live.count), 3, MAX_BLADES);
    if (n % 2 === 0) n -= 1;
    const gain = Math.max(0, adv.twistGain) / 100;
    const R = Math.max(2, adv.bladeWidth) / 2;
    const L = Math.max(2 * R + 2, adv.bladeLength);
    const T = Math.max(1, Math.min(adv.thickness, R)), B = T / 2, DEG = Math.PI / 180;
    const kIn = clamp(live.innerRadius, 0, 85) / 100;
    const r0 = (kIn / (1 - kIn)) * L, ringR = r0 + L;
    const ringU = stageU * (clamp(live.scale, 1, 400) / 100) * (RING_FIT / ringR);
    const F = clamp(adv.fanAngle, 1, 180);
    const wRing = clamp((F - 160) / 20, 0, 1), wr = wRing * wRing * (3 - 2 * wRing);
    const rot = spinDeg + adv.sway * spX.x * pAmt;
    const stepDeg = (n > 1 ? (2 * F) / (n - 1) : 30) * (1 - wr) + (360 / n) * wr;
    const sig = 1.6 * stepDeg;
    let pTh = 0, bloom = 0;
    if (pAmt > 1e-4) {
      const rx = spPu.x * bw - (cenX + offX), ry = (1 - spPv.x) * bh - (cenY + offY);
      const lx0 = ca * rx - sA * ry, ly0 = (sA * rx + ca * ry) / Math.max(cT, 0.2);
      pTh = (Math.atan2(lx0, ly0) * 180) / Math.PI;
      const pr = Math.hypot(lx0, ly0) / Math.max(ringU, 1e-6);
      const inW = clamp(pr / Math.max(r0 + 0.25 * L, 1e-3), 0, 1);
      const outW = 1 - clamp((pr - (r0 + L)) / (0.8 * L), 0, 1);
      bloom = pAmt * inW * inW * (3 - 2 * inW) * outW * outW * (3 - 2 * outW);
    }
    const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
    for (let i = 0; i < n; i++) {
      const fanA = n > 1 ? -F + (i * 2 * F) / (n - 1) : 0;
      const ringA = -180 + ((i + 0.5) * 360) / n;
      let th = wrap(fanA + (ringA - fanA) * wr + rot);
      let f = 0;
      if (bloom > 1e-4) {
        const z = wrap(th - pTh) / sig, gz = Math.exp(-z * z);
        f = bloom * gz;
        th = wrap(th + 1.2 * stepDeg * Math.min(bloom, 1.5) * z * gz);
      }
      const edge = clamp(Math.abs(Math.sin(th * DEG)) / 0.22, 0, 1);
      const openW = edge * edge * (3 - 2 * edge);
      const e = clock > 0 ? 0.5 - 0.5 * Math.cos((2 * Math.PI * (clock - i * stag)) / cycle) : 0;
      const x = Math.abs(th);
      let y = x <= 90 ? x : 180 - x;
      if (y > FOLD_A) y = FOLD_A + (y - FOLD_A) - ((y - FOLD_A) * (y - FOLD_A)) / (2 * (90 - FOLD_A));
      const twist = clamp(90 * (1 - Math.exp((-gain * y) / 90)) - adv.wobble * e + (30 * f + 12 * spDown.x * hov) * openW, 0, 89);
      const thr = th * DEG, tb = twist * DEG, st = Math.sin(tb), ct = Math.cos(tb), sx = Math.sin(thr), o = i * 4;
      order[i] = i; front[i] = Math.cos(thr);
      ta[o] = sx; ta[o + 1] = Math.cos(thr); ta[o + 2] = st; ta[o + 3] = ct;
      tb4[o] = sx >= 0 ? 1 : -1;
      tb4[o + 1] = R * st + B * ct;
      const fsd = clamp(sx / 0.05, -1, 1) * 0.5 + 0.5;
      tb4[o + 2] = fsd * fsd * (3 - 2 * fsd);
      tb4[o + 3] = Math.min(f, 1.5) + 0.25 * spDown.x * hov;
      tc[o] = (amp * e + 0.06 * f + 0.035 * spDown.x * hov) * L; tc[o + 1] = tc[o + 2] = tc[o + 3] = 0;
    }
    const ord = Array.from(order.subarray(0, n)).sort((a, b) => front[a] - front[b]);
    for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) {
      const i = ord[k];
      sa[k * 4 + c] = ta[i * 4 + c]; sb[k * 4 + c] = tb4[i * 4 + c]; scc[k * 4 + c] = tc[i * 4 + c];
    }
    const travel = Math.max(0, adv.lightTravel) / 100, phi = phase * Math.PI * 2;
    let lx = -0.45 * travel * Math.cos(phi) + spX.x * 0.5 * pAmt, ly = 0.75 + 0.1 * travel * Math.sin(phi) - spY.x * 0.3 * pAmt, lz = 0.6;
    const ll = Math.hypot(lx, ly, lz) || 1; lx /= ll; ly /= ll; lz /= ll;

    const key = [live.warm, live.cool, adv.pinkColor, adv.deepColor, adv.lightColor, adv.tealColor, adv.hotColor, adv.teal].join("|");
    const cool = parseColor(live.cool, DEFAULTS.cool), deep = parseColor(adv.deepColor, DEFAULT_ADVANCED.deepColor);
    const pal = {
      warm: parseColor(live.warm, DEFAULTS.warm), cool, pink: parseColor(adv.pinkColor, DEFAULT_ADVANCED.pinkColor), deep,
      lite: parseColor(adv.lightColor, DEFAULT_ADVANCED.lightColor),
      teal: mixRGB(mixRGB(cool, deep, 0.5), parseColor(adv.tealColor, DEFAULT_ADVANCED.tealColor), clamp(adv.teal / 60, 0, 1.6)).map((v) => clamp(v, 0, 1)),
      hot: parseColor(adv.hotColor, DEFAULT_ADVANCED.hotColor),
    };

    if (canvas.width !== wantW || canvas.height !== wantH) { canvas.width = wantW; canvas.height = wantH; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(vao);
    gl.useProgram(prog);
    gl.uniform4fv(U["uSA[0]"], sa.subarray(0, n * 4));
    gl.uniform4fv(U["uSB[0]"], sb.subarray(0, n * 4));
    gl.uniform4fv(U["uSC[0]"], scc.subarray(0, n * 4));
    gl.uniform4f(U.uGeo, R, L, T, r0);
    gl.uniform2f(U.uPivot, 0, adv.pivotY);
    gl.uniform4f(U.uMap, originX, originY, stageU, ringU);
    gl.uniform4f(U.uPl, cenX, cenY, offX, offY);
    gl.uniform4f(U.uPl2, ca, sA, cT, sT);
    gl.uniform4f(U.uPl3, Math.cos(yaw), Math.sin(yaw), 0, 0);
    gl.uniform3f(U.uRes, canvas.width, canvas.height, persp);
    gl.uniform2f(U.uShade, clamp(adv.contact, 0, 100) / 100, CONTACT_W);
    gl.uniform4f(U.uGeo2, Math.max(0, adv.bevel), Math.max(0, adv.tailLength) / L, phase, reduced ? 0 : travel);
    gl.enable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (key !== palKey) {
      bakeTables(pal, tabBytes);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TAB_W, TAB_ROWS * 4, gl.RGBA, gl.UNSIGNED_BYTE, tabBytes);
      palKey = key;
    }
    gl.uniform1i(U.uTab, 0);
    gl.uniform4f(U.uTabC, FACE_C[0], FACE_C[FACE_C.length - 1], WALL_C[0], WALL_C[WALL_C.length - 1]);
    gl.uniform4f(U.uFilm, adv.filmShift / 30, ((adv.rimFilm - 50) / 100) * 0.25, adv.rimTop / 100, 0.03 * spX.x * pAmt);
    gl.uniform4f(U.uRing, RING.S, RING.SIG, RING.AMOUNT * (adv.sheen / 25), RING.HUE0);
    gl.uniform4f(U.uRing2, RING.HUE1, RING.LIFT, RING.C, 0);
    gl.uniform3fv(U.uLite, pal.lite); gl.uniform3fv(U.uHot, pal.hot); gl.uniform3fv(U.uPink, pal.pink); gl.uniform3fv(U.uWarm, pal.warm);
    gl.uniform3f(U.uLight, lx, ly, lz);
    gl.uniform4f(U.uLook, adv.shadow / 100, adv.specular / 100, Math.max(1, adv.shininess), 0);
    gl.drawArrays(gl.TRIANGLES, 0, n * 6);
    dirty = false;
    ladder(now);
  }

  set(props);
  return {
    set,
    destroy() {
      stop(); ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      removeEventListener("pointerup", onUp); removeEventListener("pointercancel", onUp);
      canvas.remove();
    },
  };
}
