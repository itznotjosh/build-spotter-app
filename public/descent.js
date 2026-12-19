// Build Spotter: "Four levels down". The home page is a descent through a night parking structure.
// Roof: a wheel of light over the shaft. Ramp: two threads of light run down the spiral. Parts: a ring of parts
// with lit names. Garage: a flooded floor with turning rings that ripples where you tap.
// Scroll or swipe drives the camera; the one-minute tour flies it for you. Sound is made in code and starts off.
// Everything here is procedural (no downloads besides three.js), and it stays out of the way of the app:
// it only runs while the home view is on screen.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const $ = id => document.getElementById(id);
const home = $("home"), canvas = $("sceneCanvas"), levels = [...document.querySelectorAll("#home .lvl")];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const saveData = !!navigator.connection?.saveData;
const LEVELS = levels.length;                       // 4
const TOUR_SECONDS = 60;

function gl2() { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } }
if (!canvas || !levels.length || !gl2() || saveData) {
  document.body.classList.add("no-gl");
} else {
  start();
}

function start() {
  document.body.classList.add("gl");
  const phone = matchMedia("(max-width: 700px)").matches || matchMedia("(pointer: coarse)").matches;

  /* ---------------- renderer, scene, camera ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, powerPreference: "high-performance" });
  let dprCap = phone ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(dprCap, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07060a);
  scene.fog = new THREE.FogExp2(0x0b0908, 0.018);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
  const camLight = new THREE.PointLight(0xffe2b0, 34, 18, 1.4); camLight.position.set(0, .6, 0); camera.add(camLight); scene.add(camera);   // a lamp you carry down

  const AMBER = new THREE.Color(0xffab1f), WARM = new THREE.Color(0xfff1d2);

  /* ---------------- textures made in code ---------------- */
  function noiseCanvas(size, base, spread, specks) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const x = c.getContext("2d"), img = x.createImageData(size, size), d = img.data;
    // a few octaves of value noise, then pits and stains: poured concrete
    const grid = (n) => { const g = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return g; };
    const oct = [[4, .5], [16, .3], [64, .2]].map(([n, w]) => ({ n, w, g: grid(n) }));
    for (let y = 0; y < size; y++) for (let xx = 0; xx < size; xx++) {
      let v = 0;
      for (const o of oct) {
        const fx = xx / size * o.n, fy = y / size * o.n, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, n1 = o.n + 1;
        const a = o.g[iy * n1 + ix], b = o.g[iy * n1 + ix + 1], c2 = o.g[(iy + 1) * n1 + ix], d2 = o.g[(iy + 1) * n1 + ix + 1];
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        v += o.w * ((a * (1 - sx) + b * sx) * (1 - sy) + (c2 * (1 - sx) + d2 * sx) * sy);
      }
      const k = (y * size + xx) * 4, l = base + (v - .5) * spread;
      d[k] = l * 1.04; d[k + 1] = l; d[k + 2] = l * .92; d[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    for (let i = 0; i < specks; i++) {
      x.fillStyle = `rgba(${Math.random() < .5 ? "0,0,0" : "255,240,220"},${Math.random() * .25})`;
      const r = Math.random() * 1.6 + .3; x.beginPath(); x.arc(Math.random() * size, Math.random() * size, r, 0, 7); x.fill();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4; return t;
  }
  const concrete = noiseCanvas(phone ? 256 : 512, 92, 70, phone ? 900 : 3000);
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.25, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glow = (color, size, op = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
    s.scale.set(size, size, 1); return s;
  };
  const lit = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, fog: true });

  const concreteMat = (rep) => { const t = concrete.clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]);
    return new THREE.MeshStandardMaterial({ map: t, color: 0x67625d, roughness: .92, metalness: 0 }); };
  const bronze = new THREE.MeshStandardMaterial({ color: 0x7a5a32, metalness: .85, roughness: .38 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: .9, roughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141312, metalness: .2, roughness: .8 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: .95 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xffab1f, metalness: .3, roughness: .4, emissive: 0x331f00 });

  /* ---------------- sky and city ---------------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: `varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 v; void main(){ float h = v.y;
      vec3 top = vec3(.018,.016,.03), hz = vec3(.16,.085,.03);
      vec3 c = mix(hz, top, smoothstep(-.02,.35,h)); c += vec3(.25,.12,.03)*exp(-abs(h)*22.)*.6;
      gl_FragColor = vec4(c,1.); }`,
  }));
  scene.add(sky);
  {
    // distant blocks with lit windows, on a wide ring around the structure
    const n = phone ? 90 : 180;
    const winC = document.createElement("canvas"); winC.width = 64; winC.height = 128; const wx = winC.getContext("2d");
    wx.fillStyle = "#08070a"; wx.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) if (Math.random() < .35) {
      wx.fillStyle = Math.random() < .7 ? "rgba(255,190,110,.9)" : "rgba(255,240,220,.8)"; wx.fillRect(x, y, 4, 4); }
    const wt = new THREE.CanvasTexture(winC); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: wt, color: 0x8a8a8a, fog: true }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 140 + Math.random() * 150, h = 10 + Math.random() ** 2 * 70, w = 8 + Math.random() * 14;
      p.set(Math.cos(a) * r, h / 2 - 30, Math.sin(a) * r); s.set(w, h, w); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
      m.compose(p, q, s); city.setMatrixAt(i, m);
    }
    scene.add(city);
  }

  /* ---------------- level 1: the roof ---------------- */
  const R = 14;                                        // the shaft's inner radius
  const roof = new THREE.Mesh(new THREE.RingGeometry(R, 120, 64, 1), concreteMat([30, 30]));
  roof.rotation.x = -Math.PI / 2; scene.add(roof);
  // painted bay lines on the roof
  {
    const lines = new THREE.Group();
    const lm = new THREE.MeshBasicMaterial({ color: 0x6f6a62, fog: true });
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, b = new THREE.Mesh(new THREE.PlaneGeometry(.12, 5.5), lm);
      b.rotation.x = -Math.PI / 2; b.rotation.z = -a; b.position.set(Math.cos(a) * 20.5, .01, Math.sin(a) * 20.5); lines.add(b);
    }
    scene.add(lines);
  }
  // parapet around the opening
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.1, 64, 1, true), concreteMat([12, 1]));
  lip.material.side = THREE.DoubleSide; lip.position.y = .55; scene.add(lip);
  const lipLight = new THREE.Mesh(new THREE.TorusGeometry(R - .05, .03, 6, 128), lit(0xffab1f, 1.6));
  lipLight.rotation.x = Math.PI / 2; lipLight.position.y = 1.1; scene.add(lipLight);

  // sodium lamps: pole, head, a cone of light and a pool on the deck
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { c: { value: AMBER.clone().multiplyScalar(.5) } },
    vertexShader: `varying float vy; varying vec3 vn; varying vec3 vv; void main(){ vy = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.);
      vn = normalize(normalMatrix*normal); vv = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 c; varying float vy; varying vec3 vn; varying vec3 vv; void main(){
      float edge = pow(abs(dot(vn,vv)), 1.6); gl_FragColor = vec4(c*vy*vy*edge*.55, 1.); }`,
  });
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: AMBER.clone().multiplyScalar(.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .26, x = Math.cos(a) * 24, z = Math.sin(a) * 24, g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 8, 8), dark); pole.position.y = 4; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, .12, .12), dark); arm.position.set(-1, 8, 0); g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, .14, .45), lit(0xffd08a, 2)); head.position.set(-1.9, 7.92, 0); g.add(head);
    const hg = glow(AMBER, 3.2, .9); hg.position.set(-1.9, 7.8, 0); g.add(hg);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7.8, 24, 1, true), coneMat); cone.position.set(-1.9, 3.95, 0); g.add(cone);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(-1.9, .02, 0); g.add(pool);
    g.position.set(x, 0, z); g.rotation.y = -a + Math.PI; scene.add(g);
  }

  // the wheel of light over the shaft
  const wheel = new THREE.Group();
  {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5, .07, 12, 160), lit(0xffd08a, 1.15)); wheel.add(rim);
    const lip2 = new THREE.Mesh(new THREE.TorusGeometry(4.55, .035, 8, 140), lit(0xffab1f, 1.4)); wheel.add(lip2);
    const hub = new THREE.Mesh(new THREE.TorusGeometry(.75, .06, 8, 48), lit(0xffc25a, 1.8)); wheel.add(hub);
    const spokeM = lit(0xffab1f, .9);
    for (let i = 0; i < 10; i++) {                  // five double spokes
      const a = Math.floor(i / 2) / 5 * Math.PI * 2 + (i % 2 ? .07 : -.07);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(3.8, .04, .04), spokeM);
      sp.position.set(Math.cos(a) * 2.65, Math.sin(a) * 2.65, 0); sp.rotation.z = a; wheel.add(sp);
    }
    const halo = glow(AMBER, 15, .2); wheel.add(halo);
    const halo2 = glow(WARM, 5, .14); wheel.add(halo2);
  }
  wheel.position.set(0, 7.6, 0); wheel.rotation.y = .5; scene.add(wheel);
  const wheelLight = new THREE.PointLight(0xffab1f, 26, 40, 1.6); wheelLight.position.set(0, 7.6, 0); scene.add(wheelLight);
  const moon = new THREE.DirectionalLight(0x9fb0ff, .25); moon.position.set(-30, 50, 20); scene.add(moon);
  scene.add(new THREE.HemisphereLight(0x2a2440, 0x140e08, .35));

  /* ---------------- level 2: the ramp, two threads of light ---------------- */
  const DEPTH = 46;                                    // floor of the garage level
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(R, R, DEPTH + 2, 64, 1, true), concreteMat([10, 8]));
  shaft.material.side = THREE.BackSide; shaft.position.y = -DEPTH / 2 - 1; scene.add(shaft);
  // floor slab edges every level, a thin lit line where each slab meets the shaft
  for (const y of [-8, -16, -24]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R - .02, R - .02, .5, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: .9, side: THREE.BackSide }));
    band.position.y = y; scene.add(band);
  }
  const RAMP_TOP = -1, RAMP_BOT = -26, TURNS = 2.25, rIn = 7.2, rOut = R - .1;
  const helix = (t, r) => { const a = t * TURNS * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, RAMP_TOP + (RAMP_BOT - RAMP_TOP) * t, Math.sin(a) * r); };
  {
    const N = phone ? 180 : 320, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = helix(t, rIn), b = helix(t, rOut), a2 = a.clone(), b2 = b.clone(); a2.y -= .55; b2.y -= .55;
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, a2.x, a2.y, a2.z);
      uv.push(0, t * 40, 1.4, t * 40, 0, t * 40 + .1);
      if (i < N) { const k = i * 3, n = k + 3;
        idx.push(k, n, k + 1, k + 1, n, n + 1);          // deck
        idx.push(k + 2, n + 2, k, k, n + 2, n); }        // inner edge face
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = concreteMat([1, 1]); m.side = THREE.DoubleSide; scene.add(new THREE.Mesh(g, m));
  }
  // the two threads: tubes along the ramp with light running down them
  const threadMat = (col, speed, phase) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { t: { value: 0 }, c: { value: col.clone() }, s: { value: speed }, ph: { value: phase }, run: { value: 1 } },
    vertexShader: `varying vec2 vu; void main(){ vu = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t,s,ph,run; uniform vec3 c; varying vec2 vu; void main(){
      float x = vu.x*9. - t*s*run + ph;
      float f = fract(x); float head = smoothstep(.0,.02,f)*pow(1.-f, 5.);           // a bright head with a long tail
      float base = .3;
      gl_FragColor = vec4(c*(base + head*3.4), 1.); }`,
  });
  const curveOf = (r, lift) => new THREE.CatmullRomCurve3(Array.from({ length: 120 }, (_, i) => { const v = helix(i / 119, r); v.y += lift; return v; }));
  const curveA = curveOf(rIn + .55, .18), curveB = curveOf(rOut - .6, .18);
  const threadA = new THREE.Mesh(new THREE.TubeGeometry(curveA, phone ? 400 : 700, .08, 6), threadMat(AMBER, .35, 0));
  const threadB = new THREE.Mesh(new THREE.TubeGeometry(curveB, phone ? 400 : 700, .08, 6), threadMat(WARM, .28, .5));
  scene.add(threadA, threadB);
  // glowing heads riding each thread, down the spiral
  const comets = [];
  for (const [curve, col, sp, n] of [[curveA, AMBER, .018, 7], [curveB, WARM, .014, 6]])
    for (let i = 0; i < n; i++) { const g = glow(col, 1.6, .9); scene.add(g); comets.push({ g, curve, sp, u: i / n }); }
  const rampLight = new THREE.PointLight(0xffab1f, 40, 30, 1.6); scene.add(rampLight);

  /* ---------------- level 3: the parts ring, each part named in light ---------------- */
  const PARTS_Y = -30;
  const partsFloor = new THREE.Mesh(new THREE.RingGeometry(4.2, R, 64, 1), concreteMat([10, 10]));
  partsFloor.rotation.x = -Math.PI / 2; partsFloor.position.y = PARTS_Y; scene.add(partsFloor);
  const inlay = new THREE.Mesh(new THREE.TorusGeometry(4.25, .05, 6, 96), lit(0xffab1f, 1.6)); inlay.rotation.x = Math.PI / 2; inlay.position.y = PARTS_Y + .02; scene.add(inlay);
  const parts = new THREE.Group(); scene.add(parts);
  const labels = [];
  function label(lines) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 160; const x = c.getContext("2d");
    x.textAlign = "center";
    x.shadowColor = "rgba(255,171,31,.9)"; x.shadowBlur = 18;
    x.fillStyle = "#ffcf80"; x.font = `900 62px Archivo, "Arial Narrow", sans-serif`; x.fontStretch = "condensed";
    x.fillText(lines[0], 256, 66);
    x.shadowBlur = 8; x.fillStyle = "rgba(255,236,210,.85)"; x.font = `700 26px Archivo, sans-serif`; x.fillText(lines[1], 256, 116);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }));
    s.scale.set(3.4, 1.06, 1); labels.push({ s, lines }); return s;
  }
  const make = {
    wheel() { const g = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(1.05, .32, 14, 40), rubber); g.add(tire);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .5, 40, 1, true), steel); barrel.rotation.x = Math.PI / 2; g.add(barrel);
      const lipR = new THREE.Mesh(new THREE.TorusGeometry(.82, .04, 8, 48), steel); lipR.position.z = .25; g.add(lipR);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, s = new THREE.Mesh(new THREE.BoxGeometry(.72, .07, .05), steel);
        s.position.set(Math.cos(a) * .42, Math.sin(a) * .42, .22); s.rotation.z = a; g.add(s); }
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .08, 20), paint); cap.rotation.x = Math.PI / 2; cap.position.z = .25; g.add(cap);
      return g; },
    brake() { const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .09, 48), steel); disc.rotation.x = Math.PI / 2; g.add(disc);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .3, 32), dark); hat.rotation.x = Math.PI / 2; g.add(hat);
      const cal = new THREE.Mesh(new THREE.BoxGeometry(.5, .9, .42), paint); cal.position.set(.78, .35, 0); cal.rotation.z = -.4; g.add(cal);
      return g; },
    coilover() { const g = new THREE.Group();
      const pts = Array.from({ length: 140 }, (_, i) => { const t = i / 139, a = t * Math.PI * 2 * 7; return new THREE.Vector3(Math.cos(a) * .34, -.9 + t * 1.6, Math.sin(a) * .34); });
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, .055, 6), paint));
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 1.6, 20), steel); body.position.y = -.4; g.add(body);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .9, 12), steel); rod.position.y = .9; g.add(rod);
      for (const y of [.72, -.98]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .07, 28), dark); p.position.y = y; g.add(p); }
      return g; },
    turbo() { const g = new THREE.Group();
      const snail = new THREE.Mesh(new THREE.TorusGeometry(.5, .28, 14, 32, Math.PI * 1.7), steel); g.add(snail);
      const inlet = new THREE.Mesh(new THREE.CylinderGeometry(.3, .34, .6, 24, 1, true), steel); inlet.rotation.x = Math.PI / 2; inlet.position.z = .3; inlet.material = steel; g.add(inlet);
      const outlet = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .7, 16), steel); outlet.position.set(.75, .35, 0); outlet.rotation.z = Math.PI / 2; g.add(outlet);
      return g; },
    exhaust() { const g = new THREE.Group();
      const prof = [[.0, -1], [.32, -1], [.34, -.2], [.42, .55], [.46, 1], [.4, 1]].map(([r, y]) => new THREE.Vector2(r, y));
      const tip = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), steel); tip.material = steel; tip.rotation.z = Math.PI / 2; g.add(tip);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.44, .03, 8, 40), lit(0xffab1f, 1.2)); ring.rotation.y = Math.PI / 2; ring.position.x = -1; g.add(ring);
      return g; },
    wing() { const g = new THREE.Group();
      const s = new THREE.Shape(); s.moveTo(-1.3, 0); s.quadraticCurveTo(0, .32, 1.3, 0); s.lineTo(1.3, -.06); s.quadraticCurveTo(0, .16, -1.3, -.06);
      const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .7, bevelEnabled: false }), dark); blade.rotation.x = -Math.PI / 2; blade.position.y = .5; g.add(blade);
      for (const x of [-.7, .7]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.05, .6, .3), paint); st.position.set(x, .2, -.3); g.add(st); }
      return g; },
  };
  const PARTS = [
    ["wheel", ["WHEELS", "18×9.5  +38  5×114.3"]], ["coilover", ["COILOVERS", "−45 MM DROP"]], ["brake", ["BRAKES", "6-PISTON  380 MM"]],
    ["turbo", ["TURBO", "0.82 A/R"]], ["exhaust", ["EXHAUST", "4 IN TIP"]], ["wing", ["AERO", "DUCKTAIL"]],
  ];
  const beamMat = coneMat.clone(); beamMat.uniforms = { c: { value: WARM.clone().multiplyScalar(.28) } };
  PARTS.forEach(([k, lines], i) => {
    const a = i / PARTS.length * Math.PI * 2, r = 8.6, g = new THREE.Group();
    const p = make[k](); p.userData.spin = .25 + i * .03; g.add(p);
    const l = label(lines); l.position.y = 2.15; g.add(l);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7.5, 20, 1, true), beamMat); beam.position.y = 2.6; g.add(beam);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, .3, 32), bronze); plinth.position.y = -1.55; g.add(plinth);
    const pr = new THREE.Mesh(new THREE.TorusGeometry(1.3, .025, 6, 48), lit(0xffab1f, 1.4)); pr.rotation.x = Math.PI / 2; pr.position.y = -1.39; g.add(pr);
    g.position.set(Math.cos(a) * r, PARTS_Y + 1.7, Math.sin(a) * r); g.lookAt(0, PARTS_Y + 1.7, 0);
    g.userData = { part: p, angle: a }; parts.add(g);
  });
  const partsLight = new THREE.PointLight(0xffd08a, 70, 22, 1.4); partsLight.position.set(0, PARTS_Y + 5, 0); scene.add(partsLight);

  /* ---------------- level 4: the flooded garage and its turning rings ---------------- */
  const FLOOR = -DEPTH;
  const rings = new THREE.Group(), mirror = new THREE.Group(); scene.add(rings, mirror);
  const ringSpecs = [[2.2, .55, .5], [3.5, .45, -.35], [4.8, .35, .25], [6.1, .25, -.18], [7.4, .15, .12]];   // radius, height, turn speed
  const dotGeo = new THREE.SphereGeometry(.05, 6, 4);
  for (const [r, h, sp] of ringSpecs) {
    for (const grp of [rings, mirror]) {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r + .5, r + .5, .32, 96, 1, true), bronze); g.add(band);
      const top = new THREE.Mesh(new THREE.RingGeometry(r - .15, r + .5, 96, 1), bronze); top.rotation.x = -Math.PI / 2; top.position.y = .16; g.add(top);
      const line = new THREE.Mesh(new THREE.TorusGeometry(r + .5, .018, 6, 160), lit(0xffab1f, 1.8)); line.rotation.x = Math.PI / 2; line.position.y = .17; g.add(line);
      const n = Math.round(r * 9), dots = new THREE.InstancedMesh(dotGeo, lit(0xffe0a8, 2.2), n), m = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; m.makeTranslation(Math.cos(a) * (r + .2), .18, Math.sin(a) * (r + .2)); dots.setMatrixAt(i, m); }
      g.add(dots);
      // notches, so the turning reads
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, nb = new THREE.Mesh(new THREE.BoxGeometry(.06, .34, .3), dark);
        nb.position.set(Math.cos(a) * (r + .5), 0, Math.sin(a) * (r + .5)); nb.rotation.y = -a; g.add(nb); }
      g.position.y = FLOOR + h; g.userData.spin = sp; grp.add(g);
    }
  }
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .7, 64), dark); table.position.y = FLOOR + .35; rings.add(table);
  const tableRim = new THREE.Mesh(new THREE.TorusGeometry(1.6, .04, 8, 96), lit(0xffc25a, 2.4)); tableRim.rotation.x = Math.PI / 2; tableRim.position.y = FLOOR + .71; rings.add(tableRim);
  const tableGlow = glow(AMBER, 9, .45); tableGlow.position.y = FLOOR + 1.2; rings.add(tableGlow);
  mirror.scale.y = -1; mirror.position.y = 2 * FLOOR;  // reflected in the water
  const garageLight = new THREE.PointLight(0xffab1f, 80, 30, 1.5); garageLight.position.set(0, FLOOR + 6, 0); scene.add(garageLight);
  // the water: a dark sheet that lets the mirrored rings show through, with ripples where you tap
  const MAXR = 6;
  const water = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { t: { value: 0 }, rip: { value: Array.from({ length: MAXR }, () => new THREE.Vector4(0, 0, -99, 0)) }, lightPos: { value: new THREE.Vector3(0, FLOOR + 6, 0) } },
    vertexShader: `varying vec3 wp; void main(){ vec4 w = modelMatrix*vec4(position,1.); wp = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float t; uniform vec4 rip[${MAXR}]; uniform vec3 lightPos; varying vec3 wp;
      void main(){
        vec2 p = wp.xz; vec2 n = vec2(0.);
        // slow swell everywhere
        n += vec2(sin(p.x*1.3+t*.7)+sin(p.y*1.7-t*.5), cos(p.y*1.1+t*.6)+cos(p.x*2.1+t*.4))*.025;
        for(int i=0;i<${MAXR};i++){ vec4 r = rip[i]; float age = t - r.z; if(age<0.||age>4.) continue;
          vec2 d = p - r.xy; float dist = length(d); float front = age*3.2;
          float w = sin((dist-front)*7.)*exp(-pow(dist-front,2.)*1.6)*exp(-age*.9)*r.w;
          n += normalize(d+1e-4)*w*.55; }
        vec3 N = normalize(vec3(-n.x, 1., -n.y));
        vec3 V = normalize(cameraPosition - wp); vec3 L = normalize(lightPos - wp);
        float fres = .04 + .96*pow(1.-max(dot(N,V),0.),5.);
        float spec = pow(max(dot(reflect(-L,N),V),0.), 90.);
        vec3 col = vec3(.008,.007,.006) + vec3(1.,.67,.12)*spec*1.6 + vec3(.06,.04,.02)*fres;
        float edge = smoothstep(${R.toFixed(1)}, ${(R - 2).toFixed(1)}, length(p));
        gl_FragColor = vec4(col, mix(.93,.62,edge)*(1.-fres*.3));
      }`,
  }));
  water.rotation.x = -Math.PI / 2; water.position.y = FLOOR; water.renderOrder = 2; scene.add(water);
  let ripI = 0;
  function ripple(x, z, k = 1) { const r = water.material.uniforms.rip.value[ripI++ % MAXR]; r.set(x, z, clock, k); }

  /* ---------------- the camera path: stations at s = 0..3, one per level ---------------- */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const keys = [];
  const key = (s, pos, tgt) => keys.push({ s, pos, tgt });
  key(0.00, V(0, 2.6, 30), V(0, 5.4, 0));
  key(0.30, V(1.2, 5.6, 15), V(0, 7.4, 0));
  key(0.55, V(.2, 7.4, 4.2), V(0, 7.4, -2));
  key(0.72, V(0, 7.2, -1.2), V(0, 1.5, -6));             // through the wheel
  key(0.88, V(0, 1.8, -1.5), V(0, -10, 2));               // tipping over the edge, looking down the shaft
  // the spiral: ride down beside the threads
  for (let i = 0; i <= 8; i++) {
    const u = i / 8, t = .06 + u * .86, a = t * TURNS * Math.PI * 2 + .9, y = RAMP_TOP + (RAMP_BOT - RAMP_TOP) * t + 3.2;
    const ta = a + 1.3, ty = y - 13;                      // look down the shaft: the threads coil away below
    key(1 + u * .82, V(Math.cos(a) * 2.4, y, Math.sin(a) * 2.4), V(Math.cos(ta) * 5.5, ty, Math.sin(ta) * 5.5));
  }
  // the parts: stand in the middle and turn past each one
  // hold on each part in turn: wheel, coilover, brakes, turbo
  for (let i = 0; i < 4; i++) {
    const a = i / PARTS.length * Math.PI * 2;
    for (const ds of [-.035, .035]) {
      const s0 = 2 + i * .19 + ds; if (s0 < 2) continue;
      const aa = a + ds * .6;
      key(s0, V(Math.cos(aa + Math.PI) * 2.6, PARTS_Y + 3.0, Math.sin(aa + Math.PI) * 2.6), V(Math.cos(aa) * 8.6, PARTS_Y + 2.2, Math.sin(aa) * 8.6));
    }
  }
  key(2.78, V(.5, PARTS_Y - .4, .6), V(0, FLOOR, 2.5));     // drop through the hole in the floor
  key(2.92, V(0, FLOOR + 9.5, 9.5), V(0, FLOOR + .4, 0));
  key(3.00, V(0, FLOOR + 12.5, 5.2), V(0, FLOOR + .2, 0));
  const cr = (p0, p1, p2, p3, t) => {                    // Catmull-Rom on vectors
    const t2 = t * t, t3 = t2 * t;
    return new THREE.Vector3(
      .5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      .5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      .5 * (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3));
  };
  function shot(s) {
    s = Math.max(0, Math.min(3, s));
    let i = 0; while (i < keys.length - 2 && keys[i + 1].s <= s) i++;
    const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(keys.length - 1, i + 2)];
    const t = (s - b.s) / Math.max(1e-6, c.s - b.s);
    return { pos: cr(a.pos, b.pos, c.pos, d.pos, t), tgt: cr(a.tgt, b.tgt, c.tgt, d.tgt, t) };
  }

  /* ---------------- scroll, tour, timeline, levels index, keys ---------------- */
  const chrome = $("descentChrome"), bar = $("dTrack"), fill = $("dFill"), tourBtn = $("dTour"), soundBtn = $("dSound");
  const idxBtns = [...document.querySelectorAll("#dIndex button")];
  let sTarget = 0, sNow = 0;
  const tops = () => levels.map(l => l.getBoundingClientRect().top + scrollY);
  function sFromScroll() {
    const t = tops(), y = scrollY;
    if (y <= t[0]) return 0;
    for (let i = 0; i < t.length - 1; i++) if (y < t[i + 1]) return i + (y - t[i]) / (t[i + 1] - t[i]);
    return LEVELS - 1;
  }
  function scrollForS(s) {
    const t = tops(), i = Math.min(LEVELS - 2, Math.floor(s)), f = s - i;
    return s >= LEVELS - 1 ? t[LEVELS - 1] : t[i] + f * (t[i + 1] - t[i]);
  }
  let lastLvl = -1;
  function onScroll() {
    if (home.hidden) return;
    sTarget = sFromScroll();
    const li = Math.min(LEVELS - 1, Math.round(sTarget));
    if (li !== lastLvl) { if (lastLvl >= 0) chime(li); lastLvl = li;
      idxBtns.forEach((b, i) => b.setAttribute("aria-current", i === li ? "step" : "false")); }
    fill.style.transform = `scaleX(${sTarget / (LEVELS - 1)})`;
    bar.setAttribute("aria-valuenow", Math.round(sTarget / (LEVELS - 1) * 100));
    // each passage fades with its own distance from its station
    levels.forEach((l, i) => { const d = Math.abs(sTarget - i); l.style.setProperty("--on", String(Math.max(0, 1 - Math.max(0, d - .12) * 4))); });
    const past = scrollY > scrollForS(LEVELS - 1) + innerHeight * .45;
    chrome.classList.toggle("away", past);
    wake();
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { size(); onScroll(); });
  const goS = (s, smooth = true) => scrollTo({ top: scrollForS(s), behavior: smooth && !reduce.matches ? "smooth" : "auto" });
  idxBtns.forEach((b, i) => b.addEventListener("click", () => { stopTour(); goS(i); }));

  // timeline: tap or drag to seek
  let dragging = false;
  const seek = e => { const r = bar.getBoundingClientRect(); const u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); goS(u * (LEVELS - 1), false); };
  bar.addEventListener("pointerdown", e => { stopTour(); dragging = true; bar.setPointerCapture(e.pointerId); seek(e); });
  bar.addEventListener("pointermove", e => { if (dragging) seek(e); });
  bar.addEventListener("pointerup", () => { dragging = false; });
  bar.addEventListener("keydown", e => {
    const k = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25, Home: -9, End: 9 }[e.key];
    if (k == null) return; e.preventDefault(); stopTour(); goS(Math.max(0, Math.min(LEVELS - 1, sTarget + k)), false); });

  // the tour: a one-minute flight from the roof to the rings
  let touring = false, tourT0 = 0, tourFrom = 0;
  function startTour() {
    touring = true; tourFrom = sTarget >= LEVELS - 1.02 ? 0 : sTarget; tourT0 = performance.now() - tourFrom / (LEVELS - 1) * TOUR_SECONDS * 1000;
    if (tourFrom === 0) scrollTo({ top: scrollForS(0) });
    tourBtn.textContent = "Pause"; tourBtn.setAttribute("aria-pressed", "true"); chrome.classList.add("touring"); wake();
  }
  function stopTour() { if (!touring) return; touring = false; tourBtn.textContent = "Take the tour"; tourBtn.setAttribute("aria-pressed", "false"); chrome.classList.remove("touring"); }
  tourBtn.addEventListener("click", () => touring ? stopTour() : startTour());
  $("dTourStart")?.addEventListener("click", startTour);
  for (const ev of ["wheel", "touchstart"]) addEventListener(ev, () => stopTour(), { passive: true });
  function tourStep(now) {
    if (!touring) return;
    const u = (now - tourT0) / (TOUR_SECONDS * 1000);
    if (u >= 1) { stopTour(); scrollTo({ top: scrollForS(LEVELS - 1) }); return; }
    const s = reduce.matches ? Math.floor(u * LEVELS) : u * (LEVELS - 1);   // reduced motion: level by level, no gliding
    scrollTo({ top: scrollForS(Math.min(LEVELS - 1, s)) });
  }

  addEventListener("keydown", e => {
    if (home.hidden || e.target.closest?.("input,textarea,select,[contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) { stopTour(); goS(+e.key - 1); }
    else if (e.key === "t" || e.key === "T") touring ? stopTour() : startTour();
    else if (e.key === "m" || e.key === "M") toggleSound();
    else if (e.key === "Escape") stopTour();
    else if (["ArrowDown", "PageDown", "ArrowUp", "PageUp", " "].includes(e.key)) stopTour();
  });

  // tap the water on the garage level
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  addEventListener("pointerdown", e => {
    if (home.hidden || sNow < 2.55 || e.target.closest?.("a,button,label,input,textarea,select,dialog,.lvl-in,#descentChrome,header,nav")) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(water)[0]; if (hit) { ripple(hit.point.x, hit.point.z, 1); drip(); wake(); }
  });

  /* ---------------- sound, made in code, off until asked for ---------------- */
  let ac = null, master = null, lp = null, soundOn = false;
  function buildSound() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 220; lp.Q.value = .7; lp.connect(master);
    for (const [f, g] of [[55, .09], [55.35, .09], [82.4, .035]]) { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
      const gg = ac.createGain(); gg.gain.value = g; o.connect(gg).connect(lp); o.start(); }
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, b = 0; i < len; i++) { b = .985 * b + .015 * (Math.random() * 2 - 1); d[i] = b * 6; }   // soft air in the structure
    const n = ac.createBufferSource(); n.buffer = buf; n.loop = true; const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 500; bp.Q.value = .4;
    const ng = ac.createGain(); ng.gain.value = .05; n.connect(bp).connect(ng).connect(master); n.start();
  }
  function toggleSound() {
    if (!ac) buildSound();
    soundOn = !soundOn; ac.resume();
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(soundOn ? .6 : 0, ac.currentTime, .25);
    soundBtn.textContent = soundOn ? "Sound on" : "Sound off"; soundBtn.setAttribute("aria-pressed", String(soundOn));
  }
  soundBtn.addEventListener("click", toggleSound);
  function tone(f0, f1, dur, vol) {
    if (!soundOn) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
  }
  const chime = i => { tone([440, 392, 330, 294][i] * 2, [440, 392, 330, 294][i], 1.6, .08); };
  const drip = () => tone(1400, 260, .22, .12);

  /* ---------------- sizing, the loop, pausing when away ---------------- */
  function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
    const tall = w / h < .8; camera.fov = tall ? 64 : 50;
    camera.setViewOffset(w, h, tall ? 0 : -w * .17, tall ? h * .2 : 0, w, h); camera.updateProjectionMatrix(); }
  size();

  let raf = 0, clock = 0, last = performance.now(), idleFrames = 0, slow = 0;
  const pointer = new THREE.Vector2();
  addEventListener("pointermove", e => { pointer.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); if (!reduce.matches) wake(); }, { passive: true });
  const look = new THREE.Vector3();
  function frame(now) {
    raf = 0;
    if (home.hidden || document.hidden) return;
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
    tourStep(now);
    const moving = !reduce.matches;
    if (moving) clock += dt;
    // ease the camera toward the scroll position
    const k = reduce.matches ? 1 : 1 - Math.pow(.0009, dt);
    sNow += (sTarget - sNow) * k; if (Math.abs(sTarget - sNow) < 1e-4) sNow = sTarget;
    const { pos, tgt } = shot(sNow);
    if (!phone && moving) { pos.x += pointer.x * .6; pos.y -= pointer.y * .35; }
    camera.position.copy(pos); look.copy(tgt); camera.lookAt(look);
    // the light follows you down the shaft
    rampLight.position.set(pos.x * .5, Math.min(-2, pos.y - 2), pos.z * .5);
    // motion
    if (moving) {
      wheel.rotation.z += dt * .12;
      for (const m of [threadA, threadB]) m.material.uniforms.t.value = clock;
      for (const c of comets) { c.u = (c.u + dt * c.sp) % 1; c.g.position.copy(c.curve.getPointAt(c.u)); }
      parts.children.forEach(g => { g.userData.part.rotation.y += dt * g.userData.part.userData.spin; });
      rings.children.forEach(g => { if (g.userData.spin) g.rotation.y += dt * g.userData.spin; });
      mirror.children.forEach((g, i) => { g.rotation.y = rings.children[i].rotation.y; });
      water.material.uniforms.t.value = clock;
      if (sNow > 2.6 && Math.random() < dt * .25) ripple((Math.random() - .5) * 16, (Math.random() - .5) * 16, .45);   // the odd drip from above
    }
    if (soundOn && lp) lp.frequency.setTargetAtTime(150 + sNow * 70, ac.currentTime, .3);
    renderer.render(scene, camera);
    // hold 60 fps on phones: drop the resolution a little if frames run long
    if (dt > .024) { if (++slow > 40 && dprCap > 1) { dprCap = Math.max(1, dprCap - .25); renderer.setPixelRatio(Math.min(dprCap, devicePixelRatio || 1)); size(); slow = 0; } } else slow = Math.max(0, slow - 1);
    // with reduced motion, draw only while something changes
    const settled = Math.abs(sTarget - sNow) < 1e-4 && !touring;
    idleFrames = settled && !moving ? idleFrames + 1 : 0;
    if (idleFrames < 3) wake();
  }
  function wake() { if (!raf && !home.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  addEventListener("bs:view", e => { if (e.detail === "home") { size(); onScroll(); wake(); } else stopTour(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  reduce.addEventListener?.("change", wake);

  // labels are drawn in Archivo once it has loaded
  document.fonts?.load?.("900 62px Archivo").then(() => labels.forEach(({ s, lines }) => {
    const n = label(lines); s.material.map.dispose(); s.material.map = n.material.map; s.material.needsUpdate = true; labels.pop(); })).catch(() => {});

  onScroll(); sNow = sTarget; wake();
  window.__bsDescent = { shot, keys, setS: s => { sTarget = sNow = s; wake(); }, ripple: (x, z) => ripple(x, z, 1), get clock() { return clock; }, set clock(v) { clock = v; } };
}
