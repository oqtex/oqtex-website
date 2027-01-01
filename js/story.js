'use strict';
/* Opening story. One full-screen shader draws an eye, then the retina behind its pupil.
   Scroll position decides what it shows; the pointer moves the light. */
(() => {
  const stage = document.getElementById('hero');
  const canvas = document.getElementById('eye');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;

  const FRAG = `
precision highp float;
uniform vec2 uRes, uEye, uRet, uLight;   // centres and light, in units of half the short side
uniform float uTime, uIris, uRetR, uOpen, uPupil, uCloud, uInside, uGrow, uRidge, uScan, uFlood, uDim;
uniform sampler2D uVessels;              // r artery, g vein, b how far from the optic disc

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }

vec3 retina(vec2 q){
  float r = length(q), a = atan(q.y, q.x);
  float lim = .78 + .012 * sin(2. * a + 1.) + .006 * sin(9. * a) + .02;
  vec3 tex = texture2D(uVessels, q * .5 + .5).rgb;
  float grown = smoothstep(0., .03, uGrow - tex.b);
  vec3 base = mix(vec3(.66, .25, .15), vec3(.40, .10, .13), smoothstep(0., 1.05, length(q - vec2(-.34, .02))));
  base *= .88 + .24 * fbm(q * 5.);
  vec3 pale = vec3(.33, .13, .15) * (.9 + .2 * fbm(q * 9.));
  vec3 c = mix(base, pale, smoothstep(lim - .02, lim + .03, r));
  c *= 1. - .6 * exp(-dot(q - vec2(.2, .06), q - vec2(.2, .06)) * 60.);
  c = mix(c, vec3(.24, .03, .07), tex.g * grown * .92);
  c = mix(c, vec3(.95, .55, .36), tex.r * grown * .95);
  float od = length((q - vec2(-.34, .02)) * vec2(1.15, 1.));
  c = mix(c, vec3(1., .82, .62), smoothstep(.088, .07, od) * (1. - .55 * max(tex.r, tex.g) * grown));
  c += vec3(.5, .24, .12) * exp(-od * 7.) * .6;
  // the growing tips glow
  c += vec3(1., .6, .35) * max(tex.r, tex.g) * smoothstep(.09, 0., abs(uGrow - tex.b - .03)) * .7 * step(uGrow, 1.1);
  // ridge, and the reading sweep that finds it
  float turn = fract(a / 6.28318 + .25);
  float found = smoothstep(0., .02, uScan * 1.05 - turn);
  found *= mix(smoothstep(0., .03, turn), 1., smoothstep(.9, 1., uScan)); // no seam where the sweep begins
  float ridge = smoothstep(.016, .0, abs(r - lim));
  c = mix(c, vec3(.93, .74, .66), ridge * uRidge * .55);
  c += vec3(1., .78, .5) * (ridge * 1.1 + .55 * exp(-abs(r - lim) * 26.)) * found * step(.001, uScan);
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
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .018 * (1. - uFlood);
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
        segs.push([x, y, nx, ny, width, vein, dist]);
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
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, drawVessels(small ? 1024 : 2048));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  /* Timeline */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const scenes = [...stage.querySelectorAll('.scene')];
  const cue = stage.querySelector('.cue');
  let scroll = 0, lx = 0.3, ly = 0.35, tx = null, ty = null, born = 0, quality = small ? 1.25 : 1.5, slow = 0, last = 0, raf = 0;

  const target = () => clamp(-stage.getBoundingClientRect().top / (stage.offsetHeight - innerHeight));
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, quality);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  stage.addEventListener('pointermove', e => {
    const m = Math.min(innerWidth, innerHeight) / 2;
    tx = (e.clientX - innerWidth / 2) / m; ty = (innerHeight / 2 - e.clientY) / m;
  }, { passive: true });

  const stop = () => {
    cancelAnimationFrame(raf);
    watch.disconnect();
    stage.classList.remove('live');
    scenes.forEach(el => el.removeAttribute('style'));
  };

  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = now - last; last = now;
    born = born || now;
    // Slower devices get fewer pixels. If that is not enough, they get the still version.
    if (dt > 34 && dt < 3000) slow += dt > 110 ? 8 : 1; else slow = Math.max(0, slow - 0.5);
    if (slow > 30) {
      slow = 0;
      if (quality > 0.55) { quality *= 0.7; resize(); }
      else if (dt > 110 && scroll < 0.03) { stop(); return; }
    }
    scroll += (target() - scroll) * (1 - Math.exp(-dt / 110));
    const p = scroll, t = (now - born) / 1000;
    const wide = canvas.width > canvas.height * 1.05;
    const half = canvas.width / Math.min(canvas.width, canvas.height), high = canvas.height / Math.min(canvas.width, canvas.height);

    const ex = wide ? half * 0.45 : 0, m = Math.min(innerWidth, innerHeight) / 2;
    // On short phones the picture shrinks to leave room for the text
    const fit = wide ? 1 : clamp((innerHeight - 404) / (1.84 * m), 0.66, 1);
    const ey = wide ? -0.02 : fit < 1 ? high - 84 / m - 0.92 * fit : high * 0.3;
    const into = ease(0.33, 0.5, p), center = ease(0.33, 0.42, p);
    const ix = mix(ex, wide ? half * 0.4 : 0, center);
    const open = ease(0.35, 2.3, t), blink = Math.exp(-(((t % 7) - 5.2) ** 2) * 90) * (1 - ease(0.1, 0.2, p));
    const wander = [Math.sin(t * 0.43) * 0.5 + ex * 0.8, Math.sin(t * 0.61 + 1) * 0.3 + ey + 0.35];
    const k = 1 - Math.exp(-dt / 160);
    lx += ((tx === null ? wander[0] : tx) - lx) * k;
    ly += ((ty === null ? wander[1] : ty) - ly) * k;
    const near = Math.exp(-((lx - ix) ** 2 + (ly - ey) ** 2) * 1.2); // pupils close down in light
    const cloud = ease(0.14, 0.2, p) * (1 - ease(0.31, 0.37, p));

    u('uRes', canvas.width, canvas.height);
    u('uTime', t);
    u('uLight', lx, ly);
    u('uEye', ix + (lx - ix) * 0.05 * (1 - center), ey + (ly - ey) * 0.05 * (1 - center));
    u('uIris', (wide ? 0.56 : 0.48) * fit * Math.exp(into * 3.3));
    u('uPupil', mix(0.44 - 0.15 * near * open + 0.008 * Math.sin(t * 2.1), 0.5, center));
    u('uOpen', clamp(open * (1 - blink) * (1 - cloud * 0.18) + into * 0.5, 0.001, 1.5));
    u('uCloud', cloud);
    u('uInside', ease(0.35, 0.44, p));
    u('uRet', wide ? half * 0.4 : 0, ey);
    u('uRetR', (wide ? 0.93 : 0.92) * fit * mix(0.35, 1, ease(0.35, 0.52, p)) * (1 + 0.25 * ease(0.82, 0.95, p)));
    u('uGrow', ease(0.44, 0.63, p) * 1.25);
    u('uRidge', ease(0.58, 0.64, p));
    u('uScan', clamp((p - 0.655) / 0.1));
    u('uFlood', clamp((p - 0.81) / 0.1));
    u('uDim', 1 - cloud * 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    scenes.forEach(el => {
      const a = +el.dataset.from, b = +el.dataset.to;
      const o = ease(a - 0.03, a, p) * (1 - ease(b, b + 0.03, p));
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      el.style.filter = o > 0.99 ? 'none' : `blur(${((1 - o) * 10).toFixed(1)}px)`; // text comes into focus too
    });
    cue.style.opacity = (1 - ease(0.01, 0.05, p)).toFixed(2);
  };

  stage.classList.add('live');
  new ResizeObserver(resize).observe(canvas);
  resize();
  scroll = target();
  const watch = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  watch.observe(stage);

  // The page may have opened at a link further down; the story's height has just changed
  if (location.hash.length > 1 && location.hash !== '#hero') document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
})();
