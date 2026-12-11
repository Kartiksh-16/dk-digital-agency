import * as THREE from 'three';
import Lenis from 'lenis';
import { createCorolla } from './corolla.js';
import { createClayRobot } from './clay-robot.js';

const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(hover: none)').matches;
const lowPower = reduced || (navigator.hardwareConcurrency || 4) <= 2;
const isMobile = () => innerWidth < 900;

/* ---------- theme: 3D colours are read from the design tokens (tokens.css) ---------- */
const cur = () => root.dataset.theme;
function sceneTokens() {
  const cs = getComputedStyle(root), g = n => cs.getPropertyValue(n).trim();
  return { bg: new THREE.Color(g('--scene-bg')), a: new THREE.Color(g('--scene-obj')), b: new THREE.Color(g('--scene-obj-2')),
    pt: cur() === 'light' ? 0.55 : 0.9, pc: new THREE.Color(cur() === 'light' ? g('--scene-obj') : '#ffffff'), L: cur() === 'light' ? 1 : 0 };
}

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const menu = document.getElementById('menu'), burger = document.getElementById('burger');
function setMenu(open) {
  menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); menu.setAttribute('aria-hidden', !open);
  if (lenis) open ? lenis.stop() : lenis.start();
}
burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = document.querySelector(a.getAttribute('href'));
  if (!el) return;
  e.preventDefault();
  if (menu.classList.contains('open')) setMenu(false);
  const off = el.id === 'work' && root.classList.contains('hs') ? 0 : -20;
  lenis ? lenis.scrollTo(el, { offset: off, duration: 1.4 }) : el.scrollIntoView();
}));

/* ---------- WebGL ---------- */
let webgl = true, renderer;
const canvas = document.getElementById('gl');
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
} catch (e) { webgl = false; canvas.style.display = 'none'; }

const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = -(e.clientY / innerHeight * 2 - 1); });

let scene, cam, blob, blobMat, points, pointsMat, oScene, oCam, planes = [];
const uTime = { value: 0 };

if (webgl) {
  document.body.classList.add('gl-on');
  renderer.setPixelRatio(Math.min(devicePixelRatio, (lowPower || isMobile()) ? 1 : 1.25));
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  cam.position.z = 6;

  const noise = `
  vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
  vec4 perm(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}
  float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;
  vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 nm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nm.x;p1*=nm.y;p2*=nm.z;p3*=nm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;

  // HERO: "DK" monogram made of particles — forms on load, scatters around the cursor, drifts with noise
  const PN = lowPower ? 2000 : (isMobile() ? 2500 : 6000);
  const pGeo = new THREE.BufferGeometry();
  const aHome = new Float32Array(PN * 3), aRand = new Float32Array(PN * 4);
  for (let i = 0; i < PN; i++) {
    const r = 4 + Math.random() * 5, t = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1);
    aRand.set([r * Math.sin(ph) * Math.cos(t), r * Math.sin(ph) * Math.sin(t), r * Math.cos(ph), Math.random()], i * 4);
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(aHome, 3));
  pGeo.setAttribute('aRand', new THREE.BufferAttribute(aRand, 4));
  const sampleDK = () => {
    const W = 640, H = 300, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 260px "Space Grotesk",Inter,system-ui,sans-serif'; g.fillText('DK', W / 2, H / 2 + 10);
    const d = g.getImageData(0, 0, W, H).data, pts = [];
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 128) pts.push(x, y);
    if (!pts.length) return;
    const k = 3.6 / W; // ~3.6 world units wide
    for (let i = 0; i < PN; i++) {
      const j = (Math.random() * (pts.length / 2) | 0) * 2;
      aHome[i * 3] = (pts[j] - W / 2 + Math.random() * 2) * k;
      aHome[i * 3 + 1] = -(pts[j + 1] - H / 2 + Math.random() * 2) * k;
      aHome[i * 3 + 2] = (Math.random() - .5) * .35;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.computeBoundingSphere();
  };
  sampleDK();
  document.fonts.load('700 260px "Space Grotesk"').then(sampleDK).catch(() => {});
  blobMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime, uA: { value: sceneTokens().a }, uB: { value: sceneTokens().b }, uLight: { value: 0 },
      uMouse: { value: new THREE.Vector2() }, uM3: { value: new THREE.Vector3(99, 99, 0) }, uAmp: { value: 0.3 },
      uForm: { value: reduced ? 1 : 0 }, uSize: { value: isMobile() ? 34 : 30 }, uPR: { value: renderer.getPixelRatio() } },
    vertexShader: `uniform float uTime,uAmp,uForm,uSize,uPR;uniform vec3 uM3;attribute vec4 aRand;varying vec3 vC;varying float vF;varying float vA;
      uniform vec3 uA,uB;
      void main(){vec3 h=position;
      float k=clamp(uForm*1.6-aRand.w*.6,0.,1.);k=k*k*(3.-2.*k);
      vec3 p=mix(aRand.xyz,h,k);
      p+=vec3(sin(h.y*2.3+uTime*.9+aRand.w*6.28),cos(h.x*2.1+uTime*.8+aRand.w*6.28),sin(h.x*1.7+h.y*1.3+uTime*.7))*(.025+min(uAmp-.3,.35)*.5);
      vec2 d=p.xy-uM3.xy;float r=length(d);float f=smoothstep(.6,0.,r);
      p.xy+=normalize(d+1e-4)*f*.45;p.z+=f*.9*(aRand.w-.3);vF=f;
      vC=mix(uA,uB,clamp((h.x+1.8)/3.6+f*.5,0.,1.));vA=.35+.65*k;
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=uSize*uPR*(.45+aRand.w*.8)*(1.+f*.8)/-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uLight;varying vec3 vC;varying float vF;varying float vA;
      void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=smoothstep(.5,.1,d)*vA;
      vec3 c=mix(vC*(1.1+vF*.8),vC*.9,uLight);gl_FragColor=vec4(c,a*mix(.95,1.,uLight));
      #include <colorspace_fragment>
      }`,
  });
  blob = new THREE.Points(pGeo, blobMat);
  blob.frustumCulled = false;
  scene.add(blob);
  if (!reduced) gsap.to(blobMat.uniforms.uForm, { value: 1, duration: 2.6, delay: 0.9, ease: 'power2.out' });

  const N = lowPower ? 300 : (isMobile() ? 600 : 1200);
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 3 + Math.random() * 6, t = Math.random() * 6.283, p = Math.acos(2 * Math.random() - 1);
    pos.set([r * Math.sin(p) * Math.cos(t), r * Math.sin(p) * Math.sin(t) * .7, r * Math.cos(p) - 2], i * 3);
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pointsMat = new THREE.PointsMaterial({ size: 0.025, color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
  points = new THREE.Points(pg, pointsMat); scene.add(points);

}

function resize() {
  if (!webgl) return;
  renderer.setSize(innerWidth, innerHeight, false); if (blobMat) blobMat.uniforms.uPR.value = renderer.getPixelRatio();
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  layoutBlob();
}
function layoutBlob() {
  if (!blob) return;
  blob.userData.base = isMobile() ? { x: 0, y: 1.7, s: .62 } : { x: 2.75, y: 0, s: 1.3 };
}
addEventListener('resize', resize);

/* ---------- theme apply (tweens bg, fog-less colours, object colours) ---------- */
function applyTheme(animate = true) {
  if (!webgl) return;
  const t = sceneTokens(), dur = animate ? 0.5 : 0;
  const cc = renderer.getClearColor(new THREE.Color());
  const o = { r: cc.r, g: cc.g, b: cc.b };
  const set = () => renderer.setClearColor(new THREE.Color(o.r, o.g, o.b));
  const u = blobMat.uniforms;
  if (!dur) {
    Object.assign(o, { r: t.bg.r, g: t.bg.g, b: t.bg.b }); set(); u.uLight.value = t.L; u.uA.value.copy(t.a); u.uB.value.copy(t.b);
  } else {
    gsap.to(u.uLight, { value: t.L, duration: dur });
    gsap.to(u.uA.value, { r: t.a.r, g: t.a.g, b: t.a.b, duration: dur });
    gsap.to(u.uB.value, { r: t.b.r, g: t.b.g, b: t.b.b, duration: dur });
    gsap.to(o, { r: t.bg.r, g: t.bg.g, b: t.bg.b, duration: dur, onUpdate: set });
  }
  pointsMat.color.copy(t.pc); pointsMat.opacity = t.pt;
}
function setTheme(n) {
  root.dataset.theme = n; try { localStorage.setItem('dk-theme', n); } catch (e) {}
  applyTheme(false);
}
document.getElementById('themeBtn').addEventListener('click', e => {
  const n = cur() === 'dark' ? 'light' : 'dark';
  if (document.startViewTransition && !reduced) {
    const r = e.currentTarget.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => { setTheme(n); if (webgl) { frame(); } });
    vt.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
      { duration: 800, easing: 'cubic-bezier(.76,0,.24,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  } else { setTheme(n); }
});
if (webgl) { resize(); applyTheme(false); }

/* ---------- render loop ---------- */
let scrollY = 0, lastY = 0, vel = 0;
const clock = new THREE.Clock();
const ray = new THREE.Raycaster(), rayPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
function frame() {
  const dt = clock.getDelta(); uTime.value += dt;
  scrollY = lenis ? lenis.scroll : window.scrollY;
  vel += ((scrollY - lastY) - vel) * 0.1; lastY = scrollY;
  if (!webgl) return;
  mouse.sx += (mouse.x - mouse.sx) * 0.08; mouse.sy += (mouse.y - mouse.sy) * 0.08;
  const b = blob.userData.base, p = Math.min(scrollY / innerHeight, 1.5);
  // scroll-linked dolly over the first screen + object leaves as services appear
  cam.position.z = 6 - Math.min(p, 1) * 1.2;
  blob.position.set(b.x - p * 1.2 + mouse.sx * .35, b.y + p * 1.6 + mouse.sy * .25, -p * 2);
  blob.scale.setScalar(Math.max(0.001, b.s * (1 + p * .25) * (1 - Math.max(0, p - .9) / .6)));
  blob.visible = blob.scale.x > 0.002;
  blob.rotation.y = Math.sin(uTime.value * .4) * .12 + (isMobile() ? 0 : mouse.sx * .35); blob.rotation.x = (isMobile() ? 0 : -mouse.sy * .2) + p * .6;
  if (!isTouch) { ray.setFromCamera(new THREE.Vector2(mouse.x, mouse.y), cam); rayPlane.constant = -blob.position.z;
    if (ray.ray.intersectPlane(rayPlane, hit)) { blob.updateMatrixWorld(); blobMat.uniforms.uM3.value.lerp(blob.worldToLocal(hit.clone()), .2); } }
  blobMat.uniforms.uMouse.value.set(isMobile() ? 0 : mouse.sx, isMobile() ? 0 : mouse.sy);
  blobMat.uniforms.uAmp.value = 0.3 + Math.min(Math.abs(vel) * .01, .35);
  points.rotation.y += dt * .02; points.position.y = scrollY * .0012;
  // perf: only draw while the hero is on screen; hide the canvas below it
  const on = p < 1.5, vis = on ? 'visible' : 'hidden';
  if (canvas.style.visibility !== vis) canvas.style.visibility = vis;
  if (!on || document.hidden) return;
  renderer.render(scene, cam);
}
gsap.ticker.add(frame);

/* ---------- cursor states (dot+ring, big on links, VIEW, DRAG) + magnetic ---------- */
if (!isTouch && !reduced) {
  document.body.classList.add('has-cursor');
  const c = document.getElementById('cursor'), d = document.getElementById('cursorDot'), lab = document.getElementById('cursorLabel');
  const cx = gsap.quickTo(c, 'x', { duration: .35 }), cy = gsap.quickTo(c, 'y', { duration: .35 });
  let lx = -1, ly = -1;
  addEventListener('pointermove', e => { lx = e.clientX; ly = e.clientY; cx(e.clientX); cy(e.clientY); gsap.set(d, { x: e.clientX, y: e.clientY }); });
  document.querySelectorAll('a,button').forEach(el => {
    el.addEventListener('pointerenter', () => c.classList.add('big'));
    el.addEventListener('pointerleave', () => c.classList.remove('big'));
  });
  document.querySelectorAll('[data-cursor]').forEach(el => {
    const t = el.dataset.cursor; if (!t) return;
    el.addEventListener('pointerenter', () => { lab.textContent = t; c.classList.add('label'); d.style.opacity = 0; });
    el.addEventListener('pointerleave', () => { c.classList.remove('label'); d.style.opacity = 1; });
  });
  addEventListener('scroll', () => { const el = document.elementFromPoint(lx, ly); if (!el || !el.closest('[data-cursor]')) { c.classList.remove('label'); d.style.opacity = 1; } }, { passive: true });
  window.__cursorDrag = on => { lab.textContent = on ? 'Drag' : 'View'; c.classList.toggle('label', on || c.classList.contains('label')); };
  document.querySelectorAll('.magnetic').forEach(el => {
    const inner = el.firstElementChild;
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
      gsap.to(el, { x: Math.max(-20, Math.min(20, x * .3)), y: Math.max(-20, Math.min(20, y * .3)), duration: .3 });
      if (inner && inner.tagName === 'SPAN') gsap.to(inner, { x: x * .12, y: y * .12, duration: .3 });
    });
    el.addEventListener('pointerleave', () => { gsap.to(el, { x: 0, y: 0, duration: .6, ease: 'elastic.out(1,.4)' }); if (inner) gsap.to(inner, { x: 0, y: 0, duration: .6 }); });
  });
}

/* ---------- services rows (hover expands on desktop, tap toggles) ---------- */
const rows = [...document.querySelectorAll('.row')];
let rt; const refreshSoon = () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 600); };
function openRow(r, on) {
  r.classList.toggle('open', on); r.querySelector('.row-head').setAttribute('aria-expanded', on); refreshSoon();
}
rows.forEach(r => {
  r.querySelector('.row-head').addEventListener('click', () => {
    const on = !r.classList.contains('open');
    if (isMobile() || isTouch) rows.forEach(x => x !== r && openRow(x, false));
    openRow(r, on);
  });
  if (!isTouch) { r.addEventListener('pointerenter', () => { if (!isMobile()) openRow(r, true); }); r.addEventListener('pointerleave', () => { if (!isMobile()) openRow(r, false); }); }
});

/* ---------- text split + reveals ---------- */
document.querySelectorAll('.split').forEach(h => {
  const parts = h.innerHTML.split(/<br\s*\/?>/i);
  h.innerHTML = parts.map(line => line.trim().split(/\s+/).map(w => `<span class="ln"><span>${w}</span></span>`).join(' ')).join('<br>');
});
const st0 = document.getElementById('statementText');
st0.innerHTML = st0.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');

function intro() {
  const spans = '#hero .split .ln>span';
  if (reduced) { gsap.set(['.reveal', spans], { clearProps: 'all' }); return; }
  gsap.set(spans, { yPercent: 110 }); gsap.set('#hero .reveal', { opacity: 0, y: 30 });
  gsap.timeline({ delay: .05 }).to(spans, { yPercent: 0, duration: 1.1, ease: 'power4.out', stagger: .06 })
    .to('#hero .reveal', { opacity: 1, y: 0, duration: .9, stagger: .12, ease: 'power3.out' }, '-=.7');
}
function scrollAnims() {
  if (reduced) return;
  document.querySelectorAll('.section .split, .work-intro .split').forEach(h => {
    if (h.closest('.work.hscroll')) return;
    gsap.from(h.querySelectorAll('.ln>span'), { yPercent: 110, duration: 1, ease: 'power4.out', stagger: .05, scrollTrigger: { trigger: h, start: 'top 85%' } });
  });
  document.querySelectorAll('.section .reveal').forEach(el => gsap.from(el, { opacity: 0, y: 40, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
  // statement band: word-by-word opacity, scrubbed
  gsap.to('.statement-text .w', { opacity: 1, ease: 'none', stagger: .06, scrollTrigger: { trigger: '.statement-text', start: 'top 80%', end: 'bottom 45%', scrub: true } });
  gsap.from('.row', { opacity: 0, y: 50, duration: .9, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.rows', start: 'top 85%' } });
  // hero ghost parallax
  gsap.to('.hero-ghost', { yPercent: -20, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });

  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    const work = document.querySelector('.work'), track = document.getElementById('track');
    work.classList.add('hscroll'); root.classList.add('hs');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const tw = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.work-pin', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .6, invalidateOnRefresh: true, anticipatePin: 1 } });
    gsap.from('.work-intro .ln>span', { yPercent: 110, duration: 1, ease: 'power4.out', stagger: .05, scrollTrigger: { trigger: '.work', start: 'top 70%' } });
    // drag the track to scroll
    let down = false, sx = 0, s0 = 0, moved = 0;
    const onDown = e => { down = true; sx = e.clientX; s0 = lenis ? lenis.scroll : scrollY; moved = 0; };
    const onMove = e => {
      if (!down) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx));
      if (moved > 6) { window.__cursorDrag && window.__cursorDrag(true); const t = s0 - dx * 1.2; lenis ? lenis.scrollTo(t, { immediate: true }) : scrollTo(0, t); }
    };
    const onUp = () => { if (down && window.__cursorDrag) window.__cursorDrag(false); down = false; };
    const onClick = e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } moved = 0; };
    track.addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); track.addEventListener('click', onClick, true);
    return () => { work.classList.remove('hscroll'); root.classList.remove('hs'); track.removeEventListener('pointerdown', onDown); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); track.removeEventListener('click', onClick, true); };
  });
  mm.add('(max-width: 900px)', () => {
    gsap.from('.project .meta', { opacity: 0, y: 30, stagger: .15, scrollTrigger: { trigger: '#track', start: 'top 80%' } });
  });
}

/* ---------- preloader: counter -> scale out -> two panels wipe up ---------- */
const cnt = document.getElementById('plCount'), pre = document.getElementById('preloader');
const st = { v: 0 };
if (lenis) lenis.stop();
gsap.to(st, { v: 100, duration: reduced ? .3 : 1.0, ease: 'power2.inOut',
  onUpdate: () => { cnt.textContent = Math.round(st.v); },
  onComplete: () => {
    intro(); scrollAnims(); moreAnims(); ScrollTrigger.refresh();
    if (reduced) { pre.remove(); return; }
    const tl = gsap.timeline({ onComplete: () => { pre.remove(); if (lenis) lenis.start(); } });
    tl.to('.pl-count,.pl-mark,.pl-label', { scale: 1.15, opacity: 0, duration: .5, ease: 'power3.in', stagger: .04 })
      .to('.pl-panel', { yPercent: -101, duration: 1, ease: 'power4.inOut', stagger: .08 }, '-=.1');
  } });


/* ================= v2: approach steps, counters, FAQ, chatbot demo, card tilt ================= */
function moreAnims() {
  const steps = document.querySelectorAll('.step');
  const stats = document.querySelectorAll('.stat b');
  if (reduced) { steps.forEach(x => x.classList.add('active')); return; }
  steps.forEach(x => ScrollTrigger.create({ trigger: x, start: 'top 72%', end: 'bottom 38%', toggleClass: 'active' }));
  gsap.fromTo('#pbarFill', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 70%', end: 'bottom 40%', scrub: true } });
  stats.forEach(el => {
    const o = { v: 0 }, to = +el.dataset.to, suf = el.dataset.suf || '';
    el.textContent = '0' + suf;
    gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%' }, onUpdate: () => { el.textContent = Math.round(o.v) + suf; } });
  });
  gsap.from('.stat', { opacity: 0, y: 40, stagger: .1, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '.stats', start: 'top 88%' } });
  gsap.from('.faq-list details', { opacity: 0, y: 30, stagger: .08, duration: .7, ease: 'power3.out', scrollTrigger: { trigger: '.faq-list', start: 'top 88%' } });
}

// project cards: 3D tilt + light that follows the cursor
if (!isTouch && !reduced) document.querySelectorAll('.project .plane').forEach(pl => {
  gsap.set(pl, { transformPerspective: 900 });
  const rx = gsap.quickTo(pl, 'rotationX', { duration: .5 }), ry = gsap.quickTo(pl, 'rotationY', { duration: .5 });
  pl.addEventListener('pointermove', e => {
    const r = pl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    rx((.5 - y) * 10); ry((x - .5) * 12);
    pl.style.setProperty('--mx', x * 100 + '%'); pl.style.setProperty('--my', y * 100 + '%');
  });
  pl.addEventListener('pointerleave', () => { rx(0); ry(0); });
});
// services: spotlight under the cursor
document.querySelectorAll('.row').forEach(r => r.addEventListener('pointermove', e => {
  const b = r.getBoundingClientRect(); r.style.setProperty('--mx', e.clientX - b.left + 'px'); r.style.setProperty('--my', e.clientY - b.top + 'px');
}));
// FAQ: one open at a time
const faqs = document.querySelectorAll('.faq-list details');
faqs.forEach(d => d.addEventListener('toggle', () => { if (d.open) faqs.forEach(x => { if (x !== d) x.open = false; }); refreshSoon(); }));

// chatbot demo: live RAG via /api/chat (Gemini), scripted fallback if offline
(() => {
  const log = document.getElementById('chatLog'), form = document.getElementById('chatForm'), inp = document.getElementById('chatInput'), chips = document.getElementById('chatChips');
  if (!log) return;
  const A = [
    [/price|cost|kitna|budget|charge|paisa/i, 'Every project is different. Tell us what you need and we send a clear quote after a short free call. No surprises.'],
    [/long|time|days|kab|jaldi|fast|week/i, 'A typical business website takes about 1 to 2 weeks. SaaS and chatbots depend on scope, and we agree the timeline before we start.'],
    [/whatsapp|bot|chat|\bai\b/i, 'Yes! We build AI assistants for your website and WhatsApp that answer questions, capture leads and book appointments, 24/7. '],
    [/seo|ads|marketing|google|instagram|social/i, 'We run SEO, Google and Meta ads and social media, with simple monthly reports so you always know what works.'],
    [/saas|app|software|dashboard/i, 'We build SaaS products end to end: login, database, payments, dashboard and deployment.'],
    [/build|service|offer|kya|what do/i, 'Websites and online stores, SaaS products, AI and WhatsApp chatbots, and digital marketing. One team for all of it.'],
    [/hi|hello|hey|namaste/i, 'Hi! I am the DK demo assistant. Ask me about websites, chatbots, SaaS or marketing.'],
  ];
  const add = (t, who) => { const m = document.createElement('div'); m.className = 'msg ' + who; m.textContent = t; log.appendChild(m); log.scrollTop = log.scrollHeight; return m; };
  let busy = false;
  const ask = q => {
    if (!q.trim() || busy) return; busy = true;
    add(q, 'me');
    const ty = add('', 'bot typing'); ty.innerHTML = '<i></i><i></i><i></i>'; log.scrollTop = log.scrollHeight;
    const hit = A.find(([r]) => r.test(q));
    const fallback = hit ? hit[1] : 'Good question! Message us on WhatsApp at +91 78519 93075 and Kartik will reply.';
    window.dkAsk(q, hist).then(r => r || fallback).catch(() => fallback).then(t => { ty.remove(); add(t, 'bot'); hist.push({ role: 'user', text: q }, { role: 'bot', text: t }); busy = false; });
  };
  const hist = [];
  add('Hi! I am a demo of the chatbots DK builds. Tap a question or type your own.', 'bot');
  chips.querySelectorAll('button').forEach(b => b.addEventListener('click', () => ask(b.textContent)));
  form.addEventListener('submit', e => { e.preventDefault(); ask(inp.value); inp.value = ''; });
})();

/* ---------- Corolla Gleam ring: colours follow the theme tokens ---------- */
const gleamEl = document.getElementById('gleamStage');
if (gleamEl) {
  const gleamProps = () => {
    const cs = getComputedStyle(root), g = n => cs.getPropertyValue('--gleam-' + n).trim();
    return {
      warm: g('warm'), cool: g('cool'), count: isMobile() ? 21 : 27, scale: 100, spin: 10, speed: 50, breathe: 60, hover: 100,
      advanced: { pinkColor: g('pink'), deepColor: g('deep'), lightColor: g('lite'), tealColor: g('teal'), hotColor: g('hot'),
        contact: +g('contact') || 45, specular: +g('spec') || 70 },
    };
  };
  const gleam = createCorolla(gleamEl, gleamProps());
  new MutationObserver(() => gleam.set(gleamProps())).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
}


/* ---------- Clay robot: scroll section + mini robot in the chat button ---------- */
const clayTheme = () => root.dataset.theme === 'light'
  ? { top: '#B7AEEA', bottom: '#EEECF8', shadow: '#4B3FA0', shadowDepth: 32 }
  : { top: '#151728', bottom: '#2C2F48', shadow: '#05060D', shadowDepth: 55 };
const clayStage = document.getElementById('clayStage');
if (clayStage) {
  let bot = null;
  const mount = () => {
    if (bot) return;
    bot = createClayRobot(clayStage, { background: clayTheme(), animate: true, delay: 0.15, walk: !isMobile() });
    if (!bot.ok) clayStage.style.background = 'linear-gradient(180deg,#151728,#2C2F48)';
    new MutationObserver(() => bot.set({ background: clayTheme() })).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  };
  // Mount (and drop Clay in) the first time the section scrolls into view.
  ScrollTrigger.create({ trigger: clayStage, start: 'top 85%', once: true, onEnter: mount });
  clayStage.addEventListener('pointerdown', () => clayStage.classList.add('touched'), { once: true });
  if (!reduced) {
    gsap.fromTo(clayStage, { scale: 0.82, rotate: -4, clipPath: 'inset(10% 10% 10% 10% round 120px)' },
      { scale: 1, rotate: 0, clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none',
        scrollTrigger: { trigger: '#clay', start: 'top 90%', end: 'top 25%', scrub: 0.6 } });
    gsap.to(clayStage, { yPercent: -6, ease: 'none',
      scrollTrigger: { trigger: '#clay', start: 'top 25%', end: 'bottom top', scrub: 0.6 } });
  }
  const ask = document.getElementById('clayAsk');
  if (ask) ask.addEventListener('click', () => { const f = document.querySelector('.cw-fab'); if (f) f.click(); if (bot) bot.hop(); });
}
const mountMiniClay = () => {
  const fab = document.querySelector('.cw-fab');
  if (!fab || fab.classList.contains('has-bot')) return;
  fab.classList.add('has-bot');
  fab.textContent = '';
  const host = document.createElement('span'); host.className = 'cw-bot';
  const badge = document.createElement('span'); badge.className = 'cw-badge'; badge.textContent = 'AI';
  fab.append(host, badge);
  const mini = createClayRobot(host, {
    scale: 140, placement: { y: 20 }, walk: false, wave: false, glance: 6,
    background: { top: '#3A2D92', bottom: '#1B1640', shadow: '#05060D', shadowDepth: 10 },
    response: { track: 'page', headTurn: 8, eyeTravel: 8, followSpeed: 7, hop: 0 },
  });
  if (!mini.ok) { host.remove(); badge.remove(); fab.classList.remove('has-bot'); fab.textContent = 'AI'; return; }
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountMiniClay); else mountMiniClay();
