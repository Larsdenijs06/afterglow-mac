/* Mijn kast in 3D: jouw muur, jouw blad, de draaitafel, de hoes op een standaard, de lamp en de stapel met de laatste platen.
   Alles is los te verplaatsen en te veranderen. Bouwt verder op kamer.js. */
import * as G from './lib/three.js';
import { Kamer, doek, toeval, houtnerf, richting, stippen, groeven, pleister, leegHoes, linnen, kapLicht, kleurVan } from './kamer.js';
import { SOORT, PATROON, maakSpul, ruimOp } from './kastspul.js';
import { LAMPEN, APPARAAT, lampStof, lampKleur } from './kastapparaat.js';

export const STD = {
  muur: '#c8a88c', hout: '#6a2c17', glad: false, tafelhout: '#8f4b2e', speler: 'riem', kap: 'open',
  lamp: 'donut', lampkleur: '#ff6a1c', lampsterk: 1, lampaan: true, licht: 0.14,
  hoes: true, stapel: true, plant: false, weetjes: true, titel: true, beeld: 'dicht', vak: 'vakken', maat: 1, los: false, muurstijl: 'glad', plaatkleur: '#050505', schaal: {}, spullen: [],
  plek: { speler: [0, 0.12], hoes: [-2.75, -0.62], lamp: [2.95, -0.72], stapel: [2.45, 1.0], plant: [-4.1, -0.9] },
  plekS: { speler: [0, 0.55], hoes: [-1.05, -0.95], lamp: [1.3, -0.85], stapel: [0.1, 2.6], plant: [-2.1, -0.9] },
};
const heelB = (k) => k.beeld === 'heel' && !k.los;
const V2 = (l) => l.map(([x, y]) => new G.Vector2(x, y)), KAPOPEN = -1.5;
const straal = () => doek(512, 512, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.18, 'rgba(255,255,255,.5)'); g.addColorStop(0.45, 'rgba(255,255,255,.17)'); g.addColorStop(0.75, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
/* een hoes die al vaak uit de kast is geweest: de ring van de plaat en lichte randen */
function gedragen(im) {
  return doek(768, 768, (c, w) => {
    c.imageSmoothingQuality = 'high'; const s = Math.min(im.width, im.height); c.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, w, w); const r = toeval(im.width + 21);
    c.globalCompositeOperation = 'soft-light'; for (let i = 0; i < 260; i++) { const a = r() * 6.283, l = 0.05 + r() * 0.22, d = w * (0.425 + (r() - 0.5) * 0.02); c.strokeStyle = `rgba(255,250,240,${0.1 + r() * 0.35})`; c.lineWidth = 1 + r() * 3; c.beginPath(); c.arc(w / 2, w / 2, d, a, a + l); c.stroke(); }
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(240,228,210,.2)'; c.lineWidth = 5; c.strokeRect(1, 1, w - 2, w - 2); for (let i = 0; i < 90; i++) { const k = r() * 4 | 0, p = r() * w, d = r() * 7; c.fillStyle = `rgba(240,230,214,${r() * 0.4})`; c.fillRect(k < 2 ? p : k === 2 ? d : w - d, k > 1 ? p : k ? d : w - d, 1 + r() * 5, 1 + r() * 4); }
  });
}

export class Kast3d extends Kamer {
  constructor(canvas, opt = {}) { super(canvas, { zuinig: opt.zuinig, alpha: true }); this.r.setClearColor(0, 0); this.zet(opt.keus || {}); this.kap = this.kapDoel(); this.sterk = this.k.lampaan ? 1 : 0; }

  /* ---------- bouwen ---------- */
  hv(b, h) { const m = super.hv(b, h); m.userData.groep = this.groep; return m; }
  bouw() {
    this.k = structuredClone(STD); this.houtMs = []; this.groep = 'hout'; this.schijf = {}; this.armen = {}; this.stapelUrls = []; this.tex = new Map(); this.tDoel = 0; this.tNu = 0; this.leeg = leegHoes(); this.leeg.userData.deel = true; this.kleuren = [];
    const s = this.s, rol = (a, b, h, n = 64) => new G.CylinderGeometry(a, b, h, n), blok = (w, h, d, r = 0.02) => new G.RoundedBoxGeometry(w, h, d, 4, r); this.rol = rol; this.blok = blok;
    const pl = pleister(); pl.colorSpace = G.NoColorSpace; pl.wrapS = pl.wrapT = G.RepeatWrapping; pl.repeat.set(8, 5); this.muurM = this.mat('#c8a88c', 0.95, 0, { bumpMap: pl, bumpScale: 0.5 }); this.muurV = this.vorm(new G.PlaneGeometry(44, 26), this.muurM, 0, 5, -1.55); this.muurV.castShadow = false;
    /* van dichtbij: alleen het blad */
    const d = this.dichtG = new G.Group(); s.add(d); this.vorm(...this.houtBlok(30, 0.13, 9, 0.02), 0, -0.065, 2.95, d);
    this.maakMeubel(); this.dingen = {}; const ding = (n) => { const g = new G.Group(); g.userData.ding = n; s.add(g); this.dingen[n] = g; return g; };
    /* draaitafels: riem (hout, rechte arm) en direct (zwart, S-arm, stippen en een rood lampje) */
    const sp = ding('speler'); this.apps = {}; this.los = new Map(); this.maakKap(sp);
    this.groep = 'hout'; const h = ding('hoes'); this.hoesM = this.mat('#ffffff', 0.55, 0, { map: this.leeg }); const rand = this.mat('#b9aa96', 0.9), hg = new G.Group(); hg.position.set(0, 0.075, 0); hg.rotation.set(-0.14, 0.13, 0); h.add(hg); this.vorm(new G.BoxGeometry(1.62, 1.62, 0.03), [rand, rand, rand, rand, this.hoesM, rand], 0, 0.83, 0, hg); this.groep = 'steun'; const st = this.vorm(...this.houtBlok(1.95, 0.1, 0.36, 0.016), 0, 0.05, 0.05, h); st.rotation.y = 0.13; this.voet(2.5, 0.75, 0, 0.06, false, 0.75, h).rotation.z = 0.13;
    this.maakLampen(ding('lamp'));
    const sg = ding('stapel'); this.stapelM = []; [[0.1, -0.06, 0.42], [-0.12, 0.04, 0.2], [0.05, -0.1, -0.1], [0, 0, 0.16]].forEach(([x, z, r], i) => { const m = this.mat('#ffffff', 0.5, 0, { map: this.leeg }); this.stapelM.unshift(m); const b = this.vorm(new G.BoxGeometry(1.62, 0.02, 1.62), [rand, rand, m, rand, rand, rand], x, 0.012 + i * 0.022, z, sg); b.rotation.y = -r; }); this.voet(2.35, 2.35, 0, 0, false, 0.7, sg).rotation.z = -0.15;
    this.maakPlant(ding('plant'));
    this.ring = this.vorm(new G.RingGeometry(0.97, 1, 96), new G.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthTest: false }), 0, 0.02, 0); this.ring.rotation.x = -Math.PI / 2; this.ring.castShadow = this.ring.receiveShadow = false; this.ring.visible = false; this.ring.renderOrder = 9;
    this.vul = new G.HemisphereLight('#ffe9d2', '#3a2417', 0.3); this.zon = new G.DirectionalLight('#fff3e2', 0); this.zon.position.set(-4, 7, 6); s.add(this.vul, this.zon);
    this.tekstC = document.createElement('canvas'); this.tekstC.width = 2048; this.tekstC.height = 760; this.tekstT = new G.CanvasTexture(this.tekstC); this.tekstT.colorSpace = G.SRGBColorSpace; this.tekstT.anisotropy = 8; this.tekstM = new G.MeshBasicMaterial({ map: this.tekstT, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); this.tekstV = this.vorm(new G.PlaneGeometry(5.4, 5.4 * 760 / 2048), this.tekstM, 0, 1.95, -1.535); this.tekstV.castShadow = this.tekstV.receiveShadow = false;
  }
  maakMeubel() { // de hele kast: vakken met platen, lades of deuren, op een vloer
    const g = this.kastG = new G.Group(), B = 8.4, H = 1.86, D = 2.95, z = -0.07, dik = 0.12; this.s.add(g); this.vakken = {}; this.vloerY = -(H * 2 + dik * 3) - 0.16; this.vorm(...this.houtBlok(B + 0.1, 0.13, D + 0.05, 0.02), 0, -0.065, z, g);
    const onder = -0.13 - H * 2 - dik * 2, zij = (x) => this.vorm(...this.houtBlok(dik, H * 2 + dik * 2, D, 0.012), x, -0.13 - (H * 2 + dik * 2) / 2, z, g); zij(-B / 2 + dik / 2); zij(B / 2 - dik / 2); this.vorm(...this.houtBlok(B - dik * 2, dik, D, 0.012), 0, onder + dik / 2, z, g); this.vorm(new G.BoxGeometry(B - 0.1, H * 2 + dik * 2, 0.04), this.mat('#1b100b', 0.95), 0, -0.13 - H - dik, z - D / 2 + 0.04, g);
    for (const x of [-B / 2 + 0.3, B / 2 - 0.3]) for (const dz of [-D / 2 + 0.3, D / 2 - 0.3]) this.vorm(this.rol(0.06, 0.045, 0.2, 24), this.mat('#17100c', 0.6), x, onder - 0.08, z + dz, g);
    const v = this.vakken.vakken = new G.Group(), l = this.vakken.lades = new G.Group(), dr = this.vakken.deuren = new G.Group(); g.add(v, l, dr); const W = (B - dik * 2) / 4, messing = this.mat('#b98a4c', 0.28, 1);
    this.vorm(...this.houtBlok(B - dik * 2, dik, D - 0.02, 0.012), 0, -0.13 - H - dik / 2, z, v); for (const i of [1, 2, 3]) this.vorm(...this.houtBlok(dik * 0.8, H * 2 + dik, D - 0.03, 0.01), -B / 2 + dik + W * i, -0.13 - (H * 2 + dik) / 2, z, v);
    /* de ruggen van je platen */
    const r = toeval(77), n = 8 * 22, im = this.ruggen = new G.InstancedMesh(new G.BoxGeometry(1, 1, 1), this.mat('#ffffff', 0.72), n), o = new G.Object3D(); im.castShadow = im.receiveShadow = true; let k = 0;
    for (let c = 0; c < 8; c++) { const x0 = -B / 2 + dik + W * (c % 4) + 0.09, y0 = c < 4 ? -0.13 - H : onder + dik, vol = 10 + (r() * 12 | 0); let x = x0; for (let i = 0; i < 22; i++, k++) { const b = 0.045 + r() * 0.045; if (i < vol && x + b < x0 + W - 0.2) { o.position.set(x + b / 2, y0 + 0.81, z + 0.42 + r() * 0.05); o.rotation.z = i === vol - 1 ? -0.07 : 0; o.scale.set(b - 0.006, 1.6, 1.6); x += b + (i === vol - 2 ? 0.07 : 0); } else o.scale.setScalar(0); o.updateMatrix(); im.setMatrixAt(k, o.matrix); } } v.add(im); this.kleurRuggen();
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) { const h = (H * 2 + dik) / 3 - 0.03, y = -0.15 - h / 2 - i * (h + 0.03); this.vorm(...this.houtBlok((B - dik * 2) / 2 - 0.03, h, 0.08, 0.012), x * (B - dik * 2) / 4, y, z + D / 2 - 0.02, l); this.vorm(this.blok(0.9, 0.045, 0.05, 0.02), messing, x * (B - dik * 2) / 4, y + h * 0.25, z + D / 2 + 0.05, l); }
    for (let i = 0; i < 4; i++) { this.vorm(...this.houtBlok(W - 0.03, H * 2 + dik - 0.02, 0.08, 0.012), -B / 2 + dik + W * (i + 0.5), -0.13 - (H * 2 + dik) / 2, z + D / 2 - 0.02, dr); this.vorm(new G.SphereGeometry(0.055, 28, 18), messing, -B / 2 + dik + W * (i + (i % 2 ? 0.1 : 0.9)), -0.13 - H, z + D / 2 + 0.07, dr); }
    this.vloerM = this.mat('#4a3427', 0.85); const vl = this.vorm(new G.PlaneGeometry(44, 14), this.vloerM, 0, onder - 0.18, 5.4, g); vl.rotation.x = -Math.PI / 2; vl.castShadow = false;
  }
  kleurRuggen() { const r = toeval(31), std = ['#d8cdbb', '#2a2a2e', '#7c2d22', '#28485a', '#c79a4a', '#4c5b3f', '#e9e3d6', '#8d5a3c', '#3b2c4d', '#b8b0a4'], l = [...this.kleuren, ...std], k = new G.Color(); for (let i = 0; i < this.ruggen.count; i++) { k.set(l[r() * l.length | 0]); this.ruggen.setColorAt(i, k); } this.ruggen.instanceColor.needsUpdate = true; }
  maakPlaat(g, y) { // de plaat zelf, met groeven en de hoes als label
    const d = new G.Group(); d.position.set(-0.28, y, 0); g.add(d); const gr = groeven(); gr.colorSpace = G.NoColorSpace; const vinyl = new G.MeshPhysicalMaterial({ color: '#050505', roughness: 0.5, roughnessMap: gr, bumpMap: gr, bumpScale: 0.12, anisotropy: 0.92, anisotropyMap: richting(), envMapIntensity: 0.6, clearcoat: 0.1, clearcoatRoughness: 0.35 }); this.vinylR = vinyl;
    this.vorm(new G.LatheGeometry(V2([[0, -0.006], [0.69, -0.006], [0.6985, -0.003], [0.7, 0.001], [0.6975, 0.005], [0.69, 0.0055], [0, 0.0045]]), 200), this.mat('#090808', 0.36), 0, 0, 0, d); const v = this.vorm(new G.CircleGeometry(0.69, 160), vinyl, 0, 0.0062, 0, d); v.rotation.x = -Math.PI / 2; v.castShadow = false;
    const label = this.mat('#ffffff', 0.6, 0, { map: this.leeg }), lb = this.vorm(new G.CircleGeometry(0.232, 96), label, 0, 0.0082, 0, d); lb.rotation.x = -Math.PI / 2; this.vorm(this.rol(0.011, 0.011, 0.05, 20), this.mat('#c9c9cb', 0.22, 1), 0, 0.025, 0, d); return { d, label };
  }
  maakRiem() {
    const g = new G.Group(), zwart = this.mat('#0f0d0d', 0.35), rubber = this.mat('#0b0a0a', 0.9), staal = this.mat('#d6c9b4', 0.24, 1), licht = this.mat('#efe3cc', 0.5), rol = this.rol, op = (a, b, h, m, x, y, z, o = g, n = 48) => this.vorm(rol(a, b, h, n), m, x, y, z, o);
    this.groep = 'tafelhout'; this.vorm(...this.houtBlok(2.3, 0.25, 1.68, 0.022), 0, 0.155, 0, g); for (const x of [-0.95, 0.95]) for (const z of [-0.65, 0.65]) op(0.09, 0.08, 0.04, rubber, x, 0.02, z); this.voet(3, 2.35, 0, 0, false, 0.85, g);
    op(0.77, 0.77, 0.045, zwart, -0.28, 0.3, 0, g, 128); op(0.735, 0.735, 0.02, rubber, -0.28, 0.33, 0, g, 128); this.schijf.riem = this.maakPlaat(g, 0.347);
    this.vorm(new G.LatheGeometry(V2([[0, 0], [0.17, 0], [0.17, 0.02], [0.15, 0.045], [0.07, 0.06], [0.055, 0.1], [0.055, 0.16], [0, 0.16]]), 64), zwart, 0.8, 0.28, -0.5, g);
    const b = this.armen.riem = new G.Group(); b.position.set(0.8, 0.465, -0.5); g.add(b); const lang = (r1, l, m, z, y = 0) => { const c = op(r1, r1, l, m, 0, y, z, b, 28); c.rotation.x = Math.PI / 2; return c; }; lang(0.0135, 1.02, staal, 0.41); lang(0.02, 0.12, staal, -0.1); lang(0.075, 0.13, zwart, -0.17); lang(0.077, 0.014, staal, -0.115); this.vorm(this.blok(0.1, 0.09, 0.1, 0.02), zwart, 0, 0, 0, b);
    const kop = new G.Group(); kop.position.set(0, -0.006, 0.9); kop.rotation.y = -0.36; b.add(kop); this.vorm(this.blok(0.07, 0.014, 0.15, 0.004), licht, 0, 0, 0.045, kop); this.vorm(this.blok(0.048, 0.04, 0.08, 0.006), zwart, 0, -0.03, 0.06, kop); this.vorm(rol(0.0035, 0.001, 0.022, 8), staal, 0, -0.06, 0.09, kop);
    op(0.018, 0.02, 0.17, zwart, 0.7, 0.365, 0.06); for (const [x, z] of [[0.98, 0.3], [0.88, 0.58]]) { op(0.095, 0.1, 0.02, zwart, x, 0.29, z); op(0.066, 0.074, 0.1, zwart, x, 0.34, z); op(0.067, 0.067, 0.006, this.mat('#2a2727', 0.25, 0.6), x, 0.392, z); }
    return g;
  }
  maakDirect() {
    this.groep = 'zwart'; const g = super.maakLp(this.blok, this.rol); this.schijf.direct = { d: this.lpD, label: this.labelM }; this.armen.direct = this.armB; const zilver = this.mat('#c9c4ba', 0.25, 1), donker = this.mat('#050505', 0.5);
    this.vorm(this.blok(2.315, 0.012, 1.675, 0.005), zilver, 0, 0.2, 0, g); this.vorm(new G.BoxGeometry(0.05, 0.004, 0.62), donker, 1.02, 0.273, 0.2, g); this.vorm(this.blok(0.1, 0.035, 0.05, 0.008), zilver, 1.02, 0.29, 0.24, g); for (let i = -5; i < 6; i++) this.vorm(new G.BoxGeometry(i % 5 ? 0.02 : 0.035, 0.002, 0.004), zilver, 0.97, 0.272, 0.2 + i * 0.05, g).castShadow = false;
    this.vorm(this.blok(0.17, 0.02, 0.1, 0.008), zilver, -0.98, 0.279, 0.72, g); this.rood = new G.PointLight('#ff2a12', 0, 0.9, 1.6); this.rood.position.set(-0.86, 0.36, 0.56); g.add(this.rood); return g;
  }
  maakKap(o) { // de stofkap: dun rookglas met een zichtbare rand
    const g = this.kapG = new G.Group(), b = 2.24, h = 0.46, d = 1.62; g.position.set(0, 0.285, -0.83); o.add(g); const glas = new G.MeshPhysicalMaterial({ color: '#cfc39d', roughness: 0.06, transparent: true, opacity: 0.1, side: G.DoubleSide, depthWrite: false, envMapIntensity: 0.7, clearcoat: 1 }), geo = new G.BoxGeometry(b, h, d), bak = this.vorm(geo, [glas, glas, glas, new G.MeshBasicMaterial({ visible: false }), glas, glas], 0, h / 2, d / 2, g); bak.castShadow = bak.receiveShadow = false; bak.renderOrder = 5;
    const l = new G.LineSegments(new G.EdgesGeometry(geo), new G.LineBasicMaterial({ color: '#241a10', transparent: true, opacity: 0.5 })); l.position.copy(bak.position); l.renderOrder = 6; g.add(l); this.scharnier = [-0.75, 0.75].map((x) => this.vorm(this.blok(0.16, 0.07, 0.08, 0.012), this.mat('#0f0e0e', 0.5), x, 0.31, -0.84, o));
  }
  maakLampen(g) { this.lampG = g; this.lampM = lampStof(this); this.lampen = {};
    this.lampVoet = this.voet(1.7, 1.5, 0, 0, true, 0.75, g); this.lamp = new G.PointLight('#ff7a2a', 12, 16, 1.7); this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(1024, 1024); this.lamp.shadow.radius = 8; this.lamp.shadow.bias = -0.002; this.lamp.shadow.normalBias = 0.04; g.add(this.lamp);
    this.haloM = new G.MeshBasicMaterial({ map: straal(), color: '#ff7a2a', transparent: true, blending: G.AdditiveBlending, depthWrite: false, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }); this.halo = this.vorm(new G.PlaneGeometry(6.4, 6.4), this.haloM, 0, 0.7, -1.54); this.halo.castShadow = this.halo.receiveShadow = false;
  }
  maakPlant(g) {
    const pot = this.vorm(new G.LatheGeometry(V2([[0, 0], [0.22, 0], [0.24, 0.02], [0.31, 0.42], [0.33, 0.43], [0.33, 0.47], [0.3, 0.47], [0.28, 0.4], [0, 0.4]]), 72), this.mat('#b9a48e', 0.85), 0, 0, 0, g); this.voet(1.1, 1.1, 0, 0, true, 0.75, g); this.vorm(new G.CircleGeometry(0.28, 40), this.mat('#2a1c14', 1), 0, 0.41, 0, pot).rotation.x = -Math.PI / 2; const blad = this.mat('#3f5a3a', 0.55, 0, { side: G.DoubleSide }), v = new G.PlaneGeometry(0.22, 1.25, 2, 12), q = v.attributes.position; for (let i = 0; i < q.count; i++) { const t = (q.getY(i) + 0.625) / 1.25; q.setXYZ(i, q.getX(i) * Math.sin(Math.PI * Math.min(0.97, t * 0.9 + 0.1)) * 1.15, t * 1.25, -t * t * 0.5 + Math.abs(q.getX(i)) * 0.35); } v.computeVertexNormals(); const r = toeval(3); for (let i = 0; i < 17; i++) { const b = this.vorm(v, blad, 0, 0.4, 0, pot); b.rotation.order = 'YXZ'; b.rotation.set(-0.1 - r() * 0.5, i * 2.4, 0); b.scale.setScalar(0.72 + r() * 0.5); }
  }

  /* ---------- keuzes ---------- */
  /* een apparaat houdt zijn eigen bewegende delen bij, zodat er meer naast elkaar kunnen staan */
  maakApparaat(n, kleur, erbij) {
    const K = ['schijf', 'armen', 'vinyls', 'tik', 'spoelen', 'meters', 'cdD', 'cdM', 'bandM', 'rood', 'gloei', 'lampjeM', 'vinylM', 'vinylR'], oud = K.map((x) => this[x]), van = this.houtMs.length; for (const x of K) this[x] = undefined; Object.assign(this, { schijf: {}, armen: {}, tik: [], groep: 'tafelhout' });
    const g = APPARAAT[n].maak(this), A = { n, g }; for (const x of K) A[x] = this[x]; K.forEach((x, i) => { this[x] = oud[i]; }); A.hout = this.houtMs.slice(van); for (const m of A.hout) m.userData.kleur = kleur; if (erbij) for (const x of ['rood', 'gloei']) if (A[x]) { A[x].removeFromParent(); A[x] = null; } this.plakHoes(A); return A;
  }
  plakHoes(A) { const t = this.hoesT || this.leeg, zet = (m) => { if (m && m.map !== t) { m.map = t; m.needsUpdate = true; } }; for (const s of Object.values(A.schijf)) zet(s.label); zet(A.cdM); if (A.bandM) A.bandM.color.set(this.hoesKl || '#e8a24a'); for (const v of [A.vinylR, A.vinylM]) if (v) v.color.set(this.k.plaatkleur || '#050505'); }
  alle() { const a = this.apps[this.k.speler]; return a ? [a, ...this.los.values()] : [...this.los.values()]; }
  spullen() { // alleen wat echt veranderd is wordt opnieuw gemaakt
    this.spul ??= new Map(); const l = (this.k.spullen || []).filter((i) => SOORT[i.s]), nodig = new Set(l.map((i) => i.id)); for (const [id, o] of this.spul) if (!nodig.has(id)) { this.weglos(o.g); ruimOp(this, o.g); this.spul.delete(id); delete this.dingen['_' + id]; }
    for (const i of l) { const s = JSON.stringify([i.s, i.vorm, i.kleur, i.rand, i.foto, i.tekst, i.uit]); let o = this.spul.get(i.id); if (o?.s !== s) { if (o) { this.weglos(o.g); ruimOp(this, o.g); } const g = maakSpul(this, i); if (g.userData.app) this.los.set(g, g.userData.app); g.userData.ding = '_' + i.id; this.s.add(g); this.dingen['_' + i.id] = g; this.spul.set(i.id, o = { g, s }); this.minuut = null; } const g = o.g; g.scale.setScalar(i.maat || 1); if (g.userData.wand) g.rotation.set(0, 0, i.draai || 0); else g.rotation.set(0, i.draai || 0, 0); g.visible = !(g.userData.wand && this.k.los); } let licht = 0; const max = this.zuinig ? 3 : 7; for (const { g } of this.spul.values()) g.traverse((o) => { if (o.isPointLight) o.visible = ++licht <= max; }); /* te veel echte lichten maken een telefoon traag; de lamp zelf blijft gloeien */ this.klokken();
  }
  weglos(g) { const A = this.los.get(g); if (!A) return; this.los.delete(g); this.houtMs = this.houtMs.filter((m) => !A.hout.includes(m)); }
  klokken() { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); if (m === this.minuut) return; this.minuut = m; for (const { g } of this.spul?.values() || []) if (g.userData.wijzers) { g.userData.wijzers[0].rotation.z = -m / 720 * Math.PI * 2; g.userData.wijzers[1].rotation.z = -m / 60 * Math.PI * 2; this.vuil = true; } }
  muurkaart() { // patroon of eigen foto op de muur
    const k = this.k, n = k.muurstijl || 'glad', s = n === 'foto' ? n + (k.muurfoto || '').length + (k.muurfoto || '').slice(-40) : n; if (s === this.muurS) return; this.muurS = s; const m = this.muurM, oud = m.map, klaar = (t) => { if (this.muurS !== s || this.klaar) return t?.dispose(); oud?.dispose(); m.map = t; m.needsUpdate = true; this.vuil = true; };
    if (n === 'foto' && k.muurfoto) { const im = new Image(); im.onload = () => { const t = doek(im.width, im.height, (c) => c.drawImage(im, 0, 0)), h = 11 * im.height / im.width; t.wrapS = t.wrapT = G.MirroredRepeatWrapping; t.repeat.set(4, 26 / h); t.offset.set(-1.5, -8 / h); klaar(t); }; im.src = k.muurfoto; return; }
    const p = PATROON[n]; if (!p) return klaar(null); const t = doek(1024, 1024, (c, w) => p[1](c, w)); t.wrapS = t.wrapT = G.RepeatWrapping; t.repeat.set(44 / p[0], 26 / p[0]); klaar(t);
  }
  get inktkleur() { return this.k.muurstijl === 'foto' && this.k.muurfoto ? this.k.muurgem || '#888888' : this.k.muur; }
  zet(n) {
    const was = this.k, k = this.k = { ...was, ...n, plek: { ...was.plek, ...n.plek }, plekS: { ...was.plekS, ...n.plekS } }; this.nerfW ??= houtnerf(['#ffffff', '#6d5850']);
    const S = k.speler = APPARAAT[k.speler] ? k.speler : 'riem'; if (!this.apps[S]) { const A = this.apps[S] = this.maakApparaat(S); this.dingen.speler.add(A.g); } for (const [n2, A] of Object.entries(this.apps)) A.g.visible = n2 === S;
    if (k.lamp !== 'geen') { if (!LAMPEN[k.lamp]) k.lamp = 'donut'; if (!this.lampen[k.lamp]) { const g = this.lampen[k.lamp] = new G.Group(); g.userData.y = LAMPEN[k.lamp].y; this.lampG.add(g); LAMPEN[k.lamp].maak(this, g, this.lampM); } } this.spullen();
    const kl = new G.Color(); for (const m of this.houtMs) { const u = m.userData, g = u.groep; m.kaarten ??= [['map', this.nerfW.map], ['roughnessMap', this.nerfW.ruw], ['bumpMap', this.nerfW.ruw]].map(([naam, bron]) => { const c = bron.clone(); c.wrapS = c.wrapT = G.MirroredRepeatWrapping; c.repeat.set(u.b / 11, u.h / 2.6); c.offset.set(u.x, u.y); c.needsUpdate = true; return [naam, c]; }); const glad = g === 'zwart' || !!u.effen || (k.glad && g === 'hout'); if (m.glad !== glad) { m.glad = glad; for (const [naam, t] of m.kaarten) m[naam] = glad ? null : t; m.needsUpdate = true; } m.roughness = u.lak ? 0.4 : u.effen ? 0.6 : g === 'zwart' ? 0.42 : glad ? 0.45 : 0.9; kl.set(g === 'zwart' ? '#121111' : g === 'steun' ? k.hout : (g === 'tafelhout' && u.kleur) || k[g]); if (g === 'steun') kl.multiplyScalar(0.55); m.color.copy(kl); }
    this.muurDoel = new G.Color(k.muurstijl === 'foto' && k.muurfoto ? '#ffffff' : k.muur); this.muurkaart(); for (const A of this.alle()) this.plakHoes(A); this.vloerM.color.set(k.hout).lerp(new G.Color('#6b5a4c'), 0.6).multiplyScalar(0.6); const los = !!k.los, heel = k.beeld === 'heel' && !los; this.muurV.visible = !los; this.dichtG.visible = !heel && !los; this.kastG.visible = heel; for (const [n2, g] of Object.entries(this.vakken)) g.visible = n2 === k.vak;
    const kap = k.kap !== 'weg' && (S === 'riem' || S === 'direct'); this.kapG.visible = kap; this.scharnier.forEach((m) => { m.visible = kap; });
    const l = k.lamp !== 'geen'; for (const [n2, g] of Object.entries(this.lampen)) g.visible = n2 === k.lamp; this.dingen.lamp.visible = l; this.halo.visible = l && !los; this.dingen.hoes.visible = !!k.hoes; this.dingen.stapel.visible = !!k.stapel; this.dingen.plant.visible = !!k.plant;
    const lk = new G.Color(k.lampkleur); this.lamp.color.copy(lk).lerp(new G.Color('#ffffff'), 0.08); this.haloM.color.copy(lk); this.lamp.position.set(0, this.lampen[k.lamp]?.userData.y || 0.75, 0.12);
    this.vul.color.set('#ffe9d2'); if (l && k.lampaan) this.vul.color.lerp(lk, 0.3 * Math.max(0, 1 - k.licht * 1.6)); this.vul.intensity = 0.08 + k.licht * 2.1; this.zon.intensity = Math.max(0, k.licht - 0.25) * 2.2; this.s.environmentIntensity = 0.1 + k.licht * 0.5; this.inkt = null; this.plaats(); this.maat(); if (this.tekstNu) this.schrijfNu(); this.schaduw();
  }
  get smal() { return this.cam.aspect < 1.05; }
  get plekken() { return this.smal ? this.k.plekS : this.k.plek; }
  plaats() { const heel = this.k.beeld === 'heel' && !this.k.los, max = heel ? { speler: 0.12, hoes: 0.6, lamp: 0.55, stapel: 0.4, plant: 0.6 } : {}; for (const [n, g] of Object.entries(this.dingen)) { const [x, z] = this.plekken[n] || this.k.plek[n] || [0, 1], b = heel ? (n === "plant" ? 3.8 : 3.35) : 99; g.position.set(Math.max(-b, Math.min(b, x)), 0, Math.min(max[n] ?? (heel ? 0.7 : 9), z)); if (g.userData.wand) g.position.set(g.position.x, z, -1.5); else if (n[0] !== '_') g.scale.setScalar(this.k.schaal?.[n] || 1); } const l = this.dingen.lamp.position; this.halo.position.x = l.x; this.halo.position.y = this.lamp.position.y * (this.k.schaal?.lamp || 1); this.haloDicht = Math.max(0.25, 1 - Math.max(0, l.z + 0.7) * 0.35); this.tekenRing(); }
  kapDoel() { return this.k.kap === 'open' ? KAPOPEN : 0; }
  maat() {
    const c = this.r.domElement, w = c.clientWidth || 2, h = c.clientHeight || 2, v = w / h; this.r.setPixelRatio(Math.min(devicePixelRatio, this.zuinig ? 1.25 : 2)); if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setSize(w, h, false); } const was = this.cam.aspect < 1.05; this.cam.aspect = v; const vs = this.verschuif; if (vs) this.cam.setViewOffset(w, h, -vs[0], -vs[1], w, h); else if (this.cam.view) this.cam.clearViewOffset(); const k = this.k, smal = this.smal, groot = k.maat || 1; if (was !== smal && this.dingen) this.plaats();
    if (k.beeld === 'heel' && !k.los) { const d = Math.max(15.5, 15.5 * 1.35 / v) / groot; this.cam.position.set(0, 1.9 + d * 0.13, d - 1.5); this.cam.lookAt(0, -0.95, -0.6); }
    else { const p = 0.484, d = (smal ? 9.7 * Math.max(1, 0.95 / v) : 10 * Math.max(1, 1.62 / v)) / groot, y = smal ? 0.05 : -0.02; this.cam.position.set(0.05, y + d * Math.sin(p), -1.55 + (smal ? 0.9 : 0) + d * Math.cos(p)); this.cam.lookAt(0.05, y, -1.55 + (smal ? 0.9 : 0)); }
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    if (this.tekstV) { /* de tekst hangt altijd net onder de bovenrand van het beeld */ const top = new G.Vector3(0, 1, 0.5).unproject(this.cam).sub(this.cam.position), y = this.cam.position.y + top.y * (-1.535 - this.cam.position.z) / top.z, t = Math.min(0.8, Math.max(0.5, (smal ? 0.16 : 0.26) * Math.min(y, 5))) * (heelB(this.k) ? 1.25 : 1); this.tekstV.scale.setScalar(t); this.tekstV.position.y = Math.min(y * (smal ? 0.86 : 0.9), heelB(this.k) ? 3.6 : 9) - t * 5.4 * 380 / 2048; } this.vuil = true;
  }

  /* ---------- hoezen ---------- */
  async haal(url) { if (!url) return { t: this.leeg, kl: null }; const h = this.tex.get(url); if (h) return h; try { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url; await im.decode(); const o = { t: gedragen(im), kl: kleurVan(im) }; if (this.klaar) { o.t.dispose(); return o; } o.t.userData.deel = true; this.tex.set(url, o); return o; } catch { return { t: this.leeg, kl: null }; } }
  /* nu: de hoes die speelt; stapel: de platen ervoor, nieuwste eerst */
  async platen(nu, stapel) {
    const n = ++this.beurt, l = stapel.slice(0, 4), [a, ...b] = await Promise.all([this.haal(nu), ...l.map((u) => this.haal(u))]); if (n !== this.beurt || this.klaar) return;
    const zet = (m, t) => { if (m.map !== t) { m.map = t; m.needsUpdate = true; } }; zet(this.hoesM, a.t); this.hoesT = a.t; this.hoesKl = a.kl; for (const A of [...Object.values(this.apps), ...this.los.values()]) this.plakHoes(A); this.stapelM.forEach((m, i) => zet(m, b[i]?.t || this.leeg)); const nodig = new Set([nu, ...l]); for (const [u, o] of this.tex) if (!nodig.has(u)) { o.t.dispose(); this.tex.delete(u); }
    const kl = [a, ...b].map((x) => x.kl).filter(Boolean); if (kl.join() !== this.kleuren.join()) { this.kleuren = kl; this.kleurRuggen(); } this.vuil = true;
  }

  /* ---------- weetje op de muur: vervaagt, wisselt, komt weer op ---------- */
  weetje(w) { const s = JSON.stringify(w); if (s === this.weetS) return; this.weetS = s; this.tekstVolgt = w; this.tDoel = 0; this.vuil = true; }
  schrijfNu() {
    const { kop = '', tekst = '', bron = '' } = this.tekstNu || {}, c = this.tekstC.getContext('2d'), W = this.tekstC.width, H = this.tekstC.height; c.clearRect(0, 0, W, H); const m = {}; new G.Color(this.inktkleur).getHSL(m); const donker = m.l < 0.24 || (this.k.licht < 0.05 && (this.k.lamp === 'geen' || !this.k.lampaan)); c.fillStyle = donker ? 'rgba(255,232,206,.74)' : 'rgba(38,16,6,.78)'; const druk = this.k.muurstijl && this.k.muurstijl !== 'glad', schrijf = (x, X, Y, m) => { if (druk) { /* op een patroon: een zachte waas in de muurkleur achter de letters */ c.save(); c.globalAlpha = 1; c.fillStyle = c.shadowColor = this.inktkleur; c.shadowBlur = 34; for (let i = 0; i < 8; i++) c.fillText(x, X, Y, m); c.restore(); c.fillStyle = donker ? '#ffeedd' : '#1c0b03'; } c.fillText(x, X, Y, m); }; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const serif = "'Source Serif 4', 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif"; c.letterSpacing = '9px'; c.font = "600 34px 'Instrument Sans', sans-serif"; schrijf(kop.toUpperCase(), W / 2, 50, W - 60); c.letterSpacing = '0px'; c.font = `500 65px ${serif}`; const l = []; let r = ''; for (const w of tekst.split(/\s+/)) { if (r && c.measureText(r + ' ' + w).width > W - 70) { l.push(r); r = w; } else r = r ? r + ' ' + w : w; } if (r) l.push(r); if (l.length > 6) { l.length = 6; l[5] = l[5].replace(/[\s,.;:]*\S*$/, '') + '…'; }
    let y = 146; for (const x of l) { schrijf(x, W / 2, y); y += 84; } c.letterSpacing = '7px'; c.font = "600 25px 'Instrument Sans', sans-serif"; c.globalAlpha = 0.7; schrijf(bron.toUpperCase(), W / 2, y - 14); c.globalAlpha = 1; c.letterSpacing = '0px'; this.tekstT.needsUpdate = true; this.vuil = true;
  }

  /* ---------- pakken en verslepen ---------- */
  straal(x, y) { const r = this.r.domElement.getBoundingClientRect(); this.ray ??= new G.Raycaster(); this.ray.setFromCamera(new G.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.cam); return this.ray; }
  raak(x, y) { const l = this.straal(x, y).intersectObjects(Object.values(this.dingen).filter((g) => g.visible), true); for (const h of l) { let o = h.object, zicht = true; for (let q = o; q; q = q.parent) if (!q.visible) zicht = false; if (!zicht || h.object.isLineSegments) continue; if (o.parent === this.kapG && this.k.kap === 'open') continue; while (o && !o.userData.ding) o = o.parent; if (o) return o.userData.ding; } return this.k.los ? null : this.vlakPunt(x, y) ? 'blad' : 'muur'; }
  vlakPunt(x, y) { const p = new G.Vector3(), r = this.straal(x, y).ray.intersectPlane(new G.Plane(new G.Vector3(0, 1, 0), 0), p); return r && p.z > -1.55 && p.z < 8 ? p : null; }
  muurPunt(x, y) { const p = new G.Vector3(), r = this.straal(x, y).ray.intersectPlane(new G.Plane(new G.Vector3(0, 0, 1), 1.5), p); return r ? { x: p.x, z: p.y } : null; }
  punt(n, x, y) { return this.dingen[n]?.userData.wand ? this.muurPunt(x, y) : this.vlakPunt(x, y); }
  sleep(n, x, z) { const g = this.dingen[n], r2 = (v) => Math.round(v * 100) / 100; if (g.userData.wand) { const b = this.smal ? 2.6 : 5; this.plekken[n] = [r2(Math.max(-b, Math.min(b, x))), r2(Math.max(0.3, Math.min(4.5, z)))]; this.plaats(); this.schaduw(); return g; } const achter = { speler: -0.55, hoes: -1.1, lamp: -0.8, stapel: -0.5, plant: -1.0 }[n] ?? -1.05, b = this.smal ? 2.4 : 4.6; this.plekken[n] = [Math.round(Math.max(-b, Math.min(b, x)) * 100) / 100, Math.round(Math.max(achter, Math.min(this.smal ? 3.2 : 1.9, z)) * 100) / 100]; this.plaats(); this.schaduw(); return g; }
  merk(n) { this.gemerkt = n; this.tekenRing(); this.vuil = true; }
  tekenRing() { const g = this.dingen?.[this.gemerkt]; if (!this.ring) return; this.ring.visible = !!g?.visible; if (g) { const w = g.userData.wand; this.ring.position.set(g.position.x, w ? g.position.y : 0.02, w ? -1.44 : g.position.z); this.ring.rotation.x = w ? 0 : -Math.PI / 2; this.ring.scale.setScalar(({ speler: 1.5, hoes: 1.12, lamp: 0.9, stapel: 1.28, plant: 0.6 }[this.gemerkt] ?? g.userData.ring) * g.scale.x); } }

  /* ---------- elk beeld ---------- */
  lus(t) {
    if (this.klaar) return; requestAnimationFrame(this.lus); if (document.hidden) { this.laatst = t; return; } if (this.rust && (!this.vuil || t - this.laatst < 1500)) return; const dt = t - this.laatst; if (dt < (this.zuinig ? 32 : 15)) return; this.laatst = t; const s = Math.min(0.1, dt / 1000), kalm = this.kalm, k = this.k;
    const naar = (nu, doel, v, e = 0.002) => { const x = nu + (doel - nu) * Math.min(1, kalm ? 1 : s * v); return Math.abs(doel - x) < e ? doel : x; };
    this.snel = naar(this.snel, this.speelt ? 1 : 0, 2.4); const arm = naar(this.arm, this.speelt ? 1 : 0, 1.9), vt = naar(this.vtoon ?? this.voort, this.voort, 2.2, 0.0004), kap = this.kap == null ? 0 : naar(this.kap, this.kapDoel(), 3.2), st = naar(this.sterk ?? 1, k.lampaan ? 1 : 0, 5);
    if (arm !== this.arm || kap !== this.kap || Math.abs(vt - (this.vtoon ?? 9)) > 0.0002) { if (arm !== this.arm || Math.abs(vt - (this.vtoon ?? 9)) > 0.002) this.schaduw(); this.vuil = true; } if (this.speelt && this.arm < 0.97 && arm >= 0.97) this.neer?.(); this.arm = arm; this.vtoon = vt; this.kap = kap; if (st !== this.sterk) { this.sterk = st; this.vuil = true; }
    if (this.muurDoel && !this.muurM.color.equals(this.muurDoel)) { this.muurM.color.lerp(this.muurDoel, kalm ? 1 : Math.min(1, s * 6)); if (Math.abs(this.muurM.color.r - this.muurDoel.r) + Math.abs(this.muurM.color.g - this.muurDoel.g) + Math.abs(this.muurM.color.b - this.muurDoel.b) < 0.004) this.muurM.color.copy(this.muurDoel); this.vuil = true; }
    if (this.tekstVolgt && this.tNu === 0) { this.tekstNu = this.tekstVolgt; this.tekstVolgt = null; this.schrijfNu(); this.tDoel = this.tekstNu?.tekst ? 1 : 0; } const tn = naar(this.tNu, this.tDoel, 3.4, 0.01); if (tn !== this.tNu) { this.tNu = tn; this.vuil = true; }
    if (this.snel && !kalm) { this.draai += s * this.snel * 3.49; this.vuil = true; } if (!this.vuil) return; this.vuil = false;
    if (this.snel) this.tijd = (this.tijd || 4000) + dt * this.snel; this.tijd ??= 4000; const rustH = 0.12, begin = -0.515, eind = -0.85, op = Math.min(1, arm / 0.75), til = arm > 0.75 ? 1 - (arm - 0.75) / 0.25 : 1; for (const A of this.alle()) { for (const x of Object.values(A.schijf)) x.d.rotation.y = -this.draai; for (const [n, b] of Object.entries(A.armen)) { b.rotation.y = rustH + (begin + (eind - begin) * vt - rustH) * op; b.rotation.x = (n === 'direct' ? 0.065 : 0.075) - til * 0.07; } if (A.cdD) A.cdD.rotation.y = -this.draai * 1.6; A.spoelen?.forEach((x, i) => { x.g.rotation.z = this.draai * 0.7; x.band.scale.setScalar(i ? 0.62 + 0.42 * vt : 1.04 - 0.42 * vt); }); A.meters?.forEach((m, i) => { m.rotation.z = 0.7 - this.snel * (0.75 + 0.22 * Math.sin(t / 170 + i * 1.7) + 0.13 * Math.sin(t / 61 + i)); }); if (A.lampjeM) A.lampjeM.emissiveIntensity = 3 * this.snel; if (A.rood) A.rood.intensity = 0.9 * this.snel; for (const f of A.tik) f(this, this.tijd); }
    this.kapG.rotation.x = kap; const a = st * k.lampsterk; this.lamp.intensity = 10 * a; this.haloM.opacity = 0.3 * a * (this.haloDicht || 1); lampKleur(this.lampM, k.lampkleur, a); const ruit = this.lampM.stof.userData.ruit; if (ruit) { ruit.emissive.copy(this.lampM.stof.emissive).lerp(new G.Color('#ffffff'), 0.35); ruit.emissiveIntensity = 0.95 * Math.min(1.2, a); } const lt = this.lampen[k.lamp]?.userData.tik; if (lt) lt(this, this.tijd); for (const o of this.spul?.values() || []) o.g.userData.tik?.(this, this.tijd);
    this.tekstM.opacity = this.tNu * (k.los ? 0 : 1); this.r.render(this.s, this.cam);
  }
}
