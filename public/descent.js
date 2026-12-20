// Build Spotter home: inside the shop at night. One continuous camera move through a mechanic's workshop:
// the bay door and a wheel on the balancer (scan), the workbench where a part is being scanned (point and shoot),
// the parts wall with every part named in light (results), and the empty lift waiting for your build (plan).
// Scroll or swipe drives the camera; the one-minute tour does it for you. Sound is made in code and starts off.
// Everything is built in code. It only renders while the home view is on screen.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const $ = id => document.getElementById(id);
const home = $("home"), canvas = $("sceneCanvas"), levels = [...document.querySelectorAll("#home .lvl")];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const saveData = !!navigator.connection?.saveData;
const LEVELS = levels.length;                       // 4
const TOUR_SECONDS = 60;

function gl2() { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } }
if (!canvas || !levels.length || !gl2() || saveData) document.body.classList.add("no-gl");
else start();

function start() {
  document.body.classList.add("gl");
  const phone = matchMedia("(max-width: 700px)").matches || matchMedia("(pointer: coarse)").matches;

  /* ---------------- renderer, scene, camera ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, powerPreference: "high-performance" });
  let dprCap = phone ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(dprCap, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0908);
  scene.fog = new THREE.FogExp2(0x0d0b09, 0.03);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environmentIntensity = 0.3;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  const camLight = new THREE.PointLight(0xffe2b0, 10, 9, 1.6); camLight.position.set(0, .4, 0); camera.add(camLight); scene.add(camera);

  const AMBER = new THREE.Color(0xffab1f), WARM = new THREE.Color(0xfff1d2);

  /* ---------------- textures made in code ---------------- */
  const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.repeat.set(rep[0], rep[1]); return t; };
  const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
  function grain(x, w, h, n, a) { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? "0,0,0" : "255,240,220"},${Math.random() * a})`;
    x.fillRect(Math.random() * w, Math.random() * h, Math.random() * 2 + .5, Math.random() * 2 + .5); } }
  // polished concrete floor: soft clouds, saw cuts, the odd stain
  const floorTex = (() => { const S = phone ? 512 : 1024, [c, x] = cv(S, S);
    x.fillStyle = "#4a4743"; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) { const r = S * (.05 + Math.random() * .18), g = x.createRadialGradient(0, 0, 0, 0, 0, r), X = Math.random() * S, Y = Math.random() * S;
      const d = Math.random() < .5; g.addColorStop(0, d ? "rgba(20,18,16,.25)" : "rgba(120,114,106,.18)"); g.addColorStop(1, "rgba(0,0,0,0)");
      x.save(); x.translate(X, Y); x.fillStyle = g; x.fillRect(-r, -r, 2 * r, 2 * r); x.restore(); }
    grain(x, S, S, phone ? 6000 : 20000, .18);
    x.strokeStyle = "rgba(10,9,8,.55)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 1); x.lineTo(S, 1); x.moveTo(1, 0); x.lineTo(1, S); x.stroke();
    return tex(c, [4, 9]); })();
  // painted block wall
  const blockTex = (() => { const [c, x] = cv(512, 512); x.fillStyle = "#3b3936"; x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) { const off = r % 2 ? 64 : 0, X = k * 128 + off, Y = r * 64;
      const l = 54 + Math.random() * 8; x.fillStyle = `rgb(${l + 4},${l + 2},${l})`; x.fillRect(X + 2, Y + 2, 124, 60); if (off && k === 3) x.fillRect(2 - 64 + 0, Y + 2, 60, 60); }
    grain(x, 512, 512, 5000, .2); return tex(c, [10, 2.2]); })();
  // pegboard with tool outlines
  const pegTex = (() => { const [c, x] = cv(1024, 512); x.fillStyle = "#26231f"; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = "#0d0c0b"; for (let y = 12; y < 512; y += 24) for (let X = 12; X < 1024; X += 24) { x.beginPath(); x.arc(X, y, 3.2, 0, 7); x.fill(); }
    x.strokeStyle = "rgba(255,171,31,.55)"; x.lineWidth = 3; x.lineCap = "round";
    const wrench = (X, Y, L, a) => { x.save(); x.translate(X, Y); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, L); x.stroke();
      x.beginPath(); x.arc(0, -10, 11, .6, Math.PI * 2 - .6 + Math.PI); x.stroke(); x.beginPath(); x.arc(0, L + 9, 9, 0, 7); x.stroke(); x.restore(); };
    for (let i = 0; i < 7; i++) wrench(80 + i * 46, 110, 120 + i * 14, 0);
    for (let i = 0; i < 6; i++) { const X = 470 + i * 42; x.strokeRect(X - 8, 90, 16, 60); x.beginPath(); x.moveTo(X, 150); x.lineTo(X, 260 - i * 6); x.stroke(); }
    x.beginPath(); x.moveTo(760, 100); x.lineTo(760, 300); x.stroke(); x.strokeRect(728, 80, 64, 34);       // hammer
    for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(860 + (i % 2) * 70, 130 + Math.floor(i / 2) * 110, 26, 0, 7); x.stroke(); }
    for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(90 + i * 40, 380, 8 + i * 1.4, 0, 7); x.stroke(); }   // sockets
    x.strokeRect(520, 330, 300, 120); x.strokeRect(540, 350, 120, 80);
    grain(x, 1024, 512, 3000, .15); return tex(c); })();
  // drawer fronts for the tool chest
  const drawerTex = (() => { const [c, x] = cv(256, 512); x.fillStyle = "#1c1a18"; x.fillRect(0, 0, 256, 512);
    let y = 6; for (const h of [40, 40, 52, 52, 66, 80, 100, 120]) { x.fillStyle = "#24211e"; x.fillRect(6, y, 244, h - 6);
      x.fillStyle = "#8d9196"; x.fillRect(40, y + 8, 176, 5); y += h; } return tex(c); })();
  const glowTex = (() => { const [c, x] = cv(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.3, "rgba(255,255,255,.3)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glow = (color, size, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; };
  const pool = (color, w, d, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(color).multiplyScalar(op), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; return m; };
  const lit = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, color: 0x9a948c, roughness: .42, metalness: 0, envMapIntensity: .7 });
  const wallMat = new THREE.MeshStandardMaterial({ map: blockTex, color: 0x8a857e, roughness: .95 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: .9, roughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1816, metalness: .3, roughness: .7 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0e0e0e, roughness: .92 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xffab1f, metalness: .25, roughness: .45, emissive: 0x2a1800 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x7a5a32, metalness: .85, roughness: .38 });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

  /* ---------------- the room: 18 m wide, 44 m deep, 6 m high ---------------- */
  const W = 9, Z0 = 12, Z1 = -30, H = 6;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, Z0 - Z1), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.z = (Z0 + Z1) / 2; scene.add(floor);
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(Z0 - Z1, H), wallMat); w.rotation.y = -sx * Math.PI / 2; w.position.set(sx * W, H / 2, (Z0 + Z1) / 2); scene.add(w); }
  { const back = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, H), wallMat); back.position.set(0, H / 2, Z1); scene.add(back); }
  { const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, Z0 - Z1), new THREE.MeshStandardMaterial({ color: 0x0f0e0d, roughness: 1 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, (Z0 + Z1) / 2); scene.add(ceil);
    for (let z = Z0 - 2; z > Z1; z -= 4) { const t = box(2 * W, .35, .18, dark); t.position.set(0, H - .2, z); scene.add(t); } }      // roof trusses
  // the front: a roller door, half up, the night outside
  { const front = new THREE.Group(), slat = new THREE.MeshStandardMaterial({ color: 0x2a2825, metalness: .5, roughness: .6 });
    for (const sx of [-1, 1]) { const p = box(W - 3.2, H, .3, wallMat); p.position.set(sx * (3.2 + (W - 3.2) / 2), H / 2, Z0); front.add(p); }
    const lintel = box(6.4, 1.2, .3, wallMat); lintel.position.set(0, H - .6, Z0); front.add(lintel);
    for (let i = 0; i < 6; i++) { const s = box(6.4, .3, .08, slat); s.position.set(0, 3.1 + i * .3, Z0 - .2); front.add(s); }
    const night = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ color: 0x0b1020, fog: false })); night.position.set(0, 4, Z0 + 14); front.add(night);
    const street = glow(new THREE.Color(0xffb35a), 6, .5); street.position.set(-5, 3.5, Z0 + 12); front.add(street);
    const apron = pool(0xffb35a, 8, 6, .18); apron.position.set(-2, .015, Z0 + 2); front.add(apron);
    scene.add(front); }
  // amber safety lines on the floor: the walkway, and the lift bay
  { const lm = lit(0xffab1f, .55), line = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lm); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); scene.add(m); };
    line(.1, 30, -2.6, -2); line(.1, 30, 2.6, -2);
    line(7, .1, 0, -20); line(7, .1, 0, -28); line(.1, 8, -3.5, -24); line(.1, 8, 3.5, -24); }

  // shop lights: rows of hanging tubes, each with a pool of light beneath
  const tubeMat = lit(0xfff1d2, 1.6);
  for (let z = 8; z > Z1 + 2; z -= 6) for (const x of [-4.5, 4.5]) {
    const f = new THREE.Group();
    const hood = box(.36, .08, 2.6, dark); f.add(hood);
    for (const dx of [-.08, .08]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4, 6), tubeMat); t.rotation.x = Math.PI / 2; t.position.set(dx, -.07, 0); f.add(t); }
    for (const dz of [-1, 1]) { const ch = box(.01, 1.1, .01, dark); ch.position.set(0, .58, dz); f.add(ch); }
    const g = glow(WARM, 2.4, .25); g.position.y = -.1; f.add(g);
    f.position.set(x, H - 1.2, z); scene.add(f);
    const p = pool(0xffe2b0, 5, 6.5, .13); p.position.set(x, .014, z); scene.add(p);
  }
  scene.add(new THREE.HemisphereLight(0x3a3530, 0x120e0a, .45));
  const sky = new THREE.DirectionalLight(0xfff1d2, .5); sky.position.set(2, 10, 4); scene.add(sky);

  /* ---------------- parts and their lit names ---------------- */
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

  /* ---------------- 1. the bay: a wheel spinning on the balancer ---------------- */
  const HERO = new THREE.Vector3(0, 1.32, 1.5);
  const balancer = new THREE.Group();
  { const base = box(1.1, .9, .8, dark); base.position.y = .45; balancer.add(base);
    const top = box(1.12, .06, .82, paint); top.position.y = .92; balancer.add(top);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .9, 12), steel); shaft.rotation.x = Math.PI / 2; shaft.position.set(0, HERO.y, .1); balancer.add(shaft);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, .5, 32, 1, true, Math.PI * .1, Math.PI * .8), dark); hood.material = dark;
    hood.rotation.x = Math.PI / 2; hood.rotation.z = Math.PI; hood.position.set(0, HERO.y, -.2); hood.scale.set(1, 1, 1); balancer.add(hood); }
  const heroWheel = make.wheel(); heroWheel.position.set(0, HERO.y, .45); balancer.add(heroWheel);
  balancer.position.set(HERO.x, 0, HERO.z - .45); scene.add(balancer);
  const heroLamp = new THREE.Group();
  { const shade = new THREE.Mesh(new THREE.ConeGeometry(.45, .35, 24, 1, true), dark); shade.material = new THREE.MeshStandardMaterial({ color: 0x1a1816, side: THREE.DoubleSide }); heroLamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), lit(0xffd08a, 2.4)); bulb.position.y = -.12; heroLamp.add(bulb);
    const cord = box(.01, 2.2, .01, dark); cord.position.y = 1.2; heroLamp.add(cord);
    const g = glow(AMBER, 3, .5); g.position.y = -.15; heroLamp.add(g); }
  heroLamp.position.set(0, 3.9, HERO.z); scene.add(heroLamp);
  const heroPool = pool(0xffab1f, 4.5, 4.5, .45); heroPool.position.set(0, .016, HERO.z); scene.add(heroPool);
  const heroLight = new THREE.PointLight(0xffb347, 22, 9, 1.4); heroLight.position.set(0, 3.5, HERO.z + .3); scene.add(heroLight);
  // a tyre rack by the door
  { const rack = new THREE.Group(), tg = new THREE.TorusGeometry(.36, .14, 10, 24);
    for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(tg, rubber); t.position.set((i % 4) * .58, i < 4 ? .9 : 2.0, 0); rack.add(t); }
    for (const y of [.5, 1.6]) { const b = box(2.5, .05, .6, steel); b.position.set(.87, y, 0); rack.add(b); }
    rack.rotation.y = Math.PI / 2; rack.position.set(-8.4, 0, 8.5); scene.add(rack); }

  /* ---------------- 2. the bench: a brake being scanned ---------------- */
  const BENCH = new THREE.Vector3(-7.4, 0, -6);
  { const g = new THREE.Group();
    const top = box(1.1, .08, 4, new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: .7 })); top.position.y = 1; g.add(top);
    for (const z of [-1.9, 1.9]) for (const x of [-.45, .45]) { const l = box(.06, 1, .06, dark); l.position.set(x, .5, z); g.add(l); }
    const shelf = box(1, .04, 3.9, dark); shelf.position.y = .25; g.add(shelf);
    const peg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshStandardMaterial({ map: pegTex, roughness: .9 })); peg.rotation.y = Math.PI / 2; peg.position.set(-.55, 2.3, 0); g.add(peg);
    const strip = box(.04, .03, 4, lit(0xffab1f, 1.3)); strip.position.set(-.45, 3.42, 0); g.add(strip);       // light under the shelf
    const vise = box(.3, .22, .4, dark); vise.position.set(.2, 1.15, 1.6); g.add(vise);
    g.position.copy(BENCH); scene.add(g); }
  const benchPart = make.brake(); benchPart.rotation.set(-Math.PI / 2.4, 0, 0); benchPart.scale.setScalar(.6); benchPart.position.set(BENCH.x + .1, 1.2, BENCH.z - .3); scene.add(benchPart);
  // the scan: a sheet of amber light sweeping across the part
  const scanMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { c: { value: AMBER.clone() } },
    vertexShader: `varying vec2 vu; void main(){ vu = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 c; varying vec2 vu; void main(){ float e = smoothstep(.0,.15,vu.x)*smoothstep(1.,.85,vu.x);
      float line = exp(-pow((vu.y-.98)*40.,2.)); float sheet = pow(vu.y,4.)*.25; gl_FragColor = vec4(c*(line*1.6+sheet)*e, 1.); }` });
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .9), scanMat); scan.position.set(BENCH.x + .1, 1.2, BENCH.z - .3); scene.add(scan);
  const benchLight = new THREE.PointLight(0xffd08a, 9, 6, 1.5); benchLight.position.set(BENCH.x + 1.2, 2.6, BENCH.z); scene.add(benchLight);
  const benchPool = pool(0xffab1f, 3, 5, .3); benchPool.position.set(BENCH.x + .6, .016, BENCH.z); scene.add(benchPool);

  /* ---------------- 3. the parts wall: six parts on a lit counter, each named ---------------- */
  const RACK_X = 7.4, RACK_Z = [-6.5, -9, -11.5, -14, -16.5, -19];
  { const counter = box(1.2, 1, 14.5, dark); counter.position.set(RACK_X + .1, .5, -12.75); scene.add(counter);
    const edge = box(.03, .03, 14.5, lit(0xffab1f, 1.4)); edge.position.set(RACK_X - .5, 1.0, -12.75); scene.add(edge);
    const kick = box(.02, .04, 14.5, lit(0xffab1f, .5)); kick.position.set(RACK_X - .48, .06, -12.75); scene.add(kick);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.2), new THREE.MeshStandardMaterial({ color: 0x1b1916, roughness: .9 })); board.rotation.y = -Math.PI / 2; board.position.set(W - .02, 2.6, -12.75); scene.add(board);
    const rackPool = pool(0xffe2b0, 4, 15, .12); rackPool.position.set(RACK_X - 1.6, .015, -12.75); scene.add(rackPool); }
  const parts = [];
  PARTS.forEach(([k, lines], i) => {
    const g = new THREE.Group(), p = make[k](); p.scale.setScalar(.62); p.position.y = .85; g.add(p);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.55, .6, .14, 32), bronze); plinth.position.y = .07; g.add(plinth);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.57, .015, 6, 48), lit(0xffab1f, 1.4)); ring.rotation.x = Math.PI / 2; ring.position.y = .145; g.add(ring);
    const l = label(lines); l.scale.multiplyScalar(.62); l.position.y = 1.95; g.add(l);
    const spot = glow(WARM, 1.6, .18); spot.position.y = 2.6; g.add(spot);
    g.position.set(RACK_X, 1.0, RACK_Z[i]); g.rotation.y = -Math.PI / 2; scene.add(g); parts.push({ g, p, spin: .22 + i * .02 });
  });
  const rackLight = new THREE.PointLight(0xffd08a, 16, 12, 1.4); rackLight.position.set(RACK_X - 2.2, 3.2, -11); scene.add(rackLight);
  const rackLight2 = new THREE.PointLight(0xffd08a, 12, 10, 1.4); rackLight2.position.set(RACK_X - 2.2, 3.2, -17); scene.add(rackLight2);

  /* ---------------- 4. the lift bay, empty, waiting for your build ---------------- */
  const LIFT_Z = -24;
  { const g = new THREE.Group();
    for (const sx of [-1, 1]) {
      const post = box(.42, 3.9, .42, paint); post.position.set(sx * 2.9, 1.95, 0); g.add(post);
      const plate = box(.9, .06, .9, dark); plate.position.set(sx * 2.9, .03, 0); g.add(plate);
      for (const dz of [-1, 1]) { const arm = box(1.9, .1, .16, dark); arm.position.set(sx * 1.95, .55, dz * .7); arm.rotation.y = -sx * dz * .45; g.add(arm);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .08, 16), rubber); pad.position.set(sx * 1.1, .63, dz * 1.05); g.add(pad); }
    }
    const cross = box(6.2, .3, .3, paint); cross.position.y = 4.0; g.add(cross);
    g.position.set(0, 0, LIFT_Z); scene.add(g);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, .7), [dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map: drawerTex, roughness: .6, metalness: .3 }), dark]);
    chest.position.set(-6.6, .55, -22); chest.rotation.y = .35; scene.add(chest);
    const chestTop = box(1.64, .05, .74, paint); chestTop.position.set(-6.6, 1.13, -22); chestTop.rotation.y = .35; scene.add(chestTop); }
  const liftPool = pool(0xffab1f, 8, 9, .4); liftPool.position.set(0, .016, LIFT_Z); scene.add(liftPool);
  const liftLight = new THREE.PointLight(0xffb347, 26, 14, 1.4); liftLight.position.set(0, 4.6, LIFT_Z + 1); scene.add(liftLight);
  const liftLamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, .06, .5), lit(0xffd08a, 1.8)); liftLamp.position.set(0, H - .9, LIFT_Z); scene.add(liftLamp);
  const liftGlow = glow(AMBER, 6, .3); liftGlow.position.set(0, H - 1, LIFT_Z); scene.add(liftGlow);

  /* ---------------- the camera: one smooth move, resting at each station ---------------- */
  // Two curves through matching points (where the camera is, and what it looks at). Stations sit on points 0, 2, 4, 7.
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const camPts = [P(.5, 2.35, 11.3), P(-.4, 2.0, 5.2), P(-3.3, 1.95, -2.4), P(-.6, 2.05, -2.8), P(1.2, 2.1, -3.2), P(2.4, 2.2, -8.5), P(1.4, 2.6, -10.2), P(.3, 3.0, -11.2)];
  const aimPts = [P(0, 1.65, 1.5), P(-3.6, 1.4, -2.6), P(-7.2, 1.2, -6.2), P(2.4, 1.6, -7.6), P(7.0, 1.7, -10.5), P(7.0, 1.75, -15.5), P(3, 1.6, -21), P(0, 1.7, LIFT_Z)];
  const camCurve = new THREE.CatmullRomCurve3(camPts, false, "centripetal"), aimCurve = new THREE.CatmullRomCurve3(aimPts, false, "centripetal");
  const STATION_T = [0, 2, 4, 7].map(k => k / (camPts.length - 1));
  const smoother = f => f * f * f * (f * (f * 6 - 15) + 10);          // eases in and out with no jolt
  const tAt = s => { s = Math.max(0, Math.min(LEVELS - 1, s)); const i = Math.min(LEVELS - 2, Math.floor(s)), f = s - i;
    return STATION_T[i] + (STATION_T[i + 1] - STATION_T[i]) * f; };
  const pos = new THREE.Vector3(), aim = new THREE.Vector3();

  /* ---------------- scroll, tour, timeline, levels index, keys ---------------- */
  const chrome = $("descentChrome"), bar = $("dTrack"), fill = $("dFill"), tourBtn = $("dTour"), soundBtn = $("dSound");
  const idxBtns = [...document.querySelectorAll("#dIndex button")];
  let tops = [], sTarget = 0, sNow = 0;
  const measure = () => { if (home.hidden) return; tops = levels.map(l => l.getBoundingClientRect().top + scrollY);   // only on resize, not every scroll
    document.documentElement.style.setProperty("--hdr", Math.round(tops[0] - (parseFloat(getComputedStyle(levels[0]).scrollMarginTop) ? 0 : 0)) + "px"); };
  const sFromScroll = () => { const y = scrollY, t = tops; if (!t.length || y <= t[0]) return 0;
    for (let i = 0; i < t.length - 1; i++) if (y < t[i + 1]) return i + (y - t[i]) / (t[i + 1] - t[i]); return LEVELS - 1; };
  const scrollForS = s => { const i = Math.max(0, Math.min(LEVELS - 1, Math.round(s))); return i === 0 ? 0 : tops[i]; };   // each station's snap point
  const GLIDE = 1.5;                                                   // seconds for one station to the next
  let glideFrom = 0, glideT = 1, glideStart = 0, station = 0, scrollGoal = null, goalTimer = 0;
  function aimAt(i) { i = Math.max(0, Math.min(LEVELS - 1, i)); if (i === station) return;
    glideFrom = sNow; station = i; sTarget = i; glideStart = performance.now(); glideT = reduce.matches ? 1 : 0; wake(); }
  function onScroll() {
    if (home.hidden) return;
    if (scrollGoal != null) { if (Math.abs(scrollY - scrollGoal) < 3) scrollGoal = null; return; }   // our own glide: don't re-aim on the way
    aimAt(Math.round(sFromScroll()));
  }
  addEventListener("scroll", onScroll, { passive: true });
  let rz = 0; addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { size(); measure(); onScroll(); }); });
  new ResizeObserver(() => { measure(); }).observe(home);
  const goS = (s, smooth = true) => { measure(); const i = Math.max(0, Math.min(LEVELS - 1, Math.round(s))); aimAt(i);
    scrollGoal = scrollForS(i); clearTimeout(goalTimer); goalTimer = setTimeout(() => { scrollGoal = null; }, 1600);
    scrollTo({ top: scrollGoal, behavior: smooth && !reduce.matches ? "smooth" : "auto" }); };

  /* one gesture, one station: a swipe, a wheel flick or a key moves exactly one section, then waits for the move to finish */
  let lockUntil = 0, lastWheel = 0, wheelAcc = 0;
  const STEP_LOCK = 1100;
  const inShop = () => !home.hidden && tops.length && scrollY <= tops[LEVELS - 1] + 4;
  const freeTarget = t => t?.closest?.("dialog,input,textarea,select,.recent,#descentChrome");
  function step(dir) {                                        // false = let the page scroll normally (past the last station)
    const next = station + dir;
    if (next > LEVELS - 1 || next < 0) return next < 0;
    stopTour(); goS(next); lockUntil = performance.now() + STEP_LOCK; return true;
  }
  addEventListener("wheel", e => {
    if (home.hidden || e.ctrlKey || freeTarget(e.target)) return;
    const dir = Math.sign(e.deltaY); if (!dir) return;
    const now = performance.now();
    if (inShop() && now < lockUntil) { e.preventDefault(); lockUntil = Math.max(lockUntil, now + 450); lastWheel = now; return; }   // the rest of the same flick (trackpad momentum): ignore it
    if (!inShop() || (station === LEVELS - 1 && dir > 0)) return;   // on to the footer, or back from it
    e.preventDefault();
    if (now - lastWheel > 250) wheelAcc = 0;                  // a new gesture
    lastWheel = now;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) >= 24) { wheelAcc = 0; step(dir); }
  }, { passive: false });
  let ty = null, tx = 0, tNative = false;
  addEventListener("touchstart", e => { if (home.hidden || freeTarget(e.target) || e.touches.length > 1) { ty = null; return; }
    ty = e.touches[0].clientY; tx = e.touches[0].clientX; tNative = !inShop(); }, { passive: true });
  addEventListener("touchmove", e => {
    if (ty == null || tNative) return;
    const dy = ty - e.touches[0].clientY, dx = tx - e.touches[0].clientX;
    if (Math.abs(dy) < Math.abs(dx)) return;
    if (station === LEVELS - 1 && dy > 0) { tNative = true; return; }        // past the lift: scroll on to the footer
    e.preventDefault();
  }, { passive: false });
  addEventListener("touchend", e => {
    if (ty == null) return; const dy = ty - e.changedTouches[0].clientY, native = tNative; ty = null;
    if (native || Math.abs(dy) < 28 || performance.now() < lockUntil - 500) return;
    step(Math.sign(dy));
  }, { passive: true });
  addEventListener("keydown", e => {
    if (home.hidden || !inShop() || e.target.closest?.("input,textarea,select,button,[contenteditable],[role=slider]") || e.metaKey || e.ctrlKey || e.altKey) return;
    const dir = { ArrowDown: 1, PageDown: 1, " ": e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!dir) return;
    if (station === LEVELS - 1 && dir > 0) return;
    e.preventDefault(); if (performance.now() >= lockUntil - 400) step(dir);
  });
  idxBtns.forEach((b, i) => b.addEventListener("click", () => { stopTour(); goS(i); }));
  let dragging = false;
  const seek = e => { const r = bar.getBoundingClientRect(); goS(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (LEVELS - 1)); };
  bar.addEventListener("pointerdown", e => { stopTour(); dragging = true; bar.setPointerCapture(e.pointerId); seek(e); });
  bar.addEventListener("pointermove", e => { if (dragging) seek(e); });
  bar.addEventListener("pointerup", () => { dragging = false; });
  bar.addEventListener("keydown", e => { const k = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25, Home: -9, End: 9 }[e.key];
    if (k == null) return; e.preventDefault(); stopTour(); goS(Math.max(0, Math.min(LEVELS - 1, station + Math.sign(k) * (Math.abs(k) > 1 ? 9 : 1)))); });

  // the tour: the camera is flown by the clock and the page follows it, so nothing fights
  let touring = false, tourTimer = 0;
  const DWELL = TOUR_SECONDS / LEVELS * 1000;
  function tourNext() { if (!touring) return; if (station >= LEVELS - 1) { stopTour(); return; } goS(station + 1); tourTimer = setTimeout(tourNext, DWELL); }
  function startTour() { measure(); touring = true; tourBtn.textContent = "Pause"; tourBtn.setAttribute("aria-pressed", "true"); chrome.classList.add("touring");
    if (station >= LEVELS - 1) goS(0); tourTimer = setTimeout(tourNext, station >= LEVELS - 1 ? DWELL : 2500); }
  function stopTour() { if (!touring) return; touring = false; clearTimeout(tourTimer);
    tourBtn.textContent = "Take the tour"; tourBtn.setAttribute("aria-pressed", "false"); chrome.classList.remove("touring"); }
  tourBtn.addEventListener("click", () => touring ? stopTour() : startTour());
  $("dTourStart")?.addEventListener("click", startTour);
  for (const ev of ["wheel", "touchstart"]) addEventListener(ev, e => { if (!e.target.closest?.("#descentChrome")) stopTour(); }, { passive: true });
  addEventListener("keydown", e => {
    if (home.hidden || e.target.closest?.("input,textarea,select,[contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) { stopTour(); goS(+e.key - 1); }
    else if (e.key === "t" || e.key === "T") touring ? stopTour() : startTour();
    else if (e.key === "m" || e.key === "M") toggleSound();
    else if (e.key === "Escape") stopTour();
  });

  /* ---------------- sound: a shop at night (light hum, air), off until asked for ---------------- */
  let ac = null, master = null, soundOn = false;
  function buildSound() {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    for (const [f, g] of [[60, .05], [120, .03], [180, .012]]) { const o = ac.createOscillator(); o.frequency.value = f; const gg = ac.createGain(); gg.gain.value = g; o.connect(gg).connect(master); o.start(); }
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, b = 0; i < len; i++) { b = .98 * b + .02 * (Math.random() * 2 - 1); d[i] = b * 5; }
    const n = ac.createBufferSource(); n.buffer = buf; n.loop = true; const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700;
    const ng = ac.createGain(); ng.gain.value = .05; n.connect(lp).connect(ng).connect(master); n.start(); }
  function toggleSound() { if (!ac) buildSound(); soundOn = !soundOn; ac.resume();
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(soundOn ? .55 : 0, ac.currentTime, .25);
    soundBtn.textContent = soundOn ? "Sound on" : "Sound off"; soundBtn.setAttribute("aria-pressed", String(soundOn)); }
  soundBtn.addEventListener("click", toggleSound);
  function chime(i) { if (!soundOn) return; const t = ac.currentTime, f = [523, 466, 392, 349][i];
    for (const [m, v] of [[1, .07], [2.01, .02]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4); o.connect(g).connect(master); o.start(t); o.stop(t + 1.5); } }

  /* ---------------- sizing and the frame loop ---------------- */
  function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
    const tall = w / h < .8; camera.fov = tall ? 62 : 46;
    camera.setViewOffset(w, h, tall ? 0 : -w * .17, tall ? h * .2 : 0, w, h); camera.updateProjectionMatrix(); }
  size(); measure();

  let raf = 0, clock = 0, last = 0, slow = 0, lastLvl = -1, lastFill = -1;
  const pointer = new THREE.Vector2(), pointerNow = new THREE.Vector2();
  if (!phone) addEventListener("pointermove", e => { pointer.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); wake(); }, { passive: true });
  const onVals = levels.map(() => -1);
  function frame(now) {
    raf = 0; if (home.hidden || document.hidden) return;
    const dt = last ? Math.max(0, Math.min(.05, (now - last) / 1000)) : 1 / 60; last = now;
    const moving = !reduce.matches;
    if (moving) clock += dt;
    if (glideT < 1) { glideT = Math.min(1, (performance.now() - glideStart) / (GLIDE * 1000)); sNow = glideFrom + (sTarget - glideFrom) * smoother(glideT); }
    else sNow = sTarget;
    const t = tAt(sNow);
    camCurve.getPoint(t, pos); aimCurve.getPoint(t, aim);
    if (moving && !phone) { pointerNow.lerp(pointer, 1 - Math.exp(-dt * 3)); pos.x += pointerNow.x * .25; pos.y -= pointerNow.y * .15; }
    if (moving) pos.y += Math.sin(clock * .6) * .015;                       // the faintest handheld breath
    camera.position.copy(pos); camera.lookAt(aim);
    if (moving) {
      heroWheel.rotation.z -= dt * 1.4;
      scan.position.x = BENCH.x + .1 + Math.sin(clock * 1.1) * .55; scan.rotation.y = Math.PI / 2;
      for (const p of parts) p.p.rotation.y += dt * p.spin;
    }
    // the interface: text fades by distance from its station; index and timeline track the camera
    levels.forEach((l, i) => { const v = Math.round(Math.max(0, 1 - Math.max(0, Math.abs(sNow - i) - .12) * 4) * 100) / 100;
      if (v !== onVals[i]) { onVals[i] = v; l.style.setProperty("--on", String(v)); } });
    const li = Math.min(LEVELS - 1, Math.round(sNow));
    if (li !== lastLvl) { if (lastLvl >= 0) chime(li); lastLvl = li; idxBtns.forEach((b, i) => b.setAttribute("aria-current", i === li ? "step" : "false")); }
    const fv = Math.round(sNow / (LEVELS - 1) * 1000) / 1000;
    if (fv !== lastFill) { lastFill = fv; fill.style.transform = `scaleX(${fv})`; bar.setAttribute("aria-valuenow", Math.round(fv * 100)); }
    chrome.classList.toggle("away", tops.length && scrollY > tops[LEVELS - 1] + innerHeight * .45);
    if (!window.__bsNoRender) renderer.render(scene, camera);          // __bsNoRender: test hook only
    if (dt > .024) { if (++slow > 45 && dprCap > 1) { dprCap = Math.max(1, dprCap - .25); renderer.setPixelRatio(Math.min(dprCap, devicePixelRatio || 1)); size(); slow = 0; } } else slow = Math.max(0, slow - 1);
    if (moving || glideT < 1) wake();                                     // with reduced motion, draw only when something changes
  }
  function wake() { if (!raf && !home.hidden) raf = requestAnimationFrame(frame); }
  const snap = on => document.documentElement.classList.toggle("snap", on);
  addEventListener("bs:view", e => { if (e.detail === "home") { snap(true); size(); measure(); station = Math.round(sFromScroll()); sTarget = sNow = station; glideT = 1; last = 0; wake(); }
    else { stopTour(); snap(false); } });
  if (!home.hidden) snap(true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = 0; wake(); } });
  reduce.addEventListener?.("change", wake);
  document.fonts?.ready?.then(() => { measure();
    labels.forEach(o => { const n = label(o.lines); o.s.material.map.dispose(); o.s.material.map = n.material.map; o.s.material.needsUpdate = true; }); labels.length = PARTS.length; });

  station = Math.round(sFromScroll()); sTarget = sNow = station; wake();
  window.__bsDescent = { setS: s => { glideT = 1; sTarget = sNow = s; station = Math.round(s); wake(); }, get state() { return { station, sNow, glideT }; } };
}
