'use strict';
/* One full-screen shader sits behind the whole page: an eye, the retina behind its pupil, then daylight.
   The opening plays step by step, one step for each scroll gesture. After it, page scroll moves the camera
   over the same retina, and light takes over at #dawn. The pointer moves the light. */
(() => {
  const stage = document.getElementById('hero');
  const canvas = document.getElementById('eye');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;

  const FRAG = `
precision highp float;
#define SOFT 512.
uniform vec2 uRes, uEye, uRet, uLight;   // centres and light, in units of half the short side
uniform float uTime, uIris, uRetR, uOpen, uPupil, uCloud, uInside, uGrow, uRidge, uScan, uFlood, uDim, uDay, uCalm;     // uCalm blurs and dims the picture behind text
uniform sampler2D uVessels;              // r artery, g vein, b how far from the optic disc
uniform sampler2D uSoft;                 // the same, small, for the large soft picture behind text

// Smooth (bicubic) enlargement. Plain texture filtering shows square steps when enlarged this much.
vec3 soft(vec2 uv){
  vec2 x = uv * SOFT - .5, f = fract(x), i = x - f, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6.;
  vec2 g0 = w0 + w1, g1 = 1. - g0, a = (i - .5 + w1 / g0) / SOFT, b = (i + 1.5 + w3 / g1) / SOFT;
  return (texture2D(uSoft, a).rgb * g0.x + texture2D(uSoft, vec2(b.x, a.y)).rgb * g1.x) * g0.y
       + (texture2D(uSoft, vec2(a.x, b.y)).rgb * g0.x + texture2D(uSoft, b).rgb * g1.x) * g1.y;
}

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }

vec3 retina(vec2 q){
  float r = length(q), a = atan(q.y, q.x);
  float lim = .78 + .012 * sin(2. * a + 1.) + .006 * sin(9. * a) + .02;
  vec2 uv = q * .5 + .5;
  vec3 tex = mix(texture2D(uVessels, uv).rgb, soft(uv), smoothstep(0., .6, uCalm));
  float od = length((q - vec2(-.34, .02)) * vec2(1.15, 1.));
  tex.rg *= mix(1., smoothstep(.02, .12, od), uCalm); // close up, the knot where they all meet would show
  float grown = smoothstep(0., .03, uGrow - tex.b);
  vec3 base = mix(vec3(.66, .25, .15), vec3(.40, .10, .13), smoothstep(0., 1.05, length(q - vec2(-.34, .02))));
  base *= .88 + .24 * fbm(q * 5.);
  vec3 pale = vec3(.33, .13, .15) * (.9 + .2 * fbm(q * 9.));
  vec3 c = mix(base, pale, smoothstep(lim - .02, lim + .03, r));
  c *= 1. - .6 * exp(-dot(q - vec2(.2, .06), q - vec2(.2, .06)) * 60.);
  c = mix(c, vec3(.24, .03, .07), tex.g * grown * .92);
  c = mix(c, vec3(.95, .55, .36), tex.r * grown * .95);
  c = mix(c, vec3(1., .82, .62), smoothstep(.088 + .05 * uCalm, .07 - .05 * uCalm, od) * (1. - .72 * uCalm) * (1. - .55 * max(tex.r, tex.g) * grown));
  c += vec3(.5, .24, .12) * exp(-od * 7.) * (.6 - .25 * uCalm);
  // the growing tips glow
  c += vec3(1., .6, .35) * max(tex.r, tex.g) * smoothstep(.09, 0., abs(uGrow - tex.b - .03)) * .7 * step(uGrow, 1.1);
  // ridge, and the reading sweep that finds it
  float turn = fract(a / 6.28318 + .25);
  float found = smoothstep(0., .02, uScan * 1.05 - turn);
  found *= mix(smoothstep(0., .03, turn), 1., smoothstep(.9, 1., uScan)); // no seam where the sweep begins
  float ridge = smoothstep(.016, .0, abs(r - lim));
  c = mix(c, vec3(.93, .74, .66), ridge * uRidge * .55 * (1. - uCalm * .7));
  c += vec3(1., .78, .5) * (ridge * 1.1 + .55 * exp(-abs(r - lim) * 26.)) * found * step(.001, uScan) * (1. - uCalm * .86);
  float head = exp(-abs(uScan * 1.05 - turn) * 46.) * step(.001, uScan) * step(uScan, .985);
  c += vec3(1., .72, .45) * head * smoothstep(1., .2, r) * .5;
  // light held by the visitor
  vec2 l = (uLight - uRet) / uRetR;
  c *= .62 + .75 * exp(-dot(q - l, q - l) * 3.2);
  return c * smoothstep(1., .93, r);
}

vec3 eye(vec2 p, vec2 s){              // p: 1.0 is the iris edge
  float r = length(p);
  vec2 d = p / max(r, .0001), l = (uLight - uEye) / uIris;
  float lit = exp(-dot(p - l, p - l) * .1);
  // white of the eye
  float veins = smoothstep(.6, .9, 1. - abs(fbm(p * vec2(2.2, 5.) + 9.) * 2. - 1.)) * smoothstep(1., 2.1, r);
  vec3 c = mix(vec3(.80, .66, .61), vec3(.62, .25, .2), veins * .35) * (1.05 - .25 * r);
  // iris: fibres run outward, so noise depends mostly on direction
  float t = clamp((r - uPupil) / (1. - uPupil), 0., 1.);
  float fib = fbm(d * 15. + t * 1.1 + 4.) * .6 + noise(d * 46. + t * 1.7) * .4;
  float crypt = smoothstep(.52, .78, fbm(d * 5.5 + vec2(t * 2.4, -t * 1.6)));
  float wave = .3 + .05 * noise(d * 6.);
  vec3 ir = mix(vec3(.36, .11, .07), vec3(.93, .53, .27), smoothstep(.25, .8, fib));
  ir = mix(ir, vec3(1., .72, .42), smoothstep(.14, 0., abs(t - wave)) * .55 * fib * 1.5);
  ir *= 1. - crypt * .5 * smoothstep(.2, .5, t);
  ir *= mix(.4, 1., smoothstep(0., .14, t)) * mix(1., .16, smoothstep(.72, 1., t));
  ir *= .82 + .75 * smoothstep(-.3, 1., dot(d, -normalize(l + .001))) * (.3 + .7 * t); // light crosses the eye and lands opposite
  c = mix(ir, c, smoothstep(.97, 1.05, r));
  // pupil, or what lies behind it
  vec3 hole = mix(vec3(.018, .004, .008), retina((s - uRet) / uRetR), uInside);
  hole = mix(hole, vec3(.62, .55, .54) * (.75 + .5 * fbm(p * 7.)), uCloud * .8);
  float inside = smoothstep(uPupil + .012, uPupil - .012, r);
  vec3 lidlit = c * (.28 + 1.02 * lit);
  lidlit = mix(lidlit, vec3(dot(lidlit, vec3(.33))) * .75, uCloud * .75);
  c = mix(lidlit, hole, inside);
  // reflection of the light on the wet surface
  vec2 h = p - clamp(l * .22, -.55, .55) - vec2(-.16, .2);
  float glint = smoothstep(.17, .13, length(h * vec2(1., .82))) * (.8 + .2 * step(.018, abs(h.x)) * step(.018, abs(h.y)));
  float hide = 1. - uInside;
  c += vec3(1., .93, .86) * glint * .85 * hide * (1. - uCloud * .6);
  c += vec3(1., .85, .7) * smoothstep(.07, .0, length(p + vec2(-.42, .46))) * .3 * hide;
  // lids
  float x = p.x * .46, arc = 1. - x * x;
  float up = arc * 1.02 * uOpen - .12 * (1. - uOpen), lo = -arc * .96 * uOpen - .12 * (1. - uOpen);
  float shade = smoothstep(0., .5, up - p.y);
  c *= mix(.22, 1., shade) * smoothstep(0., .1, p.y - lo);
  float open = smoothstep(0., .03, up - p.y) * smoothstep(0., .03, p.y - lo);
  float edge = max(exp(-abs(p.y - lo + .035) * 22.), .5 * exp(-abs(p.y - up - .05) * 15.)) * smoothstep(0., .2, arc);
  float crease = exp(-abs(p.y - up - .42 - .06 * x) * 9.) * smoothstep(0., .5, arc);
  vec3 skin = vec3(.36, .15, .11) * (edge * .9 + .12 + crease * -.1) * lit * smoothstep(3.4, 1., length(p * vec2(.8, 1.15)));
  skin *= .8 + .4 * noise(p * 26.);
  return mix(max(skin, 0.), c, open);
}

void main(){
  float m = min(uRes.x, uRes.y) * .5;
  vec2 s = (gl_FragCoord.xy - uRes * .5) / m;
  vec3 c = uInside > .999 ? retina((s - uRet) / uRetR) : eye((s - uEye) / uIris, s);
  c = mix(vec3(.07, .012, .03), c, clamp(uDim, 0., 1.)) + vec3(.07, .012, .03) * .4;
  // light pours out of the optic disc until everything is white
  vec2 o = uRet + vec2(-.34, .02) * uRetR;
  float R = length(s - o), F = uFlood * uFlood * 11.;
  c += vec3(1., .74, .5) * uFlood * 1.6 * exp(-R * (2.6 - 2.2 * uFlood));
  c = mix(c, vec3(1.), smoothstep(F, F * .45 - .02, R) * step(.001, uFlood));
  // daylight: the same vessels, now faint on white
  if (uDay > 0.) {
    vec2 q = (s - uRet) / uRetR;
    vec3 v = soft(q * .5 + .5);
    float day = smoothstep(1., .9, length(q)) * smoothstep(.1, .3, length(q - vec2(-.34, .02))) * uDay;
    c -= vec3(.03, .085, .08) * max(v.r, v.g) * day;
    c -= vec3(.0, .035, .04) * smoothstep(.2, 1.9, length(s - uLight)) * uDay;
  }
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .009 * (1. - uFlood);
  gl_FragColor = vec4(c, 1.);
}`;

  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) { console.warn('Story shown as plain sections:', err.message); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const loc = {};
  const u = (name, ...v) => {
    loc[name] = loc[name] || gl.getUniformLocation(prog, name);
    gl[`uniform${v.length}f`](loc[name], ...v);
  };

  /* Vessels: grown once from the optic disc. Each stroke stores its distance, so scroll can grow them. */
  const drawVessels = size => {
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const DISC = [-0.34, 0.02], MACULA = [0.2, 0.06];
    const limit = a => 0.78 + 0.012 * Math.sin(2 * a + 1) + 0.006 * Math.sin(9 * a);
    const segs = []; // x1, y1, x2, y2, width, isVein, distance
    const branch = (x, y, dir, width, vein, dist, depth) => {
      let turn = 0;
      const max = depth === 1 ? 60 : depth === 2 ? 26 : 12;
      for (let i = 0; i < max; i++) {
        turn = turn * 0.8 + (rnd() - 0.5) * 0.16;
        dir += turn + Math.sin(Math.atan2(y, x) - dir) * 0.05;
        const nx = x + Math.cos(dir) * 0.014, ny = y + Math.sin(dir) * 0.014;
        if (Math.hypot(nx, ny) > limit(Math.atan2(ny, nx))) return;
        if (Math.hypot(nx - MACULA[0], ny - MACULA[1]) < 0.15) return;
        segs.push([x, y, nx, ny, width * (1 - 0.8 * (i / max) ** 2), vein, dist]);
        x = nx; y = ny; dist += 0.014; width *= 0.982;
        if (depth < 3 && i > 3 && rnd() < 0.085) {
          branch(x, y, dir + (rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.4), width * 0.68, vein, dist, depth + 1);
        }
      }
    };
    // Main vessels as curves: control point, end point
    [[[-0.18, -0.62], [0.62, -0.42]], [[-0.18, 0.66], [0.62, 0.45]], [[-0.5, -0.3], [-0.56, -0.5]], [[-0.5, 0.32], [-0.54, 0.52]]]
      .forEach(([c, e], n) => [1, 0].forEach(vein => {
        const o = vein ? 0.06 : -0.03, steps = n < 2 ? 90 : 40, k = Math.sign(c[1]) * o * 1.6;
        let x = DISC[0] + (vein ? 0.02 : -0.012), y = DISC[1] + Math.sign(c[1]) * 0.012, dist = 0;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps, v = 1 - t, wob = Math.sin(t * 17 + n * 2 + vein * 3) * 0.009 * t;
          const nx = v * v * DISC[0] + 2 * v * t * (c[0] + o) + t * t * (e[0] + o) + wob;
          const ny = v * v * DISC[1] + 2 * v * t * (c[1] - k) + t * t * (e[1] - k) + wob;
          if (Math.hypot(nx, ny) > limit(Math.atan2(ny, nx))) break;
          const w = (vein ? 0.017 : 0.0125) * (1 - t * 0.62);
          segs.push([x, y, nx, ny, w, vein, dist]);
          const dir = Math.atan2(ny - y, nx - x);
          dist += Math.hypot(nx - x, ny - y); x = nx; y = ny;
          if (i > 5 && (i + n + vein * 3) % 10 === 0) {
            branch(x, y, dir + ((i + vein) % 2 ? -1 : 1) * (0.55 + rnd() * 0.45), w * 0.72, vein, dist, 1);
          }
        }
      }));
    const far = Math.max(...segs.map(s => s[6]));
    segs.sort((a, b) => b[5] - a[5]); // arteries on top
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    x.fillStyle = 'rgb(0,0,255)';
    x.fillRect(0, 0, size, size);
    x.setTransform(size / 2, 0, 0, size / 2, size / 2, size / 2);
    x.lineCap = 'round';
    for (const [x1, y1, x2, y2, w, vein, d] of segs) {
      x.strokeStyle = `rgb(${vein ? 0 : 255},${vein ? 255 : 0},${Math.round(d / far * 235)})`;
      x.lineWidth = Math.max(w, 0.0032);
      x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
    }
    return c;
  };
  const small = Math.min(screen.width, screen.height) < 700;
  const texture = (unit, image) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  };
  const vessels = drawVessels(small ? 1024 : 2048);
  texture(0, vessels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // Halve it step by step down to 512, which averages every pixel
  let soft = vessels;
  while (soft.width > 512) {
    const c = document.createElement('canvas');
    c.width = c.height = soft.width / 2;
    c.getContext('2d').drawImage(soft, 0, 0, c.width, c.height);
    soft = c;
  }
  texture(1, soft);
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
  for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(prog, 'uVessels'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'uSoft'), 1);

  /* Timeline. p is the playhead of the opening (0 to the last data-stop); view is the smoothed page scroll */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const root = document.documentElement;
  const scenes = [...stage.querySelectorAll('.scene')];
  const stops = scenes.map(el => +el.dataset.stop);
  const LAST = stops.length - 1;
  const SECONDS = [1.9, 3.6, 2.3]; // time each step takes to play
  const cue = stage.querySelector('.cue');
  const dots = [...stage.querySelectorAll('.steps button')];
  const dawn = document.getElementById('dawn'), dawnText = dawn.firstElementChild;
  let p = 0, speed = 0, step = 0, glide = null, arrived = 0, goHome = false;
  let view = 0, lx = 0.3, ly = 0.35, tx = null, ty = null, born = 0, quality = small ? 1.25 : 1.5, slow = 0, last = 0, raf = 0, dirty = true;

  const mark = () => dots.forEach((d, i) => i === step ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'));
  // Glide to a step at a steady pace. It starts at the current speed, so turning back half way is smooth too.
  const go = (to, seconds) => {
    to = clamp(to, 0, LAST);
    if (to === step && !glide) return;
    const [lo, hi] = [Math.min(step, to), Math.max(step, to)];
    const time = seconds || clamp(SECONDS.slice(lo, hi).reduce((a, b) => a + b, 0), 1.2, 4.5);
    glide = { from: p, to: stops[to], speed, time, t: 0, dir: Math.sign(stops[to] - p) };
    step = to;
    mark();
  };
  const play = dt => {
    if (!glide) return;
    const g = glide, before = p;
    g.t = Math.min(g.time, g.t + dt);
    const x = g.t / g.time, x2 = x * x, x3 = x2 * x;
    p = clamp((2 * x3 - 3 * x2 + 1) * g.from + (x3 - 2 * x2 + x) * g.time * g.speed + (3 * x2 - 2 * x3) * g.to, 0, stops[LAST]);
    speed = dt ? (p - before) / dt : speed;
    if (x === 1) { glide = null; speed = 0; arrived = performance.now(); }
  };

  /* Input. Only at the very top of the page, and only while the story has a step left in that direction. */
  const atTop = () => scrollY <= 2;
  const more = dir => dir > 0 ? step < LAST : step > 0;
  const turn = dir => { if (glide && glide.dir === dir) return; go(step + dir); };

  let wheelAt = 0, wheelSize = 0;
  addEventListener('wheel', e => {
    if (!root.classList.contains('world') || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    if (document.querySelector('dialog[open]')) return;
    const now = performance.now(), size = Math.abs(e.deltaY), dir = Math.sign(e.deltaY);
    const fresh = now - wheelAt > 160;                     // a new gesture, not the tail of the last one
    const pushed = size > wheelSize * 1.5 && size > 20;    // or a new push on a trackpad
    wheelAt = now; wheelSize = size;
    if (!atTop()) return;
    if (glide) { e.preventDefault(); if (fresh) turn(dir); return; }
    const settled = now - arrived > 700;
    if (!more(dir)) { if (dir > 0 && !fresh && !settled) e.preventDefault(); return; }
    e.preventDefault();
    if (dir < 0 ? fresh : fresh || (pushed && now - arrived > 250) || settled) turn(dir);
  }, { passive: false });

  let touchY = null, touchUsed = false;
  addEventListener('touchstart', e => { touchY = e.touches.length === 1 ? e.touches[0].clientY : null; touchUsed = false; }, { passive: true });
  addEventListener('touchmove', e => {
    if (touchY === null || e.touches.length > 1 || !root.classList.contains('world') || !atTop() || document.querySelector('dialog[open]')) return;
    const dy = touchY - e.touches[0].clientY, dir = Math.sign(dy);
    if (!dir || !(touchUsed || glide || more(dir)) || !e.cancelable) return;
    e.preventDefault();
    if (!touchUsed && Math.abs(dy) > 22) { touchUsed = true; turn(dir); }
  }, { passive: false });

  addEventListener('keydown', e => {
    const dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!dir || e.altKey || e.ctrlKey || e.metaKey || !root.classList.contains('world') || !atTop() || !(glide || more(dir))) return;
    if (document.querySelector('dialog[open]') || e.target.closest('input, textarea, select') || (e.key === ' ' && e.target.closest('a, button'))) return;
    e.preventDefault();
    if (!e.repeat) turn(dir);
  });
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  document.querySelectorAll('a[href="#hero"]').forEach(a => a.addEventListener('click', () => { goHome = true; }));

  // Leaving by a link, the scrollbar or a search takes the picture to the retina, where the rest of the page lives
  let lastY = 0;
  addEventListener('scroll', () => {
    if (scrollY > lastY + 2) goHome = false;
    lastY = scrollY;
    if (goHome) { if (atTop()) { goHome = false; go(0, 2.4); } return; }
    if (scrollY > innerHeight * 0.12 && step !== LAST) go(LAST, 1.4);
  }, { passive: true });

  /* Camera. For each section: where the retina's centre is, how large it is and how bright.
     Units are half the short side of the screen. disc: [x, y] puts the optic disc there instead. */
  const PATH = {
    products: { at: [-0.75, 0.15], r: 1.9, dim: 0.42 },
    oqgen: { at: [0.5, -0.35], r: 2.3, dim: 0.4 },
    about: { disc: [0.1, 0.75], r: 2.7, dim: 0.34 },
    oqmega: { at: [-1.1, -0.5], r: 1.8, dim: 0.42 },
    why: { at: [1.1, 0.45], r: 1.9, dim: 0.42 },
    vision: { disc: [0, -0.75], r: 2.9, dim: 0.33 },
    quote: { disc: [0.1, -0.5], r: 3.1, dim: 0.33 },
    dawn: { disc: [0, 0], r: 3.3, dim: 1 },
    news: { disc: [-0.9, 0.3], r: 2.6, dim: 1 },
    contact: { disc: [0.7, -0.2], r: 3.1, dim: 1 },
  };
  let keys = [], dawnTop = 0, dawnRun = 1;
  const measure = () => {
    const top = el => el.getBoundingClientRect().top + scrollY;
    keys = Object.entries(PATH).map(([id, k]) => {
      const el = document.getElementById(id);
      const y = id === 'dawn' ? top(el) : top(el) + Math.min(el.offsetHeight / 2, innerHeight) - innerHeight / 2;
      const [x0, y0] = k.at || [k.disc[0] + 0.34 * k.r, k.disc[1] - 0.02 * k.r];
      // On tall screens text covers the whole picture, so it is darker there
      const dim = k.dim < 1 && innerHeight > innerWidth ? k.dim * 0.78 : k.dim;
      return { y, v: [x0, y0, k.r, dim] };
    });
    dawnTop = top(dawn); dawnRun = Math.max(1, dawn.offsetHeight - innerHeight);
    dirty = true;
  };
  // A smooth curve through the section positions, starting from where the opening ends
  const camera = (y, start) => {
    const k = [{ y: 0, v: start }, ...keys];
    let i = 0;
    while (i < k.length - 2 && y > k[i + 1].y) i++;
    const a = k[i], b = k[i + 1], h = b.y - a.y, x = clamp((y - a.y) / h);
    const slope = (j, n) => j <= 0 || j >= k.length - 1 ? 0 : (k[j + 1].v[n] - k[j - 1].v[n]) / (k[j + 1].y - k[j - 1].y);
    return start.map((_, n) => {
      const x2 = x * x, x3 = x2 * x;
      return (2 * x3 - 3 * x2 + 1) * a.v[n] + (x3 - 2 * x2 + x) * h * slope(i, n) + (3 * x2 - 2 * x3) * b.v[n] + (x3 - x2) * h * slope(i + 1, n);
    });
  };

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, quality);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    dirty = true;
  };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const m = Math.min(canvas.clientWidth, canvas.clientHeight) / 2;
    tx = (e.clientX - canvas.clientWidth / 2) / m; ty = (canvas.clientHeight / 2 - e.clientY) / m;
  }, { passive: true });

  const stop = () => {
    cancelAnimationFrame(raf);
    sizes.disconnect();
    stage.classList.remove('live');
    root.classList.remove('world');
    [...scenes, dawnText].forEach(el => el.removeAttribute('style'));
  };
  canvas.addEventListener('webglcontextlost', stop);

  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = now - last; last = now;
    born = born || now;
    play(Math.min(dt, 50) / 1000); // a slow frame delays the story instead of skipping part of it
    const moved = scrollY - view;
    view = Math.abs(moved) < 0.3 ? scrollY : view + moved * (1 - Math.exp(-dt / 130));

    const W = canvas.clientWidth, H = canvas.clientHeight, m = Math.min(W, H) / 2, half = W / 2 / m, high = H / 2 / m;
    const wide = W > H * 1.05, t = (now - born) / 1000;
    const inHero = view < innerHeight;

    const ex = wide ? half * 0.45 : 0;
    // On short phones the picture shrinks to leave room for the text
    const fit = wide ? 1 : clamp((stage.clientHeight - 404) / (1.84 * m), 0.66, 1);
    const ey = wide ? -0.02 : fit < 1 ? high - 84 / m - 0.92 * fit : high * 0.3;
    const into = ease(0.28, 0.5, p), center = ease(0.28, 0.42, p);
    const ix = mix(ex, wide ? half * 0.4 : 0, center);
    const wander = inHero ? [Math.sin(t * 0.43) * 0.5 + ex * 0.8, Math.sin(t * 0.61 + 1) * 0.3 + ey + 0.35] : [0, 0.2];
    const k = 1 - Math.exp(-dt / 160);
    const dx = (tx === null ? wander[0] : tx) - lx, dy = (ty === null ? wander[1] : ty) - ly;
    lx += dx * k; ly += dy * k;

    // Below the opening nothing moves by itself, so nothing is drawn until something changes
    if (!inHero && !glide && !dirty && view === scrollY && Math.abs(moved) < 0.3 && Math.abs(dx) + Math.abs(dy) < 0.004) { slow = 0; return; }
    dirty = false;
    // Slower devices get fewer pixels. If that is not enough, they get the still version.
    if (t > 2 && dt > 34 && dt < 3000) slow += dt > 110 ? 8 : 1; else slow = Math.max(0, slow - 0.5);
    if (slow > 30) {
      slow = 0;
      if (quality > 0.8) { quality = Math.max(0.8, quality * 0.8); resize(); }
      else if (dt > 110 && p < 0.03 && atTop()) { stop(); return; }
    }

    const open = ease(0.35, 2.3, t), blink = Math.exp(-(((t % 7) - 5.2) ** 2) * 90) * (1 - ease(0.02, 0.1, p));
    const near = Math.exp(-((lx - ix) ** 2 + (ly - ey) ** 2) * 1.2); // pupils close down in light
    const cloud = ease(0.02, 0.2, p) * (1 - ease(0.27, 0.36, p));
    const day = clamp((view - dawnTop + innerHeight * 0.25) / (dawnRun + innerHeight * 0.25));
    const [cx, cy, cr, dim] = camera(view, [wide ? half * 0.4 : 0, ey, (wide ? 0.93 : 0.92) * fit, 1]);

    u('uRes', canvas.width, canvas.height);
    u('uTime', t);
    u('uLight', lx, ly);
    u('uEye', ix + (lx - ix) * 0.05 * (1 - center), ey + (ly - ey) * 0.05 * (1 - center));
    u('uIris', (wide ? 0.56 : 0.48) * fit * Math.exp(into * 3.3));
    u('uPupil', mix(0.44 - 0.15 * near * open + 0.008 * Math.sin(t * 2.1), 0.5, center));
    u('uOpen', clamp(open * (1 - blink) * (1 - cloud * 0.18) + into * 0.5, 0.001, 1.5));
    u('uCloud', cloud);
    u('uInside', ease(0.35, 0.44, p));
    u('uRet', cx, cy);
    u('uRetR', cr * mix(0.35, 1, ease(0.35, 0.52, p)));
    u('uGrow', ease(0.44, 0.63, p) * 1.25);
    u('uRidge', ease(0.58, 0.64, p));
    u('uScan', clamp((p - 0.655) / 0.1));
    u('uFlood', clamp(day / 0.62));
    u('uDay', ease(0.62, 1, day));
    u('uCalm', ease(0, innerHeight * 0.8, view));
    u('uDim', dim * (1 - cloud * 0.5));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const show = (el, o) => {
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      el.style.filter = o > 0.99 ? 'none' : `blur(${((1 - o) * 10).toFixed(1)}px)`; // text comes into focus too
    };
    if (inHero) {
      scenes.forEach(el => show(el, ease(+el.dataset.from - 0.03, +el.dataset.from, p) * (1 - ease(+el.dataset.to, +el.dataset.to + 0.03, p))));
      cue.style.opacity = (1 - ease(0.01, 0.05, p)).toFixed(2);
    }
    show(dawnText, ease(0.36, 0.56, day));
  };

  root.classList.add('world');
  stage.classList.add('live');
  mark();
  const sizes = new ResizeObserver(() => { resize(); measure(); });
  sizes.observe(canvas);
  sizes.observe(document.body);
  resize();
  // The page may have opened at a link further down; the heights above it have just changed
  if (location.hash.length > 1 && location.hash !== '#hero') document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  measure();
  if (scrollY > innerHeight * 0.12) { step = LAST; p = stops[LAST]; mark(); }
  view = scrollY;
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
  last = performance.now();
  raf = requestAnimationFrame(frame);
})();
