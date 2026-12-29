// 回铃 · Night staff / survey team
// All surfaces are modelled here at creation, in metres. Each rig uses one
// atlas, one skinned draw and a tiny separate light-emitting detail.
import * as THREE from 'three';
import {fileURL,trackMap} from './assets.js'

const { sin, cos, pow, abs, exp, min, max, floor, sqrt, PI } = Math;
const TAU = PI * 2;
const saturate = t => min(1, max(0, t));
const mix = (a, b, t) => a + t * (b - a);
function smooth(a, b, t) {
  const u = saturate((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
const gauss = t => exp(-t * t);
const signed = (n, e) => Math.sign(n) * pow(abs(n), e);
const sides = [-1, 1];
const badges = [0xedbf76, 0x7fd3bd, 0xef8780, 0x92b4e6];
const sid = s => s < 0 ? 'R' : 'L';
const linear = new Map();
function rgb(color) {
  if (Array.isArray(color)) return color;
  if (!linear.has(color)) linear.set(color, new THREE.Color(color).toArray());
  return linear.get(color);
}
function shade(color, k) {
  const c = rgb(color);
  return [c[0] * k, c[1] * k, c[2] * k];
}
function randomOf(seed) {
  return () => {
    seed = Math.imul(seed ^ seed >>> 16, 0x21f0aaad);
    seed = Math.imul(seed ^ seed >>> 15, 0x735a2d97);
    return ((seed ^ seed >>> 15) >>> 0) / 4294967296;
  };
}
const atlas = {
  visage: [0, 0, 768, 896],
  skin: [768, 0, 512, 896],
  face: [1280, 0, 512, 640],
  tag: [1280, 640, 512, 256],
  hair: [1792, 0, 256, 896],
  gown: [0, 896, 1024, 1152],
  jacket: [1024, 896, 768, 1152],
  brass: [1792, 896, 256, 384],
  leather: [1792, 1280, 256, 384],
  cotton: [1792, 1664, 256, 256],
  plain: [1792, 1920, 192, 128],
  throat: [1984, 1920, 64, 128],
};
// When a request fails, keep material regions legible so even a partial
// cache load cannot turn a player into an invisible black silhouette.
function substituteMap(tex, srgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = srgb ? '#e7dfd5' : '#80c000';
  ctx.fillRect(0, 0, 128, 128);
  if (srgb) {
    const base = {
      visage: '#afa89b', throat: '#080404', skin: '#bdb1a1', face: '#a76e55', hair: '#171518',
      gown: '#b1a48b', jacket: '#4c5449', brass: '#b08a4a', leather: '#583e2d',
    };
    for (const [name, color] of Object.entries(base)) {
      const [x, y, width, height] = atlas[name];
      ctx.fillStyle = color;
      ctx.fillRect(x / 16, y / 16, width / 16, height / 16);
    }
    ctx.fillStyle = '#100d10';
    ctx.beginPath();
    for (const [x,y,w,h] of [[16,24,6,4],[32,24,6,4],[24,38,10,4]]) {
      ctx.moveTo(x + w, y);
      ctx.ellipse(x,y,w,h,0,0,TAU);
    }
    ctx.fill();
  }
  tex.image = c;
  tex.needsUpdate = true;
}
// Short-range occlusion, integrated over several skinned poses and stored as
// one byte per vertex. Ignore a stale or unavailable bake on a rolling deploy.
async function loadContactShadows() {
  try {
    const url = fileURL('models/char-ao.bin');
    const response = await fetch(url);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const header = new DataView(buffer);
    if (buffer.byteLength < 36 || header.getUint32(0, true) !== 0x324f4143) return null;
    const rows = [];
    let offset = 36;
    for (let i = 0; i < 8; i++) {
      const count = header.getUint32(4 + 4 * i, true);
      if (offset + count > buffer.byteLength) return null;
      rows.push(new Uint8Array(buffer, offset, count));
      offset += count;
    }
    return offset === buffer.byteLength ? rows : null;
  } catch {
    return null;
  }
}
function applyContactShadows(color, weights) {
  if (weights?.length !== color.count) return;
  const rgb = color.array;
  for (let i = 0, j = 0; i < color.count; i++, j += 3) {
    const k = weights[i] / 255;
    rgb[j] *= k;
    rgb[j + 1] *= k;
    rgb[j + 2] *= k;
  }
  color.needsUpdate = true;
}
let surfaces;
function ensureSurfaces() {
  if (!surfaces) {
    const ready = [];
    const load = (name, srgb) => {
      if (typeof document === 'undefined') return null;
      let settle;
      ready.push(new Promise(resolve => { settle = resolve; }));
      const file = fileURL('textures/char-' + name + '.webp');
      const tex = new THREE.TextureLoader().load(file, () => settle(true), undefined, () => {
        substituteMap(tex, srgb);
        settle(false);
      });
      tex.name = 'char-' + name;
      trackMap('textures/'+tex.name+'.webp',tex);
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 4;
      return tex;
    };
    const fabric = load('fabric', true);
    const surface = load('surface', false);
    const shadows = typeof document === 'undefined' ? null : loadContactShadows();
    if (shadows) ready.push(shadows.then(Boolean));
    surfaces = {
      users: 0,
      ready: Promise.all(ready).then(values => values.every(Boolean)),
      shadows,
      fabric,
      surface,
    };
  }
  return surfaces;
}
/** Optional texture preflight before the first rig is needed. */
export function preloadCharacters() {
  return ensureSurfaces().ready;
}
function releaseSurfaces() {
  if (--surfaces.users > 0) return;
  surfaces.fabric?.dispose();
  surfaces.surface?.dispose();
  surfaces = null;
}

const blend = (a, b, t) => t <= .001 ? a : t >= .999 ? b : [a, 1 - t, b, t];
// Cubic interpolation along an authored sequence of ring profiles.
function spline(row, t) {
  const end = row.length - 1;
  const f = end * saturate(t);
  const j = min(end - 1, floor(f));
  const a = row[max(0, j - 1)], b = row[j], c = row[j + 1], d = row[min(end, j + 2)];
  const v = f - j;
  const ret = [];
  for (let i = 0; i < b.length; i++) {
    ret[i] = b[i] + .5 * v * (c[i] - a[i] + v * (
      2 * a[i] - 5 * b[i] + 4 * c[i] - d[i] + v * (3 * (b[i] - c[i]) + d[i] - a[i])
    ));
  }
  return ret;
}
function orient(center, rotation, scale = 1) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
  const p = new THREE.Vector3();
  return (x, y, z) => {
    p.set(x, y, z).multiplyScalar(scale).applyQuaternion(q);
    return [center[0] + p.x, center[1] + p.y, center[2] + p.z];
  };
}
function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }

// Distant actors share all vertex buffers, bone matrices and materials with
// the close-up model. Only the triangle indices change with viewing distance.
function reducedGeometry(source, patches, level) {
  const indices = [];
  const step = level === 1 ? 2 : 3.28;
  for (const { base, cols, rows, closed, reverse, lastLevel, tex, rounded } of patches) {
    if (level > lastLevel) continue;
    // Preserve hems, straps, bands and short rectangular sections. Too
    // few sides there would cut through the under-layer of the clothing.
    const band = closed && rows <= 6 && cols > 10;
    const box = rounded && cols > 8;
    const strand = tex === 'hair' && cols <= 5;
    const across = min(cols, max(closed ? 4 : 1, box ? 8 : 0, Math.ceil(cols / (band ? 1.45 : step))));
    const down = min(rows, max(box ? 5 : strand ? 6 : 2, Math.ceil(rows / step)));
    const stride = cols + 1;
    let prev = base;
    for (let j = 1; j <= down; j++) {
      const next = base + Math.round(rows * j / down) * stride;
      let start = 0;
      for (let i = 1; i <= across; i++) {
        const end = Math.round(cols * i / across);
        const a = prev + start, b = prev + end, c = next + start, d = next + end;
        if (reverse) indices.push(a, c, b, b, c, d);
        else indices.push(a, b, c, c, b, d);
        start = end;
      }
      prev = next;
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, attr] of Object.entries(source.attributes)) g.setAttribute(k, attr);
  g.setIndex(indices);
  return g;
}

// Builder stores bind-pose vertices. Skin weights are assigned while
// lofting, so connected cloth / joint transitions share the same surface.
class Figure {
  constructor(isGhost, slot) {
    this.ghost = isGhost;
    this.slot = slot;
    this.color = badges[slot];
    this.rand = randomOf(isGhost ? 170684 : 817111 + slot);
    this.root = new THREE.Group();
    this.root.name = isGhost ? '值夜人·017' : '调查员·0' + (slot + 1);
    this.bones = [];
    this.nodes = {};
    this.offsets = {};
    this.xyz = [];
    this.colors = [];
    this.uv = [];
    this.ids = [];
    this.weights = [];
    this.tris = [];
    this.weld = [];
    this.patches = [];
  }
  bone(name, pos, parent) {
    const b = new THREE.Bone();
    b.name = name;
    const ref = parent === undefined ? [0, 0, 0] : this.bones[parent].userData.origin;
    b.userData.origin = pos;
    b.position.set(pos[0] - ref[0], pos[1] - ref[1], pos[2] - ref[2]);
    (parent === undefined ? this.root : this.bones[parent]).add(b);
    this.nodes[name] = b;
    this.offsets[name] = b.position.clone();
    this[name] = this.bones.length;
    this.bones.push(b);
    return this[name];
  }
  vertex(p, tex, u, v, bone, color) {
    this.xyz.push(...p);
    this.colors.push(...rgb(color));
    this.uv.push((tex[0] + 4 + (tex[2] - 8) * saturate(u)) / 2048,
      1 - (tex[1] + 4 + (tex[3] - 8) * (1 - saturate(v))) / 2048);
    if (typeof bone === 'number') {
      this.ids.push(bone, 0, 0, 0);
      this.weights.push(1, 0, 0, 0);
    } else {
      this.ids.push(bone[0], bone[2], bone[4] || 0, bone[6] || 0);
      this.weights.push(bone[1], bone[3], bone[5] || 0, bone[7] || 0);
    }
  }
  // sample(u,v) returns [position, optional U, optional V, optional bone(s), optional linear tint]
  patch(cols, rows, { tex = 'plain', bone, color = 0xffffff, closed = false, reverse = false,
    lastLevel = 2, rounded = false }, sample) {
    const region = atlas[tex];
    let i = this.xyz.length / 3;
    this.patches.push({ base: i, cols, rows, closed, reverse, lastLevel, tex, rounded });
    for (let j = 0; j <= rows; j++) {
      if (closed) this.weld.push(i, i + cols);
      const v = j / rows;
      for (let k = 0; k <= cols; k++, i++) {
        const u = k / cols;
        const [p, s = u, t = v, w = bone, col = color] = sample(u, v, k, j);
        this.vertex(p, region, s, t, w, col);
        if (j && k) {
          const a = i - cols - 2, b = i - cols - 1, c = i - 1;
          if (reverse) this.tris.push(a, c, b, b, c, i);
          else this.tris.push(a, b, c, c, b, i);
        }
      }
    }
  }
  loft(profile, cols, rows, opts) {
    const { warp, skin, tint, uv, transform, power = 1 } = opts;
    const r = profile.map(([y, rx, rz, x = 0, z = 0]) => [y, rx, rz, x, z]);
    const bottom = r[0][0], height = r.at(-1)[0] - bottom;
    let last = -1, section;
    this.patch(cols, rows, { ...opts, closed: true }, (u, v) => {
      if (last !== v) { section = spline(r, v); last = v; }
      const [y, rx, rz, x, z] = section;
      const a = (u - .5) * TAU;
      const t = (y - bottom) / height;
      const p = [x + max(.00002, rx) * signed(sin(a), power), y, z + max(.00002, rz) * signed(cos(a), power)];
      warp?.(p, a, t, u);
      const vt = uv?.(p, a, t, u);
      return [transform ? transform(...p) : p, vt?.[0] ?? u, vt?.[1] ?? t, skin?.(p, a, t), tint?.(p, a, t)];
    });
  }
  ball(center, radii, opts, cols = 10, rows = 7, exponent = 1) {
    const { warp, skin, tint, transform } = opts;
    this.patch(cols, rows, { ...opts, closed: true, rounded: exponent < .71 }, (u, v) => {
      const a = (u - .5) * TAU, h = (v - .5) * PI;
      const f = signed(cos(h), exponent);
      const p = [center[0] + radii[0] * signed(sin(a), exponent) * f,
        center[1] + radii[1] * signed(sin(h), exponent),
        center[2] + radii[2] * signed(cos(a), exponent) * f];
      warp?.(p, a, v);
      return [transform ? transform(...p) : p, u, v, skin?.(p, a, v), tint?.(p, a, v)];
    });
  }
  tube(path, radius, opts, cols = 6, rows = path.length - 1) {
    const { skin, tint, transform } = opts;
    const section = path.map(p => [p[0], p[1], p[2], p[3] ?? radius]);
    let last = -1, cv;
    const d = new THREE.Vector3(), axis = new THREE.Vector3(0, 0, 1), side = new THREE.Vector3();
    this.patch(cols, rows, { ...opts, closed: true }, (u, t) => {
      if (t !== last) {
        cv = spline(section, t);
        const a = spline(section, t - .001), b = spline(section, t + .001);
        d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        if (abs(axis.dot(d)) > .995) axis.set(1, 0, 0);
        side.crossVectors(d, axis).normalize();
        axis.crossVectors(side, d).normalize();
        last = t;
      }
      const a = (u - .5) * TAU, rx = cv[3] * sin(a), rz = cv[3] * cos(a);
      const p = [cv[0] + side.x * rx + axis.x * rz,
        cv[1] + side.y * rx + axis.y * rz, cv[2] + side.z * rx + axis.z * rz];
      return [transform ? transform(...p) : p, u, t, skin?.(p, a, t), tint?.(p, a, t)];
    });
  }
  finish() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.ids, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4));
    geo.setIndex(this.tris);
    geo.computeVertexNormals();
    const normals = geo.attributes.normal;
    const v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i < this.weld.length; i += 2) {
      const a = this.weld[i], b = this.weld[i + 1];
      v.fromBufferAttribute(normals, a).add(w.fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, v.x, v.y, v.z);
      normals.setXYZ(b, v.x, v.y, v.z);
    }
    this.xyz = this.colors = this.uv = this.ids = this.weights = this.tris = this.weld = null;
    const maps = ensureSurfaces();
    maps.users++;
    const mat = new THREE.MeshStandardMaterial({
      map: maps.fabric, vertexColors: true, bumpMap: maps.surface, bumpScale: .00063,
      roughnessMap: maps.surface, metalnessMap: maps.surface, roughness: 1,
      metalness: maps.surface ? 1 : 0, side: THREE.DoubleSide,
    });
    const mesh = new THREE.SkinnedMesh(geo, mat);
    const rig = new THREE.Skeleton(this.bones);
    mesh.name = '缝合';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const lod = new THREE.LOD();
    lod.name = '轮廓';
    lod.addLevel(mesh, 0);
    this.root.add(lod);
    this.root.updateMatrixWorld(true);
    mesh.bind(rig);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.05, .1), 1.57);
    for (let level = 1; level <= 2; level++) {
      const other = new THREE.SkinnedMesh(reducedGeometry(geo, this.patches, level), mat);
      other.name = mesh.name + level;
      other.bind(rig, mesh.bindMatrix);
      other.castShadow = other.receiveShadow = true;
      other.boundingSphere = mesh.boundingSphere.clone();
      other.visible = false;
      lod.addLevel(other, level === 1 ? 5.25 : 10.75, .103);
    }
    this.patches = null;
    const advance = this.ghost ? ghostMotion(this) : investigatorMotion(this);
    const animate = (time, state = {}) => {
      advance(time, state);
    };
    const luminous = this.bright;
    let disposed = false;
    const row = this.ghost ? this.chapter - 1 : this.slot + 4;
    maps.shadows?.then(data => {
      if (!disposed) applyContactShadows(geo.attributes.color, data?.[row]);
    });
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      for (const { object } of lod.levels) object.geometry.dispose();
      mat.dispose();
      luminous?.forEach(m => { m.geometry.dispose(); m.material.dispose(); });
      rig.dispose();
      this.root.removeFromParent();
      releaseSurfaces();
    };
    animate(0, {});
    this.root.updateMatrixWorld(true);
    return {
      root: this.root, head: this.nodes.head, flashlight: this.lamp, mesh, lod,
      animate, dispose, ready: maps.ready,
    };
  }
}

function makeRig(f) {
  const ghost = f.ghost;
  const hip = ghost ? 1.067 : .904, knee = ghost ? .557 : .473;
  const shoulder = ghost ? 1.65 : 1.42, elbow = ghost ? 1.164 : 1.113;
  const wrist = ghost ? .711 : .833, armX = ghost ? .19 : .219;
  const headY = ghost ? 1.954 : 1.633, headZ = ghost ? .043 : .018;
  const legX = ghost ? .086 : .102;
  f.dim = { hip, knee, shoulder, elbow, wrist, armX, headY, headZ, legX };
  f.bone('pelvis', [0, hip, 0]);
  f.bone('spine', [0, hip + .102, 0], f.pelvis);
  f.bone('chest', [0, shoulder - .202, 0], f.spine);
  f.bone('neck', [0, shoulder + .025, 0], f.chest);
  f.bone('head', [0, headY - .054, headZ - .028], f.neck);
  if (ghost) f.bone('jaw', [0, headY - .022, headZ - .019], f.head);
  else f.bone('eyes', [0, headY + .0223, headZ + .074], f.head);
  for (const s of sides) {
    const k = sid(s);
    f.bone('thigh' + k, [legX * s, hip, 0], f.pelvis);
    f.bone('calf' + k, [legX * s, knee, .013], f['thigh' + k]);
    f.bone('foot' + k, [legX * s, .081, -.012], f['calf' + k]);
    f.bone('arm' + k, [armX * s, shoulder, 0], f.chest);
    f.bone('elbow' + k, [armX * s, elbow, -.015], f['arm' + k]);
    f.bone('hand' + k, [armX * s, wrist, 0], f['elbow' + k]);
    if (ghost) {
      f.bone('claw' + k, [armX * s, wrist - .114, 0], f['hand' + k]);
      f.bone('fringe' + k, [s * .012, headY + .079, headZ + .076], f.head);
      f.bone('hair' + k, [s * .084, headY + .032, headZ], f.head);
      f.bone('lock' + k, [s * .108, headY - .228, headZ + .095], f['hair' + k]);
    }
  }
  if (ghost) {
    f.bone('veil', [0, headY - .052, headZ - .102], f.head);
    for (const panel of ['Front', 'Back', 'R', 'L']) {
      f.bone('skirt' + panel, [0, hip, 0], f.pelvis);
    }
    f.bone('bell', [armX, wrist + .04, .035], f.elbowL);
  }
}

function makeHead(f) {
  const g = f.ghost, { headY: y, headZ: z } = f.dim;
  const sx = g ? .959 : [.95, .901, .977, .93][f.slot];
  const sy = g ? 1.044 : .969;
  const world = (x0, y0, z0) => [x0 * sx, y + y0 * sy, z + z0];
  const opts = { bone: f.head, transform: world };
  const profile = [
    [-.121, .002, .004, .059], [-.117, .023, .031, .048],
    [-.107, .044, .048, .032], [-.091, .063, .068, .011],
    [-.072, .075, .082, .000], [-.054, .08, .088, -.004],
    [-.037, .086, .092, -.006], [-.023, .089, .095, -.007],
    [-.012, .093, .098, -.009], [.003, .095, .099, -.010],
    [.019, .094, .097, -.011], [.035, .095, .100, -.012],
    [.055, .093, .102, -.014], [.081, .087, .099, -.014],
    [.105, .074, .085, -.016], [.127, .048, .059, -.018],
    [.138, .024, .029, -.019], [.141, .002, .002, -.019],
  ];
  const complexion = g ? 0xffffff : [0xffeee4, 0xfff8ed, 0xe0dece, 0xf8eeeb][f.slot];
  const mouthY = x => -.062 + .004 * (x / .043) ** 2 - .00081 * sin(x * 108);
  const mouthR = x => .0237 * sqrt(max(.001, 1 - (x / .043) ** 2));
  const socket = g ? .020 : .023;
  f.patch(g ? 96 : 52, g ? 74 : 42,
    { bone: f.head, tex: g ? 'visage' : 'face', closed: true },
    (u, v) => {
      const [hy, rx, rz, oz] = spline(profile, v);
      const theta = (u - .5) * TAU;
      const angle = .5 * (theta + theta ** 3 / (PI * PI));
      const x = sin(angle) * rx * (g ? 1 - .127 * gauss((hy + .079) / .039) : 1), ax = abs(x), front = smooth(.04, .7, cos(angle));
      const side = ax - (g ? .042 : .043);
      const ey = hy - socket - side * .13;
      const brow = hy - .043 + side * (g ? -.163 : .3) + side ** 2 * 8;
      const smile = hy - mouthY(x);
      const oral = Math.hypot(x / .043, smile / .0237);
      let relief = 0;
      // Supraorbital arch, recessed sockets, temporal fossa and high cheek.
      relief += .0076 * gauss(side / .031) * gauss(brow / .011);
      relief -= (g ? .024 : .014) * gauss(side / .026) * gauss(ey / .018);
      relief -= .006 * gauss((ax - .075) / .017) * gauss((hy - .031) / .027);
      relief += (g ? .0124 : .0087) * gauss((ax - .055) / .022) * gauss((hy + .009 - .37 * (ax - .057)) / .013);
      relief -= (g ? .017 : .003) * gauss((ax - .059) / .015) * gauss((hy + .039 - (ax - .06) * .51) / .02);
      // Nasal bridge, nostril wings, tip, columella and nasolabial groove.
      relief += .014 * gauss(x / .010) * gauss((hy - .004) / .032);
      relief += .019 * gauss(x / .0105) * gauss((hy + .0124) / .0086);
      relief += .0085 * gauss((ax - .0115) / .0061) * gauss((hy + .016) / .0054);
      relief += .004 * gauss(x / .0045) * gauss((hy + .02) / .004);
      relief -= .0042 * gauss((ax - .0105) / .0042) * gauss((hy + .021) / .0024);
      relief -= (g ? .007 : .003) * gauss((ax - .023 + (hy + .018) * .59) / .0034) * gauss((hy + .036) / .021);
      relief += .005 * gauss(x / .037) * gauss((hy + .05) / .024);
      relief += .006 * gauss(x / .029) * gauss((hy + .103) / .014);
      if (g) {
        relief -= .049 * smooth(1.05, .7, oral);
        relief += .0038 * gauss((oral - 1.08) / .13);
        relief += .00138 * gauss((hy - .021) / .024) * gauss((ax - .041) / .023) * sin(434 * ey);
        relief -= .0011 * gauss((hy - .05) / .027) * gauss((ax - .015) / .021) * sin(436 * (x + hy * .18));
        relief += .00085 * sin(255 * x + 88 * hy) * cos(422 * hy + x * 47);
      } else {
        const dy = hy + .048 - .0024 * (x / .034) ** 2 + .0018 * gauss(x / .006);
        relief += .0041 * gauss((dy + .004) / .004) * gauss(x / .024);
        relief += .003 * gauss((dy - .004) / .004) * gauss(x / .025);
        relief -= .0052 * gauss(dy / .0016) * gauss(x / .027);
        relief -= .0019 * gauss((hy + .062) / .004) * gauss(x / .018);
        relief -= .002 * gauss((hy + .034) / .007) * gauss(x / .0034);
      }
      const hz = oz + rz * cos(angle) + relief * front;
      const jaw = g ? smooth(-.041, -.082, hy - .004 * (x / .043) ** 2) * smooth(-.055, .061, hz + .034) : 0;
      const occl = .38 + .62 * smooth(-.058, .053, hz);
      const mouthAO = g ? 1 - .94 * smooth(1, .72, oral) : 1;
      return [world(x, hy, hz), .5 + x / .26, .5 + hy / .32,
        blend(f.head, f.jaw, jaw), shade(complexion, occl * mix(1, mouthAO, front))];
    });
  f.bright = [];
  for (const s of sides) {
    const x = (g ? .042 : .043) * s;
    if (g) {
      const lid = (u, v) => {
        const d = 2 * u - 1, arc = 1 - d * d;
        const z0 = .0572 + .0073 * arc - .0031 * (2 * v - 1) ** 2 - .0024 * s * d;
        return [x + .0173 * d, socket + s * d * .0023 + (.0153 * v - .0083) * arc, z0];
      };
      f.patch(15, 6, { bone: f.head, tex: 'visage' }, (u, v) => {
        const p = lid(u, v);
        return [world(...p), .5 + p[0] / .26, .5 + p[1] / .32, f.head, 0x40464a];
      });
      f.ball([x - s * .001, socket - .0005, .0644], [.0022, .0021, .00055],
        { ...opts, color: 0x434742 }, 10, 6);
      const light = new THREE.Mesh(new THREE.SphereGeometry(.00122, 8, 5),
        new THREE.MeshBasicMaterial({ color: 0xedf5e9, toneMapped: false }));
      light.position.set(sx * (x - s * .001), .054 + (socket - .0005) * sy, .0935);
      f.nodes.head.add(light);
      f.bright.push(light);
    } else {
      const eyes = { ...opts, bone: f.eyes };
      // Eyelid contour describes the visible wet sclera, no spherical toy eyes.
      const eyePos = (u, v) => {
        const d = (u - .5) * 2, arc = max(0, 1 - d * d);
        return [x + d * .0151, socket + d * .0014 * s + arc * (v * .0077 - .0035),
          .068 + .0065 * arc - d * s * .0057 - .0009 * (2 * v - 1) ** 2];
      };
      f.patch(13, 4, { bone: f.eyes, color: 0xb6a699 }, (u, v) => [world(...eyePos(u, v))]);
      for (const t of [0, 1]) {
        // Fold the eyelid into the orbital ridge; vary the lash line towards
        // both corners so that the eye still closes under the brow.
        const edge = [];
        for (let i = 0; i <= 13; i++) {
          const p = eyePos(i / 13, t);
          p.push((t ? .00105 : .00063) * (.42 + .58 * sin(PI * i / 13)));
          edge.push(p);
        }
        f.tube(edge, .001, { ...eyes, color: t ? 0x261915 : 0x975749 }, 5);
        if (t) f.patch(13, 5, { bone: f.eyes, tex: 'face' }, (u, v) => {
          const p = eyePos(u, t);
          p[0] += .0029 * (u - .5) * v;
          p[1] += (.0014 + .0038 * sin(PI * u)) * v;
          p[2] += .00045 * sin(v * PI) - .0087 * v * v;
          return [world(...p), .5 + p[0] / .26, .5 + p[1] / .32, f.eyes, shade(complexion, .82)];
        });
      }
      const pupil = [x - .0018 * s, socket - .0001, .0746];
      f.ball(pupil, [.0054, .00398, .0011], { ...eyes, color: 0x3e2a20 }, 10, 6);
      f.ball(add3(pupil, [0, 0, .0009]), [.0027, .003, .0007], { ...eyes, color: 0x100d0a }, 8, 5);
      f.ball(add3(pupil, [.0013, .0018, .0017]), [.0008, .0008, .00045], { ...eyes, color: 0xe1ded1 }, 6, 4);
    }
    f.ball([s * .0109, -.0215, .095], [.0039, .0015, .0018],
      { ...opts, color: g ? 0x211a19 : 0x48231a }, 8, 5);
    const earColor = g ? 0xa19385 : 0xb37958;
    f.ball([s * .092, .001, -.017], [.012, .026, .015],
      { ...opts, color: earColor }, 8, 7);
    f.tube([[s * .093, -.018, -.010], [s * .099, -.008, -.028], [s * .102, .016, -.029],
      [s * .101, .026, -.018], [s * .098, .021, -.007], [s * .098, .011, -.006]],
    .0038, { ...opts, color: earColor }, 5, 10);
    f.ball([s * .103, .005, -.017], [.0015, .011, .007], { ...opts, color: g ? 0x4b3432 : 0x794730 }, 7, 5);
  }
  if (!g) return;
  // Rounded lips and the recessed opening deform by the lateral jaw
  // weights. The dental arches themselves remain rigid.
  const lipDepth = x => .0902 - .0182 * (x / .043) ** 2 - .0049 * (x / .043) ** 4;
  f.patch(32, 14, { tex: 'throat' }, (u, v) => {
    const x = sin((u - .5) * PI) * .0429;
    const y0 = mouthY(x) + (2 * v - 1) * mouthR(x) * 1.036;
    const z0 = lipDepth(x) - .016 + .0006 * v - .018 * sin(v * PI) * sin(u * PI);
    return [world(x, y0, z0), .081 + .838 * u, .047 + .906 * v,
      blend(f.jaw, f.head, v), 0x806665];
  });
  f.patch(61, 8, { tex: 'visage', closed: true }, (u, t) => {
    const a = TAU * u, r = .874 + .304 * t;
    const x = .043 * sin(a) * r;
    const hy = mouthY(x) + .0237 * r * cos(a);
    const hz = lipDepth(x) - .0103 * (1 - t) + .0064 * sin(.96 * t * PI) +
      .001 * cos(a) + .0005 * sin(67 * a);
    return [world(x, hy, hz), .5 + x / .26, .5 + hy / .32,
      blend(f.head, f.jaw, smooth(-.041, -.082, hy - .004 * (x / .043) ** 2)), shade(0xf3eae9, .58 + .42 * t)];
  });
  for (const s of sides) {
    const bone = s > 0 ? f.head : f.jaw;
    const gum = [];
    for (let i = 0; i <= 22; i++) {
      const x = sin((i / 11 - 1) * 1.356) * .039;
      const hy = mouthY(x) + s * (mouthR(x) - .0043);
      gum.push([x, hy, lipDepth(x) - .0162 + .0008 * s, .0048 + .0011 * cos(i * 2.43)]);
    }
    f.tube(gum, .004, { ...opts, bone, tex: 'skin', color: 0x4e2c2c }, 6);
    for (let i = -5; i < 5; i++) {
      const index = abs(i + .5) - .5;
      const angle = (i + .5) * .232 + (f.rand() - .5) * .035;
      const x = .0373 * sin(angle);
      const ny = mouthY(x) + s * (mouthR(x) - .0009);
      const nz = lipDepth(x) - (s > 0 ? .0118 : .0148) - .004 * (x / .037) ** 2;
      const length = ([.0137, .0118, .0131, .0106, .0098][index] + (f.rand() - .5) * .0023) * (s > 0 ? 1 : .82);
      const width = [.00451, .00428, .00392, .00372, .00357][index] * (s > 0 ? 1 : .87);
      const tooth = orient([x, ny - .52 * length * s, nz], [.066 + f.rand() * .087, angle, (f.rand() - .5) * .154]);
      const enamel = (.66 + f.rand() * .22) * (s > 0 ? 1 : .59) * (1 - .127 * index);
      const relief = (i === 2 || i === -2) ? 1 : .24;
      f.ball([0, 0, 0], [width, length * .57, .00356], {
        bone,
        transform: (x, y, z) => world(...tooth(x, y, z)),
        warp(p, a, t) {
          p[0] *= .96 + .16 * cos(a);
          p[1] += s * relief * .00137 * abs(p[0] / width) ** 2;
          p[2] += .00028 * sin(a * 8) - .00098 * gauss((t - .036) / .18);
        },
        tint: (p, a, t) => {
          const tip = s > 0 ? 1 - t : t;
          const k = enamel * mix(.173, .791, smooth(.11, .68, tip)) * (.81 + .163 * cos(a));
          return shade(0xa6987f, k * (1 - .18 * gauss((abs(a) - 1.1) / .17)));
        },
      }, 9, 6, .653);
    }
  }
  f.ball([0, -.0791, .0638], [.028, .0093, .011], {
    ...opts, bone: f.jaw, tex: 'skin',
    warp(p, a, t) {
      p[1] -= .0032 * gauss(p[0] / .0034);
      p[2] += .0017 * sin(9 * a + t * 6);
    },
    tint: (p, a, t) => shade(0x482629, .19 + .36 * sin(PI * t)),
  }, 20, 8);
  // Shrivelled strands on either side of the mouth.
  for (const x of [-.0363, -.0331, .0317, .037, .0384]) {
    const a = mouthY(x) + mouthR(x);
    const b = mouthY(x) - mouthR(x);
    const z0 = lipDepth(x) - .005;
    f.tube([[x, b, z0, .00057], [x - .004 * Math.sign(x), (b + a) * .5, z0 - .008, .00018],
      [x + .0011, a, z0, .00063]], .00037, {
      ...opts, skin: (p, a, t) => blend(f.jaw, f.head, t), color: 0x615049,
    }, 4, 6);
  }

}

function makeNurseCap(f) {
  const { headY, headZ } = f.dim;
  const world = orient([.006, headY + .079, headZ - .005], [-.018, -.058, -.141]);
  const o = { bone: f.head, transform: world, tex: 'cotton' };
  const cream = 0xfbf7ed, stain = 0x592c29;
  f.loft([[-.023, .117, .118], [.007, .12, .119], [.043, .118, .111, 0, -.011],
    [.084, .111, .092, 0, -.018], [.097, .064, .062, 0, -.025], [.099, .002, .002, 0, -.034]],
  32, 12, {
    ...o, tex: 'gown', color: 0xebe4d8,
    uv: (p, a, t, u) => [.134 + u * .72, .276 + t * .116],
    warp(p, a, t) {
      const r = t * (1 - smooth(.88, 1, t));
      p[2] += .004 * sin(11 * a + t * 4) * r;
      p[1] += .0053 * cos(8 * a) * r;
    },
  });
  // Bent starch-folded nurse cap, off-centre faded stitch.
  const fold = (u, t, eps = 0) => {
    const k = u * 2 - 1;
    const theta = k * (1.74 + .16 * t);
    const w = sin(theta) * (.121 + .017 * t);
    return [w, -.017 + t * (.082 - .019 * k * k) - .013 * k * k + .003 * sin(11 * k),
      (.129 + t * .006 + eps) * cos(theta) - .009 * k * k + .002 * sin(k * 19) * t];
  };
  f.patch(44, 9, { ...o, tex: 'gown', color: cream }, (u, t) => {
    const p = fold(u, t);
    return [world(...p), .079 + u * .733, .304 + t * .116, f.head,
      shade(cream, mix(.46, 1, t) * (.94 + .082 * sin(37 * u) + .054 * sin(91 * u + 11 * t))
        * (1 - .39 * gauss((u - .285) / .113) * gauss((t - .45) / .26)))];
  });
  for (const t of [.035, .87, .96]) {
    const line = Array.from({ length: 27 }, (_, i) => fold(i / 26, t, .0008));
    f.tube(line, t === .87 ? .002 : .0014, { ...o, color: t === .87 ? stain : 0xa39b8f }, 5);
  }
  // The ward's broken-circle mark is hand-stitched on the folded brim.
  const seal = (x, y) => fold(.5 + x * .067, .431 + y * .211, .00161);
  const arc = Array.from({ length: 23 }, (_, i) => {
    const a = .42 + i / 22 * (TAU - .81);
    return seal(sin(a) + .029 * sin(a * 9), cos(a) + .022 * sin(a * 7));
  });
  f.tube(arc, .00158, { ...o, color: stain }, 5);
  for (const s of sides) {
    f.tube([seal(-.48, s * .481), seal(.078, 0), seal(.52, -s * .53)], .0019,
      { ...o, color: 0x632821 }, 5, 5);
  }
  f.tube([seal(-.061, 1.278), seal(-.054, .66), seal(-.025, .457)], .00194,
    { ...o, color: stain }, 5);
  for (const s of sides) {
    f.patch(8, 5, { ...o, tex: 'gown', color: 0xc3b7a8, reverse: s < 0 }, (u, t) => {
      const p = fold(s > 0 ? 1 : 0, t);
      const q = [s * (.074 + .004 * t), .021 + .019 * t, -.09 + .026 * t];
      return [world(mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u) - .012 * sin(u * PI)),
        .279 + .077 * u, .321 + .073 * t];
    });
  }
}

function makeHair(f) {
  const ghost = f.ghost;
  const { headY, headZ } = f.dim;
  const { rand } = f;
  const world = (x, y, z) => [x, headY + y, headZ + z];
  const black = ghost ? 0xd0cbc5 : [0xf0d5cf, 0xb8aeaa, 0xddd9cb, 0xd9c4b0][f.slot];
  const o = { bone: f.head, tex: 'hair', color: black };
  // Dense cap conceals the hair roots, textured along growth direction.
  const width = ghost ? .108 : .091;
  f.patch(48, 13, { ...o, closed: true }, (u, t) => {
    const a = (u - .5) * TAU;
    const hem = ghost ? -.047 + .121 * smooth(-.1, .94, cos(a)) : -.072 + .129 * smooth(-.38, .53, cos(a));
    const h = mix(hem + .007 * sin(a * 23), ghost ? .159 : .113, t);
    let radius = sqrt(max(.001, 1 - ((h - .019) / (ghost ? .141 : .134)) ** 2));
    if (ghost) radius *= .83 + .17 * smooth(-.051, .072, h);
    else radius *= 1 - .31 * smooth(.035, .11, h);
    return [world(width * radius * sin(a), h, -.016 + (ghost ? .123 : .111) * radius * cos(a)), u, t];
  });
  // A few flat tubular locks form the silhouette. Finer oval strands
  // catch rim lighting separately, without alpha-sorting artefacts.
  function lock(path, bone, w, start, end, rows, cols, color) {
    let last = -1, section;
    const t0 = rand() * .38;
    const t1 = t0 + min(.62, w * 31 + .072);
    const lastLevel = w < .00067 ? 0 : w < .00163 ? 1 : 2;
    f.patch(cols, rows, { ...o, closed: true, reverse: true, lastLevel }, (u, v) => {
      const t = ghost ? v * (.81 + .19 * v) + .012 * sin(v * PI) * sin(63 * t0 + v * 6) : v;
      if (t !== last) {
        section = spline(path, t);
        last = t;
      }
      const [x, y, z, scale = 1] = section;
      const phi = (u - .5) * TAU;
      const wind = mix(start, end, t) + sin(2 * PI * t + x * 23) * .24;
      const radius = w * max(.004, scale) * mix(1, .031, smooth(.68, 1, t));
      const x0 = radius * sin(phi), z0 = radius * cos(phi) * .237;
      const role = f.chapter || 1;
      const len = [0,1,.51,.32,.73][role];
      const short = y < .027 ? .027+(y-.027)*len : y;
      let depth = z;
      if (role>=2 && z>0) depth-=smooth(.07,-.04,y)*[0,0,.057,.07,.039][role];
      const pos = world(x + x0 * cos(wind) + z0 * sin(wind),short,depth - x0 * sin(wind) + z0 * cos(wind));
      return [pos, mix(t0, t1, u), 1 - t, typeof bone === 'function' ? bone(pos, t) : bone,
        shade(color, .57 + .43 * (1 - smooth(.41, .88, t)))];
    });
  }
  if (!ghost) {
    for (let i = 0; i < 39; i++) {
      const a = TAU * (i / 39 + .002 * rand());
      const x = sin(a), z = cos(a);
      const h = -.059 + .118 * smooth(-.31, .46, z) + .016 * rand();
      const r = .082 + .008 * rand();
      lock([[-.015, .111 + .008 * rand(), -.014], [x * .055, .097, z * .044],
        [x * r * .96, h + .037, z * r - .008], [x * r, h - .014 * rand(), z * r - .01]],
      f.head, .007 + .011 * rand(), a, a + .48, 6, 4, shade(black, .68 + .8 * rand()));
    }
    return;
  }
  for (let i = 0; i < 68; i++) {
    const a = 1.38 + (TAU - 2.76) * (i + .1 * rand()) / 67;
    const x = sin(a), z = cos(a);
    const len = .536 + rand() * .309;
    const end = .043 * sin(13 * a) + .017 * rand();
    const k = x < 0 ? -1 : 1;
    const swing = s => {
      const b = abs(a - PI) < 1.45 ? f.veil : f['hair' + sid(k)];
      return blend(f.head, b, smooth(headY + .028, headY - .194, s[1]));
    };
    const spread = .115 + rand() * .017;
    const depth = -.223 + .057 * z;
    lock([[x * .037, .133, z * .042 - .014], [x * .096, .078, z * .102 - .022],
      [x * .104, -.061, z * .118 - .022], [x * spread, -.192, z * .146 - .119],
      [x * (spread + .013), -.31, depth * .89], [x * (spread + end * .57), -.43, depth],
      [x * (.098 + end), -len, depth + .049 * cos(7 * a)]],
    swing, i % 4 === 0 ? .0016 : .009 + .015 * rand(), a, a + .52 * rand(), 16, 4, shade(black, .48 + 1.09 * rand()));
  }
  for (const s of sides) {
    const k = sid(s);
    const bone = (p, t) => {
      if (t < .55) return blend(f.head, f['hair' + k], smooth(.12, .49, t));
      return blend(f['hair' + k], f['lock' + k], smooth(.55, .92, t));
    };
    for (let i = 0; i < 31; i++) {
      const front = i / 30;
      const x = s * (.107 - .036 * front ** 2);
      const start = -.015 + .021 * rand();
      const gap = .048 * rand();
      const drop = .419 + rand() * .298;
      const dz = front * .104 + .014 * rand();
      const tip = s * (.052 + rand() * .095);
      const path = [[start, .129, .056], [x * .64, .088, .039 + dz * .45],
        [x * .93, .032, .016 + dz * .78], [x, -.104, .009 + dz],
        [x * 1.12, -.213, .062 + .071 * front + gap], [s * (.147 - gap), -.32, .086 + .052 * front + gap],
        [tip, -drop, .054 + .047 * front + .041 * rand()]];
      lock(path, bone, i % 3 === 1 ? .00138 : .0047 + .0103 * rand(), s * .84, s * (.39 + rand()), 22, 5,
        shade(black, .59 + .97 * rand()));
    }
  }
  if(f.chapter===2||f.chapter===3)return;
  // Fine strands break the silhouette and register inch-wide movement.
  for (let i = 0; i < 58; i++) {
    const s = i % 2 ? 1 : -1, k = sid(s);
    const x = s * (.089 + .031 * rand());
    const spread = s * (.02 + .064 * rand());
    const z = .029 + rand() * .082;
    const path = [[x * .71, .098, .045], [x, .022, z * .69],
      [x + .39 * spread, -.116, z], [x + spread, -.24, .096 + z * .63],
      [x + spread * .61, -.33, .136 + z * .44], [x + spread * .97, -.356 - .288 * rand(), .085 + z * .53]];
    const b = (p,t) => t < .55 ? blend(f.head, f['hair' + k], smooth(.12, .49, t)) : blend(f['hair' + k], f['lock' + k], smooth(.55, .92, t));
    lock(path, b, .00032 + .00086 * rand(), 0, .9 * s, 12, 4, shade(black, .83 + rand()));
  }
  // Unbalanced wet fringe. One eye is only sometimes visible in motion.
  for (let i = 0; i < 27; i++) {
    const k = i / 26;
    const lateral = mix(-.078, .004, k);
    const x = k * .024 - .076;
    const side = i % 4 === 1 ? .019 : -.01;
    const path = [[-.022 + .02 * k, .101, .053],
      [lateral * .62, .078, .092 - .186 * abs(lateral)], [lateral, .021 + .009 * rand(), .089 + .018 * k],
      [x + .018 * k, -.043, .083 + .022 * k], [x + side, -.136, .089 + .033 * k],
      [x - .022 + side, -.179 - rand() * .21, .114 + .061 * k]];
    const b = (p, t) => blend(f.head, f.fringeR, smooth(.108, .402, t));
    lock(path, b, i % 5 === 0 ? .0036 : .00051 + .00092 * rand(), .16, rand() * 1.25, 12, 4, shade(black, .75 + rand()));
  }
  // Loose forelocks hang over the eyes until the head snaps forward.
  for (const s of sides) {
    const k = sid(s);
    for (let i = 0; i < 28; i++) {
      const t = i / 27;
      const centre = s * (.003 + .061 * t);
      const side = s * (.006 + .043 * t + .029 * rand());
      const shift = s * (.013 + .031 * rand()) * t;
      const end = -.283 - .31 * rand();
      const path = [
        [centre * .47, .117, .052], [centre * .57, .076, .089 - .013 * t],
        [centre, .018 + .006 * sin(13 * t), .109 - .019 * t], [centre - shift * .27, -.022, .134 - .03 * t],
        [side, -.102, .131 - .019 * t], [side + shift * .48, -.204, .133],
        [side + shift, -.27, .138 + .022 * t], [side + shift * 1.41, end, .108 + .044 * t],
      ];
      const b = (p, u) => blend(f.head, f['fringe' + k], smooth(.142, .366, u));
      const w = i % 7 === 3 ? .00398 : i % 4 === 0 ? .00216 : .00043 + .00086 * rand();
      lock(path, b, w, .063, s * rand() * .711, 26, 4, shade(black, .52 + .84 * rand()));
    }
  }
  if(f.chapter===4)return;
  // A few wet flyaways stick to the face even while the heavier locks lift.
  for (let i = 0; i < 14; i++) {
    const x = (i % 3 ? -1 : 1) * (.011 + .056 * rand());
    const offset = (rand() - .5) * .029;
    const lengths = [
      [x * .61, .112, .057], [x * .77, .069, .096 - .136 * abs(x)],
      [x, .022, .099 - .161 * abs(x)],
      [x + offset, -.012, .126 - abs(x) * .397],
      [x + offset * .38, -.068, .108 - abs(x) * .28],
      [x + offset * 1.313, -.146, .086],
      [x + offset * 1.71, -.188 - .121 * rand(), .069 + .064 * rand()],
    ];
    const k = x < 0 ? 'R' : 'L';
    const bind = (p, t) => blend(f.head, f['fringe' + k], smooth(.331, .876, t) * .62);
    lock(lengths, bind, .00028 + .00027 * rand(), 0, .47 * sin(i), 21, 4, shade(black, .63 + .73 * rand()));
  }
}

function bodyWeights(f, p) {
  const y = p[1], { hip, shoulder } = f.dim;
  return y < shoulder - .263
    ? blend(f.pelvis, f.spine, smooth(hip + .05, hip + .201, y))
    : blend(f.spine, f.chest, smooth(shoulder - .263, shoulder - .142, y));
}
// Front and rear panels follow the swept outline of BOTH legs. Binding
// a skirt directly to moving shins would pull opposite sides through it.
function skirtWeights(f, p) {
  const { hip, knee } = f.dim;
  const [x, y, z] = p;
  if (y >= hip) return bodyWeights(f, p);
  const fall = saturate((hip - y) / (hip - knee - .086));
  const lower = fall * (.715 + .285 * fall * (3 - 2 * fall));
  const front = smooth(-.102, .112, z);
  const side = smooth(.129, .218, abs(x)) * smooth(.177, .061, abs(z));
  return [
    f.pelvis, 1 - lower,
    f.skirtFront, lower * (1 - side) * front,
    f.skirtBack, lower * (1 - side) * (1 - front),
    x < 0 ? f.skirtR : f.skirtL, lower * side,
  ];
}
function drape(f, t, cycle, run, swing) {
  const { hip, knee } = f.dim, n = f.nodes;
  let front = 0, back = 0;
  for (const s of sides) {
    const k = sid(s);
    const a = n['thigh' + k].rotation.x;
    const b = n['calf' + k].rotation.x + a;
    const kneeZ = -(hip - knee) * sin(a) + .013 * cos(a);
    const heelZ = kneeZ - (knee - .081) * sin(b) - .025 * cos(b);
    front = max(front, kneeZ - .051, heelZ - .093);
    back = min(back, kneeZ + .068, heelZ + .052);
    const reach = .53 * kneeZ + .417 * heelZ;
    n['skirt' + k].position.set(s * (.016 * run + .009 * sin(t * 3 + s)), .29 * reach * reach,
      reach * .738 + .013 * sin(t * 2.853 + s));
  }
  const billow = .017 * sin(t * 2.38);
  n.skirtFront.position.set(-.021 * swing, .467 * front * front,
    .765 * front + .009 * cycle + billow);
  n.skirtBack.position.set(.024 * swing, .248 * back * back,
    .56 * back - .029 * run - billow);
}
function neck(f) {
  const g = f.ghost, { shoulder: y, headY, headZ } = f.dim;
  const r = g ? .043 : .059;
  const height = headY - y;
  const weights = (p, a, t) => t < .45
    ? blend(f.chest, f.neck, smooth(.04, .45, t))
    : blend(f.neck, f.head, smooth(.53, .89, t));
  f.loft([[y - .046, .116, .092], [y + .029, .083, .073],
    [y + height * .29, r + .006, r + .006, 0, headZ * .27],
    [y + height * .53, r, r, .002, headZ * .52],
    [headY - .079, r + .006, r + .001, 0, headZ * .36],
    [headY - .047, r - .005, r - .012, 0, headZ * .28]],
  g ? 32 : 18, g ? 18 : 9, {
    tex: 'skin', skin: weights,
    warp(p, a, t) {
      p[2] += gauss(a / .42) * gauss((t - .548) / .074) * .007;
      p[2] += .004 * gauss((abs(a) - (.12 + t * 1.41)) / .21) * (.7 + t * .3);
      p[2] += .0027 * sin(74 * t) * gauss(a / .28);
    },
    tint(p, a, t) {
      const cast = mix(.85, .30, smooth(.42, .89, t)) * mix(.69, 1, smooth(.08, .43, t));
      return shade(g ? 0xe9e5df : 0xefa77c, cast);
    },
  });
  if (!g) return;
  for (let i = 0; i < 3; i++) {
    const path = [];
    for (let j = 0; j <= 27; j++) {
      const a = TAU * j / 27;
      path.push([.051 * sin(a), y + .111 + .008 * sin(a + i * 2.4) + .006 * i, .014 + .056 * cos(a)]);
    }
    f.tube(path, .0021 + .0006 * i, { skin: p => weights(p, 0, (p[1] - y + .046) / (.046 + height - .047)), tex: 'cotton', color: 0x5c211c }, 5);
  }
}

function nurseUniform(f) {
  const profile = [
    [.277, .234, .234, -.006, -.031], [.398, .229, .219, -.004, -.023],
    [.522, .238, .221, -.001, -.012], [.666, .218, .191, .004, .001],
    [.815, .199, .156, 0, .003], [.963, .19, .141, 0, 0],
    [1.075, .184, .124, 0, -.004], [1.172, .155, .105, 0, 0],
    [1.212, .133, .089, 0, .002], [1.251, .129, .085, 0, .002],
    [1.276, .137, .09, 0, 0], [1.313, .135, .091, 0, 0],
    [1.394, .15, .102, 0, -.006], [1.477, .165, .117, 0, -.004],
    [1.551, .161, .117, 0, -.005], [1.61, .181, .106, 0, -.011],
    [1.651, .196, .089, 0, -.013], [1.682, .186, .079, 0, -.012],
    [1.705, .135, .069, 0, -.009], [1.722, .076, .059, 0, -.006],
  ];
  const fold = (p, a, t, offset = 0) => {
    const y = p[1];
    const skirt = smooth(1.27, .482, y);
    const waist = gauss((y - 1.281) / .107);
    const axis = a + sin(y * 10 + a * 6) * .029;
    const plait = sin(axis * 13 + y * 1.58) + .46 * sin(21 * axis - y * 1.7) + .36 * sin(7 * axis + 2 * y);
    const ridges = sin(a * 8 + y * 20) * sin(a * 5 - y * 24);
    const wrinkle = sin(a * 7 + sin(a * 4) * .66 + 84 * y) + sin(5 * a - 101 * y) * .46;
    const rag = .038 * sin(5 * a + 1) + .019 * cos(11 * a) + .025 * sin(27 * a) + .023 * sin(39 * a)
      + .109 * gauss((a - .58) / .142) + .147 * gauss((a + 1.01) / .12);
    const gap = offset + (.0019 + skirt * .011) * plait + .0046 * ridges + waist * .0044 * wrinkle;
    p[0] += sin(a) * gap;
    p[1] += rag * smooth(.59, .345, y);
    p[2] += cos(a) * gap;
    p[2] += .013 * gauss((abs(a) - .42) / .24) * gauss((y - 1.51) / .067);
    return p;
  };
  const fabricColor = (p, a, t) => {
    const y = p[1];
    const shadow = 1 - .36 * gauss((y - 1.233) / .029) - .29 * gauss((y - 1.699) / .076)
      - .39 * gauss((abs(a) - 1.52) / .36) * gauss((y - 1.531) / .213);
    const hem = .33 + .67 * smooth(.27, .87, y);
    return shade(0xe1e1df, shadow * hem * (.95 + .052 * sin(a * 13 + y * 1.58)));
  };
  f.loft(profile, 88, 49, {
    tex: 'gown', skin: p => skirtWeights(f, p), warp: (p, a, t) => fold(p, a, t), tint: fabricColor,
  });
  f.loft([[1.681, .103, .089], [1.708, .089, .075], [1.733, .073, .068],
    [1.738, .059, .061], [1.736, .042, .044]],
  24, 7, { bone: f.chest, tex: 'gown', uv: (p, a, t, u) => [.33 + .4 * u, .84 + .094 * t] });
  // Garment-space anchors keep raised seams, flaps and closures on the same fold.
  const surface = (a, h, eps = .0028) => {
    let j = 0;
    while (j + 2 < profile.length && profile[j + 1][0] <= h) j++;
    const alpha = saturate((h - profile[j][0]) / (profile[j + 1][0] - profile[j][0]));
    const [, rx, rz, x, z] = spline(profile, (j + alpha) / (profile.length - 1));
    return fold([x + rx * sin(a), h, z + rz * cos(a)], a, (h - .357) / 1.365, eps);
  };
  const seam = { tex: 'cotton', color: 0x9b8a6e, skin: p => skirtWeights(f, p) };
  for (const a of [-1.51, 1.55, PI, -.025, .123]) {
    const center = abs(a) < .2;
    const h0 = center ? .886 : .374, h1 = center ? 1.644 : 1.634;
    const path = Array.from({ length: 37 }, (_, i) => surface(a + .022 * sin(i * .27), mix(h0, h1, i / 36)));
    f.tube(path, center ? .0024 : .0019, seam, 4);
  }
  // Raised button placket and bone buttons.
  f.patch(4, 26, { tex: 'cotton' }, (u, t) => {
    const p = surface(mix(-.035, .129, u), mix(.884, 1.647, t), .0043);
    return [p, u, t, skirtWeights(f, p), shade(0xafa798, .61 + t * .21)];
  });
  for (let i = 0; i < 9; i++) {
    const h = 1.622 - .0885 * i;
    if (i === 6) continue;
    const p = surface(.048, h, .009);
    f.ball(p, [.0094, .0094, .0042], { tex: 'brass', color: 0xc6b9a5, bone: skirtWeights(f, p) }, 9, 5);
    const slot = add3(p, [0, 0, .0039]);
    f.ball(slot, [.0046, .0014, .0008], { color: 0x443229, bone: skirtWeights(f, p) }, 6, 4);
  }
  for (const s of sides) {
    const points = [
      [s * .069, 1.708, .045], [s * .119, 1.675, .064],
      [s * .105, 1.629, .095], [s * .068, 1.594, .126], [s * .005, 1.658, .097],
    ];
    const lapel = (u, t) => {
      const a = spline(points, u);
      const b = [s * .008 + s * .019 * (1 - u), 1.728 - .07 * u, .063 + .042 * u];
      return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t) + .011 * sin(t * PI)];
    };
    f.patch(15, 5, { tex: 'gown', bone: f.chest, color: 0xd5d2c8, reverse: s < 0 }, (u, t) => [lapel(u, t), .397 + u * .214, .718 + t * .17]);
    f.tube(points, .0037, { tex: 'cotton', bone: f.chest, color: 0xb8b1a7 }, 5, 15);
  }
  // Folded insert under the V of the lapels.
  f.patch(8, 8, { tex: 'gown', bone: f.chest, color: 0xcac7bd }, (u, v) => {
    const x = (u - .5) * (.061 + v * .047);
    const h = 1.622 + .093 * v;
    const p = [x, h, .107 - .037 * v - .009 * (u * 2 - 1) ** 2];
    return [p, .442 + .056 * u, .798 + .12 * v];
  });
  // Chest pocket with oxidised badge and machine-stamped number.
  f.patch(10, 5, { tex: 'gown', bone: f.chest }, (u, t) => {
    const a = .29 + .575 * u, h = mix(1.438 + .021 * abs(u * 2 - 1), 1.548 - .011 * u, t);
    return [surface(a, h, .012), .541 + .093 * u, .714 + .112 * t];
  });
  const badge = (u, v) => surface(.325 + .513 * u, 1.508 - .012 * u + .035 * v, .017);
  f.patch(9, 3, { tex: 'tag', bone: f.chest }, (u, t) => [badge(u, t), u, .48 + t * .52]);
  for (const u of [.05, .957]) f.ball(add3(badge(u, .85), [.001, 0, .001]), [.0021, .0021, .0021], { tex: 'brass', bone: f.chest }, 6, 4);
  // Drawn-in waist, buckled belt, frayed knot and streamers at the back.
  f.loft([[1.223, .144, .099], [1.228, .147, .102], [1.252, .144, .099], [1.273, .145, .099], [1.277, .14, .094]],
    35, 5, {
      tex: 'cotton', color: 0xaba498, bone: f.spine,
      warp(p, a) { p[1] += .005 * sin(2 * a); },
    });
  const buckle = { tex: 'brass', bone: f.spine };
  f.tube([[-.036, 1.271, .1], [.033, 1.271, .1], [.032, 1.228, .1],
    [-.034, 1.229, .1], [-.036, 1.271, .1]], .0033, buckle, 6, 4);
  f.tube([[-.034, 1.25, .101], [.009, 1.25, .103]], .003, buckle, 6, 1);
  f.ball([.028, 1.245, -.106], [.046, .032, .037], { bone: f.spine, tex: 'cotton', color: 0xae996d });
  for (const s of sides) {
    const path = [[.02, 1.248, -.129], [.031 + .037 * s, 1.196, -.131],
      [.028 + .053 * s, 1.041, -.169], [.035 + .069 * s, .933, -.154], [.075 + .056 * s, .741 + s * .039, -.196]];
    f.patch(4, 13, { tex: 'cotton', reverse: true }, (u, t) => {
      const p = spline(path, t);
      p[0] += .025 * (u * 2 - 1);
      p[2] -= .008 * sin(t * 21 + u * 3);
      return [p, u, t, skirtWeights(f, p), shade(0xbda583, 1 - .47 * t)];
    });
  }
  // Torn hem, folded strips and loose stitches.
  for (let i = 0; i < 41; i++) {
    const a = (f.rand() - .5) * TAU;
    const base = surface(a, .298, .0008);
    const drop = .018 + f.rand() ** 2 * .095;
    const width = .0013 + f.rand() ** 3 * .017;
    const tint = shade(0x614934, .48 + f.rand() * .34);
    f.patch(2, 4, { tex: 'cotton' }, (u, t) => {
      const dx = (u * 2 - 1) * width * (.1 + t * .91);
      const p = [base[0] + dx * cos(a) + .011 * sin(a * 6) * (1 - t),
        base[1] - (1 - t) * drop, base[2] - dx * sin(a) + .009 * sin(7 * t - a) * (1 - t)];
      return [p, u, t, skirtWeights(f, base), tint];
    });
  }
}

function limbWeights(f, k, y) {
  const { wrist, elbow, shoulder } = f.dim;
  if (y > shoulder - .081) return blend(f['arm' + k], f.chest, smooth(shoulder - .073, shoulder + .09, y) * .34);
  if (y > elbow - .141) return blend(f['arm' + k], f['elbow' + k], smooth(elbow + .081, elbow - .08, y));
  return blend(f['elbow' + k], f['hand' + k], smooth(wrist + .043, wrist - .036, y));
}

function nurseArms(f, s) {
  const { shoulder, elbow, wrist, armX } = f.dim;
  const k = sid(s);
  const x = armX * s;
  const skin = p => p[1] < wrist - .04
    ? blend(f['hand' + k], f['claw' + k], smooth(wrist - .089, wrist - .146, p[1]))
    : limbWeights(f, k, p[1]);
  const arm = { skin, tex: 'skin' };
  const profile = [
    [wrist - .132, .006, .036, x, -.006], [wrist - .117, .019, .052, x, -.003],
    [wrist - .099, .022, .054, x, .002], [wrist - .062, .023, .048, x, .005],
    [wrist - .033, .026, .042, x, .004], [wrist, .024, .032, x, -.001], [wrist + .046, .027, .032, x, -.002],
    [wrist + .126, .023, .026, x - .002 * s, -.003], [wrist + .213, .029, .033, x, -.006],
    [wrist + .316, .036, .041, x + .004 * s, -.011], [elbow - .088, .04, .043, x + .003 * s, -.013],
    [elbow - .034, .031, .038, x + .003 * s, -.017], [elbow, .035, .041, x + .002 * s, -.021],
    [elbow + .034, .034, .035, x, -.015], [elbow + .126, .03, .037, x, -.009],
    [elbow + .21, .037, .048, x, -.009], [elbow + .315, .046, .052, x, -.002],
    [shoulder - .077, .055, .062, x, 0], [shoulder, .055, .068, x - .005 * s, 0],
    [shoulder + .031, .021, .032, x - .009 * s, 0],
  ];
  f.loft(profile, 19, 39, {
    ...arm,
    warp(p, a, t) {
      const palm = gauss((p[1] - wrist + .064) / .061);
      const tendon = .002 * sin(6 * a + 1.4 * t + sin(t * 14) * .25) + .00076 * sin(a * 11)
        + .0011 * palm * sin(15 * a);
      p[0] += sin(a) * tendon + s * .003 * gauss((p[1] - wrist - .006) / .016) * cos(a);
      p[1] += (.009 * cos(a) ** 2 - .004 * cos(a)) * (1 - smooth(.018, .071, t));
      p[2] += cos(a) * tendon;
    },
    uv: (p, a, t, u) => [s < 0 ? 1 - u : u, .08 + .89 * t],
    tint: (p, a, t) => shade(0xc8c7c9, .81 + .1 * cos(a) - .26 * gauss((t - .821) / .056)
      - .22 * gauss((p[1] - wrist - .043) / .024) + .095 * (1 - smooth(.014, .128, t))),
  });
  const hem = shoulder - .218;
  const sleeveStart=f.colors.length;
  f.loft([[hem, .063, .064, x, 0], [hem + .028, .065, .069, x, -.004], [hem + .073, .07, .082, x, -.009],
    [shoulder - .061, .074, .092, x, -.008], [shoulder + .002, .069, .084, x - .009 * s, -.011],
    [shoulder + .044, .047, .066, x - .021 * s, -.013], [shoulder + .052, .003, .005, x - .026 * s, -.015]],
  21, 13, {
    tex: 'gown', skin,
    uv: (p, a, t, u) => [u * .34 + (s > 0 ? .5 : .08), .33 + t * .27],
    warp(p, a, t) {
      const wrinkle = .0056 * sin(7 * a + t * 3) + .002 * cos(13 * a - t * 7);
      p[0] += sin(a) * wrinkle;
      p[2] += cos(a) * wrinkle;
      p[1] += .009 * cos(a * 3) * (1 - t);
    },
  });
  for (const j of [0, 1]) {
    const y = hem + j * .026;
    f.loft([[y - .004, .069, .069, x], [y + .003, .071, .071, x], [y + .016, .07, .072, x]],
      20, 3, {
        tex: 'cotton', skin, color: j ? 0x9b9385 : 0xafa998,
        warp(p, a) { p[1] += .009 * cos(3 * a); },
      });
  }
  if(f.chapter>1)shiftColors(f,sleeveStart,f.colors.length,[null,null,[.13,.25,.194],[.182,.045,.055],[.082,.113,.157]][f.chapter],.04);
  if (s < 0) return;
  // A braided call-cord and a single small tarnished bell.
  for (let j = 0; j < 5; j++) {
    const path = [];
    for (let i = 0; i <= 19; i++) {
      const a = TAU * i / 19;
      path.push([x + .029 * sin(a), wrist + .03 + .0056 * j + .006 * sin(2 * a + j * 3), -.001 + .035 * cos(a)]);
    }
    f.tube(path, .0034, { tex: 'cotton', bone: f.elbowL, color: j === 0 ? 0x9e3e2a : 0x90201b }, 5);
  }
  f.tube([[x, wrist + .04, .035], [x + .014, wrist + .011, .048],
    [x + .013, wrist - .036, .059]], .0027, { tex: 'cotton', bone: f.bell, color: 0x92211c }, 5, 7);
  const bell = { bone: f.bell, tex: 'brass' };
  const y0 = wrist - .043;
  f.loft([[y0 - .044, .022, .022], [y0 - .041, .027, .027], [y0 - .034, .023, .023],
    [y0 - .021, .017, .017], [y0 - .008, .015, .015], [y0, .011, .011], [y0 + .004, .002, .002]],
  17, 9, { ...bell, transform: (u, v, w) => [x + .013 + u, v, .059 + w] });
  f.ball([x + .013, y0 + .005, .059], [.006, .007, .006], bell, 8, 5);
  f.ball([x + .013, y0 - .044, .059], [.008, .009, .008], bell, 8, 5);
}

function claws(f, s) {
  const { wrist: y, armX } = f.dim, x = s * armX, k = sid(s);
  const hand = f['hand' + k], finger = f['claw' + k];
  const weights = p => blend(hand, finger, smooth(y - .089, y - .146, p[1]));
  const skin = { skin: weights, tex: 'skin', color: 0xa9a69e };
  // Raised thenar and hypothenar pads leave the middle of the palm hollow.
  f.ball([x - s * .014, y - .053, .019], [.016, .043, .023],
    { ...skin, color: 0xada79f }, 10, 7);
  f.ball([x - s * .011, y - .064, -.025], [.014, .035, .019],
    { ...skin, color: 0x9f9b91 }, 9, 6);
  for (let j = 0; j < 4; j++) {
    const z = (.5 - j / 3) * .079;
    const l = [.178, .201, .191, .159][j] * (.95 + .087 * f.rand());
    const spread = z * (.486 + .46 * f.rand());
    const curl = .042 + .032 * f.rand();
    const height = y - .116 + .012 * (j === 3);
    f.ball([x, height + .008, z], [.017, .028, .0143],
      { ...skin, color: 0xaaa298 }, 9, 6);
    const curve = [
      [x, height + .019, z, .014], [x + .004 * s, height - .006, z, .014],
      [x + s * .013, height - l * .24, z + .385 * spread, .009],
      [x + s * .011, height - l * .41, z + .62 * spread, .012],
      [x - s * curl * .19, height - l * .58, z + .89 * spread, .0078],
      [x - s * curl * .53, height - l * .72, z + spread, .009],
      [x - s * curl, height - l * .874, z + spread * .91, .0061],
      [x - s * curl * 1.09, height - l * .89, z + spread * .88, .001],
    ];
    const tint = (p, a, t) => shade(0xc1bcb5, (.76 + .17 * smooth(.036, .298, t))
      * mix(.93, .11, smooth(.41, .96, t)));
    f.tube(curve, .009, { ...skin, tint }, 9, 16);
    const tendons = [[x + s * .023, y + .038, .36 * z], [x + s * .025, y - .039, z * .61],
      [x + s * .024, height + .019, z], [x + s * .012, height - .003, z]];
    f.tube(tendons, .0024, { ...skin, color: 0x93938b }, 4, 6);
    const nail = [
      [curve[5][0] + s * .006, curve[5][1], curve[5][2], .0041],
      [curve[6][0] + s * .003, curve[6][1] - .003, curve[6][2], .0054],
      [x - s * (curl + .027), height - .938 * l, z + spread * .75, .0027],
      [x - s * (curl + .049), height - l * .918, z + spread * .57, .00017],
    ];
    f.tube(nail, .004, { bone: finger, color: 0x221819 }, 5, 6);
  }
  const thumb = [[x, y - .044, .031, .023], [x - .011 * s, y - .065, .058, .018],
    [x - .031 * s, y - .082, .081, .014], [x - .064 * s, y - .116, .094, .009],
    [x - .084 * s, y - .146, .078, .007], [x - .089 * s, y - .148, .074, .001]];
  f.tube(thumb, .009, skin, 7, 9);
  f.tube([[x - .068 * s, y - .12, .099, .005], [x - .082 * s, y - .146, .086, .004],
    [x - .101 * s, y - .166, .058, .0002]], .004, { bone: finger, color: 0x261d1c }, 5, 5);
}

function legSkin(f, k, y) {
  const { knee } = f.dim;
  if (y < .237) return blend(f['foot' + k], f['calf' + k], smooth(.048, .142, y));
  return blend(f['calf' + k], f['thigh' + k], smooth(knee - .092, knee + .096, y));
}
function bareFoot(f, s) {
  const { legX, knee } = f.dim, x = legX * s, k = sid(s);
  const skin = p => legSkin(f, k, p[1]);
  f.loft([[.048, .033, .046, x, -.015], [.082, .035, .045, x, -.012],
    [.106, .037, .045, x, -.005], [.157, .03, .036, x, -.001],
    [.247, .036, .042, x + s * .002, -.006], [.358, .052, .064, x + s * .005, -.008],
    [.418, .054, .061, x + s * .004, -.009], [knee - .078, .046, .051, x, .001],
    [knee - .046, .04, .037, x, .008], [knee - .016, .026, .022, x, .012],
    [knee, .0001, .0001, x, .013]],
  14, 18, {
    tex: 'skin', skin,
    tint: (p, a, t) => shade(0xb0a695, (.36 + .51 * smooth(.07, .27, p[1])) * (1 - .76 * smooth(.28, .511, p[1]))),
  });
  const barefoot = { tex: 'skin', bone: f['foot' + k], color: 0x928370 };
  f.loft([[.005, .042, .096, x, .047], [.014, .045, .109, x, .049],
    [.039, .05, .112, x, .05], [.058, .046, .099, x, .042],
    [.077, .039, .065, x, .011], [.103, .031, .04, x, -.005]],
  18, 10, {
    ...barefoot,
    warp(p, a, t) {
      p[0] -= s * .008 * cos(a);
      p[1] += gauss((a + s * 1.52) / .52) * .013 * (1 - t);
    },
  });
  for (let j = 0; j < 5; j++) {
    const tx = x + s * (-.04 + .018 * j), tz = .166 - .003 * j * j;
    f.ball([tx, .022, tz], [.0115 - .00097 * j, .015 - .0012 * j, .031 - .0018 * j],
      { ...barefoot, color: 0x796658 }, 7, 5);
    f.ball([tx, .034 - .001 * j, tz + .018], [.008 - .00076 * j, .003, .012 - .001 * j],
      { bone: f['foot' + k], color: 0x40302a }, 6, 4, .67);
  }
}

// Shared two-link leg solver. Contact moves in metres, the swing phase
// clears the floor, and flexion accounts for the authored rest-pose angles.
function legs(f, phase, travel, cycle, run, drop, crouch = 0, seated = 0) {
  const { hip, knee } = f.dim, nodes = f.nodes;
  const upper = Math.hypot(hip - knee, .013), lower = Math.hypot(knee - .081, .025);
  // A planted foot travels backwards at floor speed. At running speeds
  // there is an aerial phase instead of forcing implausibly rapid steps.
  const stance = .501 - .202 * run;
  const pelvisY = hip - drop;
  nodes.pelvis.position.y = pelvisY;
  for (const s of sides) {
    const k = sid(s), p = (phase / TAU + (s > 0 ? .5 : 0)) % 1;
    const swing = max(0, (p - stance) / (1 - stance));
    const reach = travel * (p < stance ? 1 - 2 * p / stance :
      2 * smooth(0, 1, swing) - 1 - .22 * sin(swing * TAU));
    const lift = (f.ghost ? .069 + .059 * run : .098 + .146 * run) * pow(max(0, sin(PI * swing)), 1.43) * cycle * (1 - .41 * crouch);
    // The seat is above knee level. Let the ankles dangle so the thighs
    // rest along the cushion instead of passing through its leading edge.
    const height = pelvisY - .081 - lift - (.114 + .009 * s) * seated;
    const fore = -.012 + reach + .176 * crouch + .391 * seated;
    const d = Math.max(.12, Math.min(upper + lower - .00002, Math.hypot(height, fore)));
    const a = Math.acos(Math.min(1, Math.max(-1, (d * d + upper * upper - lower * lower) / (2 * upper * d))));
    const b = PI - Math.acos(Math.min(1, Math.max(-1, (upper * upper + lower * lower - d * d) / (2 * upper * lower))));
    const thigh = -Math.atan2(fore, height) - a + Math.atan2(.013, hip - knee);
    const calf = b - Math.atan2(.013, hip - knee) - Math.atan2(.025, knee - .081);
    const roll = s * (.014 + .077 * crouch + .072 * seated);
    nodes['thigh' + k].rotation.set(thigh, -s * (.028 + .123 * crouch), roll);
    nodes['calf' + k].rotation.set(calf, 0, 0);
    nodes['foot' + k].rotation.set(-thigh - calf + lift * (1.11 + 2.4 * cos(PI * swing)) + .213 * seated, s * .073, -roll);
  }
}

function strideClock(f) {
  const initial = .03 + (f.ghost ? 0 : f.slot * 1.713);
  let last = null, phase = initial, speed = 0, cycle = 0;
  const frame = {};
  return (time, requested, short) => {
    // Hidden actors are not animated. A new game or a long pause between
    // draws must not resume a grab, rescue or step from the previous scene.
    const gap = last === null ? .07 : time - last;
    frame.reset = gap > .5 || gap < -.21;
    const dt = frame.reset ? 0 : min(.12, max(0, gap));
    last = time;
    const target = max(0, min(7, requested || 0));
    if (frame.reset) {
      phase = initial;
      speed = target;
      cycle = smooth(.017, .66, target);
    }
    speed += (target - speed) * (1 - exp(-dt * 15));
    // Ease the extent of the first and last step separately from cadence.
    cycle += (smooth(.017, .66, target) - cycle) * (1 - exp(-dt * 11.6));
    const run = smooth(1.17, 4.1, speed);
    const half = (f.ghost ? .252 + run * .11 : .292 + run * .071) * (1 - short * .296);
    phase = (phase + dt * TAU * speed * (.501 - .202 * run) / (2 * half)) % TAU;
    frame.dt = dt;
    frame.cycle = cycle;
    frame.run = run;
    frame.phase = phase;
    frame.travel = half * cycle;
    return frame;
  };
}
function ghostMotion(f) {
  const n = f.nodes, offsets = f.offsets;
  const clock = strideClock(f), placeArm = armSolver(f);
  const bracelet = new THREE.Quaternion();
  let hunt = 0, stun = 0, attack = 0, hairAngle = 0, hairSpeed = 0;
  return (t, state) => {
    const { dt, cycle, run, phase, travel, reset } = clock(t, state.speed, 0);
    // An authoritative capture can end in one server tick. Let the jaw and
    // hands recoil over a short interval even when the envelope drops to 0.
    const grab = saturate(state.attack ?? (state.mode === 'attack' ? 1 : 0));
    attack = reset ? grab : max(grab, attack - dt * 3.15);
    hunt += ((state.mode === 'hunt' || state.mode === 'attack' ? 1 : 0) - hunt) * (reset ? 1 : 1 - exp(-dt * 8));
    stun += ((state.mode === 'stun' ? 1 : 0) - stun) * (reset ? 1 : 1 - exp(-dt * 8.6));
    const footfall = cos(phase) * cycle;
    const swing = sin(phase) * cycle;
    const breath = sin(t * 2.93) * .56 + sin(t * 4.67) * .22 + sin(t * 1.135) * .22;
    const pulse = smooth(.67, .974, sin(1.73 * t + sin(t * 2.193) * .47));
    const jerk = pulse * sin(32.15 * t) + attack * .46 * sin(49 * t);
    const sway = .029 * sin(1.84 * t) + .48 * sin(.824 * t) * .061;
    const drop = .009 + (.031 + .052 * run) * footfall ** 2 + .006 * breath + .032 * hunt + .062 * stun;
    legs(f, phase, travel, cycle, run, drop);
    n.pelvis.position.x = .022 * swing + .013 * sin(t * 1.926);
    n.pelvis.position.z = .107 * attack - .037 * stun;
    n.pelvis.rotation.set(0, .097 * footfall, .012 * swing);
    n.spine.rotation.set(.068 + .092 * hunt + .113 * attack - .183 * stun + .016 * breath, -.086 * footfall, .049 + sway);
    n.chest.rotation.set(.084 + .114 * hunt + .099 * attack - .226 * stun + .026 * breath,
      -.167 * footfall + .091 * sin(t * 1.25) * (1 - attack), .048 * swing - .097 - .063 * pulse);
    n.neck.rotation.set(.157 + .107 * hunt - .351 * stun + .029 * breath, .096 * jerk, -.094 - .073 * sway);
    const angleBias=f.chapter===2?-.21:f.chapter===3?.175*sin(1.8*t):f.chapter===4?-.33+.26*sin(4.1*t):0;
    const tilt = (angleBias + .324 + .33 * sin(t * .935) + .14 * sin(t * 1.42) - .61 * pulse) * (1 - hunt * .64) * (1 - .64 * attack);
    // A damped angular lag lets wet strands continue moving after a twitch.
    const tiltTarget = tilt + .103 * jerk;
    if (reset) { hairAngle = tiltTarget; hairSpeed = 0; }
    for (let delay = dt; delay > 0; delay -= 1 / 75) {
      const step = min(delay, 1 / 75);
      hairSpeed += ((tiltTarget - hairAngle) * 105 - 13.6 * hairSpeed) * step;
      hairAngle += hairSpeed * step;
    }
    const lag = hairAngle - tiltTarget;
    const bow = .196 * (1 - hunt) * (1 - stun);
    n.head.rotation.set(-.21 + bow - .334 * hunt + .046 * attack + .059 * jerk + .047 * breath - .131 * stun,
      .136 * footfall + .128 * sin(t * 1.66) * (1 - hunt) + .113 * jerk,
      tilt + .102 * jerk + .286 * stun);
    n.jaw.rotation.x = -.143 + .182 * hunt + .436 * attack + .074 * pulse + .016 * breath + .046 * stun;
    n.jaw.position.y = offsets.jaw.y + .0036 * (1 - hunt) - .014 * attack - .002 * pulse;
    n.jaw.position.x = offsets.jaw.x + .0029 * attack * sin(t * 29);
    n.veil.rotation.set(.031 - .38 * bow + .175 * run - .019 * attack + .819 * stun + .043 * sin(t * 3.08), 0, -.58 * tilt + .329 * lag + .06 * swing);
    drape(f, t, cycle, run, swing);
    for (const s of sides) {
      const k = sid(s);
      const reach = hunt * (.696 + .368 * s + .147 * sin(t * 4.21 + s)) * (1 - attack);
      n['arm' + k].rotation.set(
        .095 - .079 * s - s * footfall * (.285 + .124 * run) * (1 - attack) - reach - 1.449 * attack - .839 * stun + .039 * breath,
        s * (.018 + .073 * sin(t * 2.017 + s) - .022 * attack),
        s * (.135 + .056 * sin(t * 2.763 + s) + .122 * hunt - .138 * attack + .566 * stun));
      n['elbow' + k].rotation.set(-.267 - .141 * s - .184 * hunt - .24 * attack - .703 * stun + .057 * sin(t * 3.87 + s),
        s * (.106 - .07 * attack), -.091 * s + .079 * jerk);
      n['hand' + k].rotation.set(.187 + .142 * sin(t * 2.77 + s) - .272 * attack + .124 * jerk,
        s * (.351 + .177 * sin(t * 1.036 + s)), s * (.106 + .074 * sin(t * 2.346) - .247 * attack));
      n['claw' + k].rotation.set(.075 * sin(t * 2.73 + s) - .156 * attack, 0,
        s * (-.14 + .115 * sin(t * 3.39 + s) - .183 * attack));
      placeArm(s, 0, 0, t, smooth(.01, .78, attack), attack);
      const fringe = n['fringe' + k];
      fringe.position.x = offsets['fringe' + k].x + s * (.036 * hunt + .017 * attack) + .0041 * sin(t * 2.35 + s);
      fringe.rotation.set(-.064 - .86 * bow - .259 * attack + .51 * stun + .042 * cycle + .023 * breath,
        .056 * sin(t * 2.094 + s), s * (.031 + .079 * hunt + .049 * attack) - .59 * tilt + .181 * lag + .038 * swing);
      n['hair' + k].rotation.set(-.044 - .82 * bow - .116 * run - .371 * attack + .452 * stun + .036 * sin(t * 3.02 + s),
        .016 * sin(t * 4.17 + s), -.64 * tilt + .37 * lag + .054 * swing + s * (.042 + .056 * pulse));
      n['lock' + k].rotation.set(.106 + .097 * sin(2.61 * t + s) + .175 * run + .118 * attack, 0,
        -.241 * tilt + .217 * lag + .082 * sin(3.42 * t + s) + .073 * swing);
    }
    n.bell.rotation.set(.28 * sin(t * 3.39) + .48 * footfall + .19 * attack,
      .174 * sin(t * 3.38), .111 * sin(t * 2.46) + .234 * swing);
    if (attack > .11) {
      bracelet.copy(n.pelvis.quaternion).multiply(n.spine.quaternion).multiply(n.chest.quaternion)
        .multiply(n.armL.quaternion).multiply(n.elbowL.quaternion).invert().multiply(n.bell.quaternion);
      n.bell.quaternion.slerp(bracelet, smooth(.11, .66, attack));
    }
  };
}

/** Local +Z is forwards. animate(seconds, {speed, mode, attack}) takes
 * metres/second and a capture envelope in [0, 1]. Call dispose on removal.
 */

// The fittings share the skinned mesh, so masks, straps and wires also cast
// moving shadows. Local coordinates here are relative to the skull.
function fittings(f) {
  const { headY, headZ } = f.dim;
  const world = (x, y, z) => [x, headY + y, headZ + z];
  const o = {bone:f.head,tex:'leather',transform:world};
  const brass = {...o,tex:'brass',color:0xc7aa78};
  const tar = {...o,color:0x372e2a};
  const ring = (rx,ry,cx,cy,cz,r,mat,turn=0,steps=40) => {
    const path = Array.from({length:steps+1},(_,i)=>{
      const a=i*TAU/steps;
      return [cx+rx*sin(a),cy+ry*cos(a),cz+turn*sin(a)];
    });
    f.tube(path,r,mat,7);
  };
  const local = (x,y,z) => world(x,y,z);
  const eye = (s,blind=false) => {
    const light=f.bright[s<0?0:1];
    if(f.chapter===2&&s>0){light.position.z=.144; light.position.x=.043;light.scale.setScalar(1.68);}
    if(blind)light.visible=false;
    else light.material.color.set(f.chapter===2?0xc3fffc:f.chapter===3?0xffdf96:0xe9bd8e);
  };
  if(f.chapter===2){
    // Keeper. A rubber hood, copper face port with one broken flange and
    // a water-pressure hose sagging onto an oilskin bib.
    const scale={...o,color:0x544f39}, patina={...brass,color:0x629484};
    f.loft([[-.108,.074,.083,0,-.047],[-.033,.13,.149,0,-.021],[.028,.133,.149,0,-.018],
      [.091,.118,.124,0,-.02],[.139,.087,.1,0,-.017],[.166,.047,.053,0,-.026],[.172,.003,.003,0,-.028]],
      40,17,{...scale,warp(p,a,t){
        p[2]-=.114*smooth(.43,.92,cos(a))*(1-smooth(.65,1,t));
        p[1]+=.004*cos(a*14+t*5)*t;
      }});
    for(const i of [-1,0,1]){
      f.tube([[i*.061,-.064,-.139],[i*.066,.015,-.152],[i*.053,.116,-.103],
        [i*.046,.164,-.025],[i*.043,.151,.043],[i*.039,.113,.103]],.0035,tar,6,18);
    }
    const arc=(a,d=0,front=0)=>[(.105+d)*sin(a),.003+(.109+d)*cos(a),
      .142-.036*sin(a)**2+.009*cos(a)+front];
    // An open bottom leaves room for the hinged jaw.
    const rim=(v,q=0)=>arc((v-.5)*5.01,q);
    f.patch(48,9,{...brass,reverse:true},(u,t)=>{
      const a=(u-.5)*5.01;
      let p=arc(a,t*.033,-t*t*.025);
      return [world(...p),u,t,f.head,shade(0x9fbb99,.62+.35*sin(16*a)**2)];
    });
    for(const [d,r,m] of [[-.004,.006,tar],[.004,.0055,brass],[.023,.0034,patina],[.031,.004,scale]]){
      f.tube(Array.from({length:42},(_,i)=>{
        const p=rim(i/41,d);p[2]-=.025*(d/.033)**2;return p;
      }),r,m,7);
    }
    for(let i=0;i<14;i++){
      const a=(i/13-.5)*4.96,p=arc(a,.015,-.002);
      f.ball(p,[.0051,.0051,.0046],i%4?brass:patina,7,5,.62);
      if(i%4===0)f.tube([p,[p[0]+.002,p[1]-.024,p[2]]],.0013,{...patina,lastLevel:1},4);
    }
    for(const s of sides){
      eye(s);
      // Oval cracked eyepieces. The living eye is visible through the left port.
      const cx=.044*s;
      ring(.037,.033,cx,.023,.114,.0086,tar,-.008*s);
      ring(.036,.033,cx,.023,.121,.0047,s===1?patina:brass,-.008*s);
      ring(.030,.028,cx,.023,.122,.0024,brass,-.008*s);
      if(s<0){
        f.ball([cx,.023,.114],[.032,.03,.007],{...o,tex:'plain',color:0x213532},18,11);
        for (const path of [[[0,0],[.006,.008],[.006,.016],[.013,.026]],[[0,0],[-.008,-.011],[-.021,-.016]],
          [[0,0],[.013,-.002],[.029,-.012]],[[.006,.008],[-.007,.015],[-.011,.025]]]) {
          f.tube(path.map(([x,y])=>[cx+x,.023+y,.122]),.0007,{...brass,color:0x8da59b,lastLevel:0},4);
        }
        eye(s,true);
      }
      f.ball([s*.126,-.011,-.011],[.029,.056,.064],tar,18,10,.58);
      f.ball([s*.149,-.011,-.011],[.015,.04,.044],brass,16,9,.46);
      f.tube([[s*.082,.026,.098],[s*.113,.034,.067],[s*.14,.01,.05]],.013,scale,7,8);
    }
    f.tube([[-.017,.032,.119],[.001,.037,.128],[.016,.03,.12]],.0051,brass,7,6);
    const hose=[local(-.128,-.016,.029),local(-.167,-.024,.068),local(-.186,-.074,.091),
      [-.157,1.762,.153],[-.111,1.66,.175],[-.123,1.576,.153],[-.163,1.52,.067]];
    const bind=p=>blend(f.chest,f.head,smooth(1.588,1.91,p[1]));
    f.tube(hose,.017,{tex:'leather',color:0x241e1c,skin:bind,warp:undefined},11,26);
    for(let i=1;i<30;i++){
      const t=i/31, p=spline(hose,t);
      f.tube([spline(hose,t-.005),p,spline(hose,t+.005)],.0194,
        {tex:i%8===1?'brass':'leather',color:i%8===1?0x949774:0x49463e,skin:bind,lastLevel:1},9);
    }
    // Buckles and water-stained, reinforced bib.
    for(const s of sides){
      f.tube([[s*.124,1.661,-.063],[s*.121,1.69,.018],[s*.11,1.656,.088],[s*.092,1.565,.121]],.016,
        {tex:'leather',color:0x624530,bone:f.chest},6,9);
      f.ball([s*.092,1.57,.128],[.021,.015,.007],{tex:'brass',color:0xc7ac86,bone:f.chest},10,5,.34);
    }
    const profile=[[.443,.191,.233],[.762,.184,.205],[1.056,.163,.153],[1.23,.124,.116],[1.443,.124,.136],[1.58,.11,.126]];
    f.patch(24,35,{tex:'leather'},(u,t)=>{
      const a=2*u-1, [y,w,d]=spline(profile,t);
      const p=[w*a,y+.007*sin(29*a+t*3),d*(1-.4*a*a)+.006*cos(24*a+6*t)+.01];
      return [p,u,t,skirtWeights(f,p),shade(0xa28c53,.52+.48*t+.08*sin(a*55))];
    });
  }


  if(f.chapter===3){
    // Projector operator. The fired half-mask has open eye holes, a cracked
    // temple and a broken lower edge. No billboard or extra alpha layer.
    const ivory={...o,tex:'cotton',color:0xfff3da};
    const china=(x,y,off=0)=>{
      let z=.119-.036*(x/.097)**2-.01*(y/.11)**2;
      z+=.023*gauss(x/.015)*gauss((y+.009)/.029);
      z-=.014*gauss((abs(x)-.043)/.026)*gauss((y-.02)/.022);
      z+=.004*gauss((abs(x)-.047)/.032)*gauss((y-.05)/.014);
      return [x,y,z+off];
    };
    const draw=(a,rad,mat,offset=.0011,steps=0)=>{
      const path=a.map(([x,y,r])=>[...china(x,y,offset),r??rad]);
      f.tube(path,rad,mat,5,steps||a.length-1);
    };
    for(const s of sides){
      eye(s);
      const border=t=>{
        const a=t*TAU, k=sin(a);
        return [s*(.043+.030*k),.02+.012*cos(a)*(.74+.26*abs(cos(a)))+.0053*k];
      };
      const mask=(u,v)=>{
        const [ix,iy]=border(u),a=u*TAU,x=sin(a),y=cos(a);
        const r=min(1/max(.0001,abs(x)),1/max(.001,abs(y)));
        const edgeX=x<0?.043*(1+r*x):.043+.053*r*x*(1-.19*(r*y)**4);
        const edgeY=.02+r*y*(y>0?.099-.039*(edgeX/.096)**2:.053+.022*smooth(.022,.079,edgeX)
           +.002*sin(x*41)+.003*sin(x*86)+(s>0&&x>.26?.011:0));
        const xx=mix(ix,s*edgeX,v),yy=mix(iy,edgeY,v);
        return china(xx,yy,-.034*smooth(.109,.128,yy)-.014*smooth(.086,.102,abs(xx)));
      };
      f.patch(72,15,{...ivory,reverse:s===1,closed:true},(u,v)=>{
        const p=mask(u,v);
        const blemish=gauss((abs(p[0])-.068)/.02)*gauss((p[1]+.014)/.016);
        const porcelain=rgb(0xfff0d8).map((q,i)=>q*(1-blemish*(i?.56:.08)));
        return [world(...p),.5+p[0]*4.4,.35+p[1]*4.6,f.head,
          shade(porcelain,.354+.474*smooth(0,.28,v)-.31*smooth(.84,1,v)+.035*sin(87*u+6*v))];
      });
      const lip=Array.from({length:78},(_,i)=>mask(i/77,1))
      f.tube(lip,.00128,{...o,tex:'plain',color:0x976947,lastLevel:1},5);
      // Burnt eye rims, lash lines and lacquer strokes.
      draw(Array.from({length:37},(_,i)=>border(i/36)),.00197,tar,.001);
      draw([[.017*s,.055,.0008],[.032*s,.064,.0032],[.055*s,.068,.0038],[.08*s,.054,.00065]],
        .002,{...o,color:0x321d17},.001,12);
      const red={...o,tex:'plain',color:0x7f2924};
      for(let i=0;i<2;i++){
        const x=s*(.051+i*.011);
        draw([[x,.007,.0012],[x+.002*s,-.006,.0014],[x-.002,-.019-i*.007,.00062],
          [x,-.03-i*.007,.0015]],.001,red,.0014,8);
      }
      const seam={...o,color:0x5c4b3d,lastLevel:1};
      if(s>0){
        draw([[.074,.093],[.068,.082],[.071,.073],[.048,.051],[.053,.044],[.045,.031]],.00084,seam);
        draw([[.048,.051],[.033,.056],[.034,.062],[.022,.063]],.00054,seam);
        draw([[.066,.074],[.059,.083],[.055,.097]],.00059,seam);
      }else{
        draw([[-.016,.018],[-.026,.006],[-.012,-.011],[-.022,-.016],[-.027,-.033]],.00094,seam);
        draw([[-.027,.006],[-.029,-.007],[-.046,-.013],[-.04,-.024]],.00056,seam);
      }
      f.tube([[.093*s,.057,.066],[.115*s,.058,.03],[.112*s,.017,-.048],
        [.06*s,-.009,-.139]],.013,tar,7,10);
      f.ball([.095*s,.057,.067],[.006,.006,.006],brass,8,6);
      // Several tails of perforated, twisted 35-mm leader sway on the hair rig.
      for(let j=0;j<3;j++){
        const phase=1.6*j+3.5*s, length=.43+j*.154+(s<0?.12:0);
        const film=(v,u)=>{
          const a=phase+v*8.3;
          return [s*(.117+.037*sin(5.9*v+phase)*v+.073*v)+.017*u*cos(a),
            .072-length*v, .035+j*.015+.086*v+.027*sin(v*14+phase)+.017*u*sin(a)];
        };
        const rig=(p,v)=>v<.44?blend(f.head,f['hair'+sid(s)],smooth(.023,.36,v)):
          blend(f['hair'+sid(s)],f['lock'+sid(s)],smooth(.44,.76,v));
        f.patch(4,60,{tex:'plain'},(u,v)=>{
          const p=world(...film(v,u*2-1)),c=abs(u-.5)>.4?0x5a4232:0x251913;
          return [p,u,v,rig(p,v),shade(c,.57+.43*sin(84*v)**6)];
        });
        for(const edge of [-.81,.81]){
          // Thin highlights along the acetate.
          f.patch(1,46,{tex:'brass',lastLevel:1},(u,v)=>{
            const pos=film(v,edge+(u-.5)*.134);
            pos[2]+=.00072;
            return [world(...pos),u,v,rig(pos,v),v*46%2<.5?0xedcfa2:0x281811];
          });
        }
      }
    }
    // Faded cloth headdress and frayed mourning band.
    f.loft([[.093,.116,.117,0,-.01],[.121,.12,.119,.008,-.011],[.146,.108,.107,.016,-.022],
      [.174,.069,.071,.029,-.03],[.181,.002,.003,.027,-.023]],38,12,
      {...o,tex:'gown',color:0x443335,warp(p,a,t){p[1]+=.013*sin(a)+.004*cos(15*a)*t;}});
    for(const q of [0,1]){
      f.tube(Array.from({length:39},(_,i)=>{
        const a=i*TAU/38;
        return [.119*sin(a),.103+.013*sin(a)+.011*q,.119*cos(a)-.007];
      }),.0047,{...o,color:q?0x351214:0xb15341},6);
    }
    for(let j=0;j<3;j++){
      const radius=.071+.023*j;
      f.patch(76,6,{bone:f.neck,closed:true,tex:'cotton',color:0xcdb997},(u,v)=>{
        const a=u*TAU,r=radius+v*.032+.008*cos(a*29),y=1.753-.021*j-v*.031+.008*sin(33*a)*v;
        return [[sin(a)*r,y,.01+r*cos(a)],u,v,f.neck,shade(0xe2c5a5,.42+.58*v)];
      });
    }
  }


  if(f.chapter===4){
    // Exchange. Bent nickel double headband, Bakelite ear cups and a sprung
    // microphone. One eye has become a socket trailing cloth-insulated leads.
    const tin={...brass,color:0xb3c3c3}, rubber={...o,color:0x241c1a};
    for(const s of sides){
      eye(s,s<0);
      const band=Array.from({length:28},(_,i)=>{
        const a=(i/27-.5)*PI;
        return [.143*sin(a),.03+.164*cos(a),s*.029+.014*cos(a)];
      });
      f.tube(band,.005,tin,7);
      f.tube(band.slice(7,21),.0095,rubber,8);
      f.tube([[s*.14,.099,0],[s*.159,.064,.012],[s*.168,.013,.019],
        [s*.169,-.024,.013]],.007,tin,8,9);
      for(const [d,r,w,m] of [[.109,.078,.023,rubber],[.133,.074,.022,rubber],
        [.15,.069,.009,brass],[.156,.061,.016,tar],[.168,.042,.007,rubber]]){
        f.ball([d*s,.006,.005],[w,r,r*.91],m,16,11,.72);
      }
      f.ball([s*.179,-.018,.021],[.009,.015,.013],tin,9,7,.48);
      const coil=Array.from({length:146},(_,i)=>{
        const v=i/145,a=v*TAU*19;
        return [s*(.152+.051*sin(PI*v)+.009*cos(a)),1.902-.49*v,.021+.109*v+.009*sin(a)];
      });
      const skin=p=>blend(f.chest,f.head,smooth(1.485,1.874,p[1]));
      f.tube(coil,.0036,{tex:'leather',color:s>0?0x572d25:0x301f1f,skin},5);
    }
    const boom=[[.17,-.018,.022],[.161,-.058,.063],[.139,-.083,.144],[.073,-.087,.178]];
    f.tube(boom,.0049,brass,7,12);
    f.ball([.067,-.083,.169],[.032,.029,.026],rubber,14,9,.67);
    ring(.029,.028,.067,-.083,.187,.0025,tin,0,24);
    for(let i=-3;i<=3;i++){
      const x=.067+i*.007, d=.025*sqrt(1-(i/3.7)**2);
      f.tube([[x,-.083-d,.19],[x,-.083,.197],[x,-.083+d,.19]],.00135,tin,5,6);
    }
    const jacks=[[-.042,.019,.09,.033],[-.068,-.027,.082,.013],[-.005,.076,.097,.011]];
    for(const [x,y,z,r] of jacks){
      f.ball([x,y,z],[r,r,.012],rubber,17,9);
      ring(r,r,x,y,z+.005,r*.109,brass,0,22);
      ring(r*.64,r*.64,x,y,z+.012,r*.12,tin,0,22);
    }
    for(let j=0;j<9;j++){
      const [x,y,z]=jacks[j%3],s=j%3===2?1:-1;
      const p0=[x,y,z+.014],p1=[x+s*.013,y-.014,z+.043],
        p2=[s*(.095+j*.008),y-.121-j*.013,.145+j*.003];
      const through=j%3===2?[.121,.086,.099]:[-.094,-.014*j,.117];
      const route=j%2===0?[p0,p1,through,[.161*s,.005,.083]]:[p0,p1,p2,[-.161,-.246-j*.015,.133],
        [-.1+(.11*cos(j)),-.315-j*.033,.115+j*.007],[.062*sin(j)-.034,-.465-j*.051,.141]];
      const skin=(p,a,t)=>j%2===0?f.head:blend(f.head,f.chest,smooth(.42,.91,t));
      const cable={...o,skin,color:[0x871a18,0x403225,0x221b15,0x566054][j%4]};
      f.tube(route,.0024+.0003*(j%3),cable,6,22);
      if(j%2!==0)f.tube([spline(route,.945),route.at(-1)],.0054,{...brass,bone:f.chest},7);
    }
    // Winding braided wires over the shoulders and a long black tie.
    for(const s of sides){
      for(let j=0;j<4;j++){
        const path=[[s*.082,1.672,.071],[s*.154,1.658,.104],[s*(.152+j*.009),1.44-j*.028,.124],
          [s*.062,1.38-j*.029,.145],[s*.019,1.523,.134],[s*.023,1.588,.124]];
        f.tube(path,.003,{tex:'leather',color:j===1?0x692522:0x271d19,skin:p=>bodyWeights(f,p)},6,20);
      }
    }
    f.loft([[1.152,.003,.004,-.023,.124],[1.182,.039,.008,-.03,.125],[1.404,.026,.011,-.006,.141],
      [1.59,.018,.008,0,.143],[1.63,.037,.014,0,.126],[1.67,.019,.006,0,.113]],14,15,
      {tex:'leather',color:0x43201a,skin:p=>bodyWeights(f,p),power:.55});
  }
}
function shiftColors(f,start,end,rgb,variation=0) {
  for(let i=start;i<end;i+=3){
    const w=variation*cos(f.xyz[i+1]*15+f.xyz[i]*9);
    for(let k=0;k<3;k++)f.colors[i+k]*=max(.025,rgb[k]+w);
  }
}


export function createGhost(chapter=1) {
  const f = new Figure(true, 0);
  f.chapter=[1,2,3,4].includes(chapter)?chapter:1;
  f.root.name=['','值夜护士','泵房看守','蒙面放映员','话务员'][f.chapter];
  makeRig(f);
  nurseUniform(f);
  if(f.chapter!==1)shiftColors(f,0,f.colors.length,[null,null,[.16,.32,.266],[.16,.059,.06],[.093,.134,.195]][f.chapter],.035);
  neck(f);
  for (const s of sides) {
    nurseArms(f, s);
    claws(f, s);
    bareFoot(f, s);
  }
  const faceStart=f.colors.length;
  makeHead(f);
  if(f.chapter!==1)shiftColors(f,faceStart,f.colors.length,[null,null,[.65,.84,.73],[.86,.73,.76],[.81,.91,1]][f.chapter]);
  const hairStart=f.colors.length;
  makeHair(f);
  if(f.chapter===1)makeNurseCap(f);
  else {
    shiftColors(f,hairStart,f.colors.length,[null,null,[.29,.53,.45],[.47,.27,.21],[.13,.18,.224]][f.chapter],.024);
    fittings(f);
  }
  return f.finish();
}

function jacket(f) {
  const weights = p => bodyWeights(f, p);
  const color = [0xffefd9, 0xc4d4cd, 0xf7d6c8, 0xd0d3de][f.slot];
  const profile = [
    [.818, .204, .156, 0, -.004], [.834, .207, .158, 0, -.004], [.895, .202, .152, 0, -.004],
    [.96, .188, .139, 0, -.004], [1.016, .177, .136, 0, -.004], [1.049, .173, .124, 0, 0],
    [1.078, .184, .133, 0, 0], [1.127, .183, .13, 0, 0], [1.247, .19, .137, 0, -.005],
    [1.34, .212, .139, 0, -.006], [1.409, .233, .116, 0, -.011], [1.461, .207, .094, 0, -.009],
    [1.486, .111, .084, 0, -.005], [1.494, .082, .072, 0, -.004],
  ];
  const fabric = { tex: 'jacket', color, skin: weights };
  f.loft([[.766, .118, .076, 0, -.035], [.775, .167, .108, 0, -.029], [.796, .186, .131, 0, -.021],
    [.841, .19, .144, 0, -.018], [.91, .182, .127, 0, -.014]],
  23, 9, { tex: 'jacket', bone: f.pelvis, color: 0x76756d });
  f.loft(profile, 37, 25, {
    ...fabric,
    warp(p, a, t) {
      const y = p[1], trouser = smooth(1.336, .903, y);
      const wrinkle = .0058 * sin(7 * a + t * 5) + .0046 * sin(t * 51 + sin(a * 7) * 2.9) * (.25 + .75 * trouser)
        + .004 * sin(y * 89 + a * 5) * gauss((y - 1.05) / .121);
      p[0] += sin(a) * wrinkle;
      p[2] += cos(a) * wrinkle + .0056 * gauss((abs(a) - .56) / .4) * gauss((y - 1.278) / .111);
      p[1] += .009 * sin(a * 5) * (1 - t);
    },
    tint(p, a, t) {
      const y = p[1];
      const ao = .93 - .42 * gauss((y - 1.05) / .066) - .26 * gauss((y - 1.465) / .073)
        - .37 * gauss((abs(a) - 1.44) / .37) - .39 * gauss((abs(a) - PI) / .74);
      return shade(color, ao);
    },
  });
  const raised = (a, y, d = .006) => {
    let j = 0;
    while (j < profile.length - 2 && y > profile[j + 1][0]) j++;
    const alpha = saturate((y - profile[j][0]) / (profile[j + 1][0] - profile[j][0]));
    const [, rx, rz, x, z] = spline(profile, (j + alpha) / (profile.length - 1));
    return [x + (rx + d) * sin(a), y, z + (rz + d) * cos(a)];
  };
  f.patch(4, 19, { tex: 'jacket', color }, (u, t) => {
    const p = raised(mix(-.119, .099, u), mix(.833, 1.465, t), .0125);
    return [p, u * .38, t, weights(p)];
  });
  for (let i = 0; i < 6; i++) {
    const p = raised(-.021, 1.399 - .099 * i, .0176);
    f.ball(p, [.0087, .0087, .0033], { tex: 'brass', color: 0xa59773, bone: weights(p) }, 8, 4);
  }
  for (const s of sides) {
    for (const lower of [false, true]) {
      const y = lower ? .858 : 1.176;
      const over = (u, t) => raised(s * mix(.218, .847, u), y + .027 * abs(u * 2 - 1) * (1 - t) + t * .136, .014 + .007 * sin(u * PI));
      f.patch(7, 4, { tex: 'jacket', color, reverse: s < 0 }, (u, t) => {
        const p = over(u, t);
        return [p, .47 + .28 * u, .32 + .28 * t, weights(p)];
      });
      f.patch(7, 2, { tex: 'jacket', reverse: s < 0 }, (u, t) => {
        const p = over(u, .697 + t * .35 + abs(u * 2 - 1) * .126 * (1 - t));
        p[2] += .009;
        return [p, .37 + u * .28, .41 + t * .27, weights(p), shade(color, 1.13)];
      });
      const snap = over(.5, .819);
      snap[2] += .012;
      f.ball(snap, [.0064, .0064, .0045], { tex: 'brass', color: 0xb8ac94, bone: weights(snap) }, 7, 4);
    }
    const edge = [[.081 * s, 1.493, .071], [.122 * s, 1.451, .101],
      [.096 * s, 1.377, .14], [.041 * s, 1.41, .136], [.005 * s, 1.434, .127]];
    f.patch(13, 4, { tex: 'jacket', bone: f.chest, color, reverse: s < 0 }, (u, t) => {
      const p = spline(edge, u);
      return [[mix(p[0], .007 * s, t), mix(p[1], 1.496 - .044 * u, t), mix(p[2], .093, t) + .014 * sin(t * PI)], .31 + .3 * u, .23 + .32 * t];
    });
    f.tube(edge, .003, { tex: 'jacket', bone: f.chest, color: 0x8b806e }, 5, 11);
  }
  f.loft([[1.457, .096, .094], [1.48, .087, .094], [1.506, .08, .086],
    [1.51, .061, .065], [1.507, .042, .043]], 22, 6,
  { tex: 'cotton', color: shade(f.color, .22), bone: f.neck });
  for (let i = 0; i < 3; i++) {
    const y = 1.465 + i * .018;
    f.loft([[y - .012, .093, .094], [y, .102 - .004 * i, .101 - .003 * i],
      [y + .014, .094 - .005 * i, .098 - .006 * i]], 24, 3,
    { tex: 'cotton', color: shade(f.color, .32 + .081 * i), bone: f.neck,
      warp(p, a) { p[1] -= cos(a + .42 * i) * .019; } });
  }
  f.loft([[1.019, .191, .143], [1.027, .192, .144], [1.063, .19, .142], [1.066, .185, .139]],
    28, 4, { tex: 'leather', skin: weights, color: 0xb29a8b });
  const buckle = { tex: 'brass', color: 0x998e74, bone: weights([0, 1.042, .153]) };
  f.ball([0, 1.042, .155], [.039, .027, .008], buckle, 9, 5, .25);
  f.ball([0, 1.042, .161], [.032, .021, .003], { ...buckle, tex: 'leather' }, 9, 5, .24);
  f.ball([-.011, 1.042, .164], [.022, .004, .003], buckle, 6, 4, .31);
}

function equipment(f) {
  const fabric = { tex: 'jacket', color: 0xa4977d, bone: f.chest };
  const dark = { tex: 'leather', color: 0xbfb5af, bone: f.chest };
  const metal = { tex: 'brass', color: 0xb3a894, bone: f.chest };
  const cotton = { tex: 'cotton', color: f.color, bone: f.chest };
  const bagOrigin = [.003, 1.251, -.173];
  const toBag = orient(bagOrigin, [-.057, .024, .034]);
  f.ball([0, 0, 0], [.177, .209, .098], { ...fabric, transform: toBag }, 17, 11, .38);
  f.ball([0, .092, -.053], [.18, .107, .064], { ...fabric, color: 0xb9ad95, transform: toBag }, 17, 8, .42);
  f.ball([0, -.106, -.097], [.128, .069, .034], { ...fabric, transform: toBag }, 13, 7, .31);
  const idBand = (u, t) => toBag((u - .5) * -.34, .048 + .059 * t, -.119 + .012 * (2 * u - 1) ** 4);
  f.patch(9, 3, cotton, (u, t) => [idBand(u, t)]);
  f.patch(5, 4, { ...cotton, tex: 'tag', color: 0xffffff }, (u, t) => {
    const p = idBand(.411 + u * .178, -.037 + t * 1.09);
    p[2] -= .003;
    return [p, (u + f.slot) * .249, t * .455];
  });
  for (const s of sides) {
    const a = s * .109;
    const strap = [
      [a * .89, 1.023, -.217], [a, 1.327, -.25], [a * .92, 1.427, -.209],
      [a * .94, 1.469, -.079], [a * 1.13, 1.48, .008], [a * 1.19, 1.429, .097],
      [a * 1.33, 1.343, .121], [a * 1.43, 1.205, .089], [a * 1.64, 1.113, .017],
      [a * 1.6, 1.079, -.096], [a, 1.068, -.213],
    ];
    const loop = (u, t) => {
      const p = spline(strap, t);
      const bend = smooth(.58, .801, t);
      p[0] += .019 * (2 * u - 1) * (1 - bend);
      p[1] += .019 * (2 * u - 1) * bend;
      return p;
    };
    f.patch(3, 31, dark, (u, t) => [loop(u, t)]);
    for (const u of [0, 1]) {
      f.tube(Array.from({ length: 27 }, (_, i) => loop(u, i / 26)), .0024,
        { ...dark, color: 0xedddc4 }, 4);
    }
    const clip = loop(.5, .612);
    f.ball(clip, [.026, .016, .008], metal, 8, 4, .29);
    f.ball(add3(clip, [0, 0, .005]), [.018, .008, .007], dark, 8, 4, .29);
    const edge = [
      [a, -.194, -.086], [a, -.11, -.131], [a, -.037, -.126], [a, .023, -.124],
      [a, .148, -.124], [a, .184, -.107], [a, .203, -.052],
    ];
    f.patch(2, 14, dark, (u, t) => {
      const p = spline(edge, t);
      p[0] += (u - .5) * -.029;
      return [toBag(...p)];
    });
    f.ball([a, -.015, -.131], [.023, .022, .006], { ...metal, transform: toBag }, 8, 5, .23);
    f.ball([a, -.015, -.135], [.016, .014, .005], { ...dark, transform: toBag }, 8, 5, .23);
    f.ball([s * .174, -.064, -.017], [.036, .091, .058],
      { ...fabric, color: 0xa99d7a, transform: toBag }, 10, 6, .34);
    f.ball([s * .182, .007, -.014], [.033, .026, .057],
      { ...fabric, transform: toBag }, 10, 5, .33);
  }
  // Cylindrical filter canister, paper tape and faded coloured binding.
  const can = orient([-.177, 1.316, -.176], [-.08, .061, .132]);
  f.loft([[-.076, .001, .001], [-.071, .043, .043], [.027, .044, .044], [.056, .033, .033],
    [.069, .018, .018], [.076, .017, .017], [.079, .003, .003]], 12, 9,
  { ...metal, transform: can, color: 0x989f9e });
  for (const j of [-.047, -.032, .011]) {
    f.loft([[j, .044, .044], [j + .004, .046, .046], [j + .014, .045, .045]], 12, 2,
      { ...cotton, transform: can, color: j > 0 ? f.color : 0x948974 });
  }
}
function fieldTrouser(f, s) {
  const x = f.dim.legX * s, k = sid(s);
  const skin = p => legSkin(f, k, p[1]);
  const trouser = { tex: 'jacket', skin, color: 0x939295 };
  const profile = [
    [.164, .062, .06, x, -.008], [.198, .065, .069, x, -.011],
    [.222, .068, .071, x + .004 * s, -.003], [.24, .077, .082, x, -.004],
    [.278, .075, .083, x, -.002], [.328, .074, .084, x + s * .005, 0],
    [.397, .075, .078, x, .006], [.458, .071, .082, x, .014],
    [.482, .077, .083, x, .012], [.552, .082, .087, x - .002 * s, .008],
    [.629, .09, .103, x - .006 * s, .008], [.739, .094, .112, x - .009 * s, .006],
    [.841, .094, .111, x - .016 * s, -.003], [.933, .091, .103, x - .018 * s, 0],
  ];
  f.loft(profile, 17, 26, {
    ...trouser,
    warp(p, a, t) {
      const fold = .0054 * sin(101 * p[1] + a * 3) * (.27 + gauss((t - .39) / .105) + gauss((t - .141) / .111))
        + .0042 * sin(a * 5 + t * 7.861);
      p[0] += fold * sin(a);
      p[2] += fold * cos(a);
    },
    tint(p, a, t) { return shade(0x938e83, .98 - .54 * smooth(.733, .866, p[1]) - .37 * gauss((t - .09) / .19)); },
  });
  f.ball([x + .078 * s, .679, -.006], [.026, .083, .069], { ...trouser, bone: f['thigh' + k] }, 9, 6, .33);
  f.ball([x + .091 * s, .735, -.007], [.016, .026, .068], { ...trouser, bone: f['thigh' + k] }, 9, 5, .29);
  const boot = { tex: 'leather', skin, color: 0x9e9897 };
  f.loft([[.014, .059, .135, x, .056], [.043, .062, .139, x, .055], [.065, .061, .134, x, .054],
    [.086, .058, .112, x, .037], [.102, .054, .084, x, .012], [.135, .051, .067, x, -.008],
    [.197, .06, .063, x, -.008], [.224, .062, .067, x, -.008]],
  19, 15, { ...boot, power: .69 });
  f.loft([[.004, .061, .139, x, .056], [.011, .064, .144, x, .055], [.025, .065, .144, x, .055],
    [.037, .065, .144, x, .055], [.04, .058, .133, x, .056]], 19, 5,
  { ...boot, power: .64, color: 0x403e40, skin: () => f['foot' + k] });
  for (let i = 0; i < 6; i++) {
    const y = .093 + .018 * i, z = .056 + .062 * exp(-i * .946);
    f.tube([[x - .034, y - .003, z - .01], [x, y + .003, z], [x + .034, y + .007, z - .01]], .0035,
      { ...boot, color: 0xc5bbae }, 4, 3);
  }
}
function jacketSleeve(f, s) {
  const { armX, shoulder, elbow, wrist } = f.dim, x = s * armX, k = sid(s);
  const skin = p => limbWeights(f, k, p[1]);
  const profile = [
    [wrist - .019, .047, .048, x, 0], [wrist + .025, .053, .057, x, -.006],
    [wrist + .063, .062, .065, x, -.006], [wrist + .109, .063, .071, x, -.008],
    [elbow - .084, .069, .071, x, -.012], [elbow - .029, .066, .076, x, -.016],
    [elbow, .069, .077, x, -.018], [elbow + .067, .07, .075, x, -.015],
    [elbow + .133, .071, .079, x, -.008], [shoulder - .084, .081, .089, x, -.006],
    [shoulder - .035, .092, .097, x - .009 * s, -.011], [shoulder + .002, .084, .092, x - .017 * s, -.013],
    [shoulder + .042, .065, .071, x - .025 * s, -.013], [shoulder + .058, .002, .003, x - .035 * s, -.016],
  ];
  f.loft(profile, 18, 25, {
    tex: 'jacket', skin,
    warp(p, a, t) {
      const fold = (.002 + .004 * gauss((t - .51) / .161) + .0042 * gauss((t - .15) / .12))
        * sin(117 * p[1] + a * 3 + sin(a * 3.51)) + .0036 * cos(6 * a - .24 * sin(t * 16));
      p[0] += fold * sin(a);
      p[2] += fold * cos(a);
    },
    tint: (p, a, t) => shade([0xffefd9, 0xc4d4cd, 0xf7d6c8, 0xd0d3de][f.slot],
      .96 - .27 * gauss((t - .52) / .071) - .19 * gauss((t - .1) / .061)),
  });
  f.loft([[wrist - .024, .049, .051, x], [wrist - .019, .053, .055, x],
    [wrist + .012, .058, .061, x], [wrist + .017, .053, .055, x]], 16, 4, { tex: 'jacket', skin, color: 0xd9caa8 });
  const band = (y, color, width) =>
    f.loft([[y, .079, .087, x, -.008], [y + .006, .081, .089, x, -.008],
      [y + width, .082, .09, x, -.008]], 19, 3, { tex: 'cotton', skin, color,
      warp(p, a) { p[1] += .0046 * sin(a + .61) + .0023 * sin(a * 5); } });
  if (s > 0) {
    band(1.204, f.color, .075);
    band(1.277, shade(f.color, .62), .009);
    f.patch(6, 3, { tex: 'tag' }, (u, t) => {
      const a = .982 + .981 * u;
      const p = [x + .084 * sin(a), 1.216 + .052 * t, -.009 + .091 * cos(a)];
      return [p, (u + f.slot) * .249, .451 * t, skin(p)];
    });
  } else band(1.265, 0x403d32, .024);
}

function glove(f, s) {
  const { armX, wrist: y } = f.dim, x = armX * s, k = sid(s);
  const glove = { tex: 'leather', color: 0xb7b2ad, bone: f['hand' + k] };
  const torch = s < 0;
  f.loft([[y - .125, .018, .034, x, 0], [y - .102, .029, .045, x, 0],
    [y - .073, .031, .051, x, .004], [y - .038, .028, .043, x, .003],
    [y - .012, .027, .033, x, 0], [y + .012, .027, .033, x, 0]],
  12, 8, glove);
  for (let i = 0; i < 4; i++) {
    const off = (1.5 - i) * .021;
    const path = torch
      ? [[x, y - .082 + off, -.019], [x + .02, y - .082 + off, -.039],
        [x + .058, y - .082 + off, -.024], [x + .064, y - .081 + off, .009], [x + .053, y - .081 + off, .018]]
      : [[x, y - .091, off], [x, y - .121, off * 1.04], [x - .009, y - .148, off * 1.047],
        [x - .037, y - .162 + .004 * i, off * 1.014], [x - .049, y - .149, off]];
    f.tube(path, .0116, glove, 6, 7);
    f.ball(path.at(-1), [.0101, .0107, .0103], glove, 6, 4);
  }
  f.tube([[x - .014 * s, y - .049, .036, .019], [x - .032 * s, y - .068, .048, .016],
    [x - .049 * s, y - .085, .032, .013], [x - .054 * s, y - .099, .022, .006]], .013, glove, 6, 6);
  if (!torch) return;
  const cx = x + .038;
  const metal = { tex: 'brass', color: 0x646e7e, bone: f.handR };
  const shape = [
    [-.229, .041], [-.226, .049], [-.218, .052], [-.16, .047], [-.139, .032], [-.127, .026],
    [-.116, .026], [-.111, .022], [-.041, .022], [-.037, .026], [.016, .024], [.02, .001],
  ];
  f.loft(shape.map(([ty, r]) => [y + ty, r, r, cx]), 19, 19, metal);
  for (const j of [-.226, -.209, -.191, -.176, -.139, -.125, -.037, -.02, .009]) {
    const r = j < -.14 ? .052 : j < -.13 ? .034 : .026;
    f.loft([[y + j, r, r, cx], [y + j + .003, r + .002, r + .002, cx], [y + j + .006, r, r, cx]],
      15, 2, { ...metal, color: j === -.209 ? 0xe6cd92 : 0xa8b7c9 });
  }
  f.ball([cx, y - .227, 0], [.043, .003, .043], { bone: f.handR, color: 0x8d8f82 }, 15, 5);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(.042, 19),
    new THREE.MeshBasicMaterial({ color: 0xffefd2, toneMapped: false }));
  lens.rotation.x = PI / 2;
  lens.position.set(.038, -.231, 0);
  f.nodes.handR.add(lens);
  f.bright.push(lens);
  const lamp = new THREE.Object3D();
  lamp.name = '光轴';
  lamp.rotation.x = PI / 2;
  lamp.position.set(.038, -.239, 0);
  f.nodes.handR.add(lamp);
  f.lamp = lamp;
}


// The surveyors found old cloth masks and caps in the receiving room.
function surveyKit(f) {
  const { headY, headZ } = f.dim;
  const sx = [.95, .901, .977, .93][f.slot];
  const world = (x, y, z) => [x * sx, headY + .969 * y, headZ + z];
  const o = { bone: f.head, transform: world };
  const cloth = { ...o, tex: 'cotton', color: [0xe6d9c3, 0xd3dfca, 0xdbcec0, 0xb2c3c6][f.slot] };
  const mask = (u, t) => {
    const a = (u - .5) * 2.697, side = abs(2 * u - 1);
    const top = -.012 + .023 * gauss(a / .237) + .012 * side;
    const bottom = -.131 + .069 * side ** 1.66;
    const x = sin(a) * (.082 + .018 * t + .006 * sin(t * PI));
    const pleats = (sin(t * 26 + a * .23) + .37 * sin(t * 52)) * .0024 * sin(t * PI);
    const y = mix(bottom, top, t) - .0024 * sin(3 * a + 1.8 * t);
    const z = (.074 + .032 * t + .025 * sin(2.61 * t) + pleats
      + .016 * gauss(a / .26) * gauss((t - .831) / .169)) * cos(a) + .0011;
    return [x, y, z];
  };
  f.patch(27, 17, cloth, (u, t) => [world(...mask(u, t)), u, t, f.head,
    shade(cloth.color, (.73 + .176 * t + .081 * cos(t * 26)) * (.66 + .34 * sin(u * PI)))]);
  for (const t of [0, .938, .993]) {
    const edge = Array.from({ length: 21 }, (_, i) => mask(i / 20, t));
    f.tube(edge, t === .938 ? .001 : .0026, cloth, 4);
  }
  for (const s of sides) {
    const u = s > 0 ? 1 : 0;
    const edge = Array.from({ length: 8 }, (_, i) => mask(u, i / 7));
    f.tube(edge, .0031, cloth, 5);
    f.tube([edge[0], [.095 * s, -.043, .008], [.1 * s, -.012, -.025],
      [.099 * s, .016, -.039], [.094 * s, .03, -.023], [.097 * s, .024, .006], edge.at(-1)], .00193, cloth, 4, 11);
  }
  // Low work cap on the odd-numbered records, knitted watch cap on the others.
  const brim = f.slot % 2 === 0;
  const angle = [-.025, .059, .053, -.075][f.slot];
  const hat = orient([0, headY + .007, headZ - .003], [.014, .013, angle]);
  const dye = [0xdcc7a9, 0x939993, 0xb9b3a2, 0x717c99][f.slot];
  const canvas = { tex: 'jacket', color: dye, bone: f.head, transform: hat };
  const upper = brim ? .144 : .157;
  const form = [[.023, .102, .113, 0, -.013], [.038, .104, .116, 0, -.012], [.067, .105, .118, 0, -.009],
    [.102, .098, .103, 0, 0], [.128, .079, .073, 0, .002], [upper, .038, .043, 0, .005], [upper + .003, .002, .002, 0, 0]];
  const warpHat = (p, a, t) => {
    p[1] += cos(a) * .019 * (1 - t) + .0024 * sin(4 * a) + .0022 * sin(8 * a - t);
    const r = (brim ? .0014 : .0022) * sin((brim ? 7 : 37) * a + t * .67);
    p[0] += sin(a) * r;
    p[2] += cos(a) * r;
  };
  f.loft(form, brim ? 33 : 53, 11, {
    ...canvas, warp: warpHat,
    tint: (p, a, t) => shade(dye, .72 + .29 * t + .09 * cos(a * 6)),
  });
  f.loft([[.016, .106, .116, 0, -.014], [.021, .11, .122, 0, -.013],
    [brim ? .052 : .061, .111, .123, 0, -.012], [brim ? .054 : .066, .106, .121, 0, -.01]],
  39, 4, {
    ...canvas,
    warp(p, a, t) {
      p[1] += .019 * cos(a) + .0018 * sin(7 * a);
      p[2] += .0009 * cos(a * 17);
    },
  });
  if (brim) {
    const visor = (u, t) => {
      const a = (u - .5) * 2.564;
      return [sin(a) * (.108 + t * .009), .048 - .021 * t - .027 * abs(a) ** 1.61,
        -.01 + cos(a) * (.119 + .072 * t)];
    };
    f.patch(19, 4, canvas, (u, t) => [hat(...visor(u, t))]);
    for (const t of [.87, 1]) {
      f.tube(Array.from({ length: 21 }, (_, i) => visor(i / 20, t)), t === 1 ? .0024 : .0012,
        { ...canvas, color: t === 1 ? 0x979483 : 0xfcf0df }, 4);
    }
    f.ball([0, .146, .001], [.009, .004, .009], canvas, 7, 5);
  }
  // Worn field strip, no military or medical insignia.
  f.patch(7, 3, { tex: 'cotton', bone: f.head, color: shade(f.color, .65) }, (u, t) => {
    const a = (u - .5) * .56;
    return [hat(.111 * sin(a), (brim ? .084 : .055) + .014 * t, -.006 + .119 * cos(a))];
  });
  f.tube([[-.074, .022, -.093], [-.086, .044, -.084], [-.078, .092, -.063],
    [-.053, .12, -.04], [0, upper, .002]], .0015, canvas, 4, 9);
}

function restraint(f) {
  const coil = [];
  for (let i = 0; i <= 88; i++) {
    const u = i / 88, a = u * 11 * PI;
    coil.push(new THREE.Vector3(.049 * (2 * u - 1) + .002 * sin(3 * a), .088 * cos(a), .057 * sin(a)));
  }
  for (const p of [[.051, -.079, .028], [.018, -.048, .067], [-.026, .071, .036],
    [.004, .102, .002], [.039, .061, .026], [.011, .023, .066], [.021, -.046, .091], [.013, -.132, .128]]) {
    coil.push(new THREE.Vector3(...p));
  }
  const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 149, .0048, 5, false);
  const rope = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x8c241f, roughness: .71 }));
  rope.name = '束绳';
  rope.position.set(0, .826, .404);
  f.root.add(rope);
  rope.visible = false;
  return rope;
}

// Wrist targets follow the capture, seated restraint and rescue.
// Everything is solved in rig coordinates, independently of world yaw.
function armSolver(f) {
  const n = f.nodes;
  const q = () => new THREE.Quaternion();
  const v = () => new THREE.Vector3();
  const parent = q(), top = q(), lower = q(), local = q(), rot = q();
  const a = v(), b = v(), target = v(), origin = v(), goal = v(), pole = v(), bend = v(), dir = v();
  const down = v().set(0, -1, 0);
  const angle = new THREE.Euler();
  return (s, trapped, rescue, work, capture = 0, attack = 0) => {
    const k = sid(s), mean = min(1, trapped + rescue + capture);
    if (mean < .001) return;
    const arm = n['arm' + k], elbow = n['elbow' + k], wrist = n['hand' + k];
    parent.copy(n.pelvis.quaternion);
    origin.copy(n.spine.position).applyQuaternion(parent).add(n.pelvis.position);
    parent.multiply(n.spine.quaternion);
    origin.add(a.copy(n.chest.position).applyQuaternion(parent));
    parent.multiply(n.chest.quaternion);
    origin.add(a.copy(arm.position).applyQuaternion(parent));
    if (capture) {
      target.set(.023 + s * (.342 - .117 * attack + .013 * sin(work * 11 + s)),
        1.414 + .116 * attack - .029 * s + .019 * sin(work * 18 + s),
        .383 + .114 * attack - .013 * s);
    } else {
      const u = trapped / mean;
      target.set(s * mix(.074, .057, u), mix(.812 + s * .035 * work, .825 + .044 * s, u),
        mix(.641 + .02 * work * s, .403 + .009 * s, u));
      goal.set(-s * mix(.35, 1, u), mix(-.165, -.054, u), mix(.89, .059, u)).normalize();
    }
    a.copy(elbow.position);
    b.copy(wrist.position);
    const al = a.length(), bl = b.length();
    dir.copy(target).sub(origin);
    const len = min(al + bl - .0001, max(.015, dir.length()));
    dir.normalize();
    const along = (al * al - bl * bl + len * len) / (2 * len);
    if (capture) pole.set(.377 * s, -.873, -.7);
    else pole.set(.63 * s, -.73, -.52);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    bend.copy(dir).multiplyScalar(along).addScaledVector(pole, sqrt(max(0, al * al - along * along)));
    a.copy(elbow.position).normalize();
    top.setFromUnitVectors(a, pole.copy(bend).normalize());
    dir.multiplyScalar(len).sub(bend).normalize();
    if (capture) {
      angle.set(-2.532 + .103 * s - .074 * sin(work * 17), -s * .269 - .127, .177 * s);
      rot.setFromEuler(angle);
    } else rot.setFromUnitVectors(down, goal);
    // Bring the cuff into line with the palm around the forearm axis. This
    // keeps the wrist volume intact when the arm bends towards the lens.
    lower.setFromUnitVectors(b.normalize().applyQuaternion(rot), dir).multiply(rot);
    arm.quaternion.slerp(local.copy(parent).invert().multiply(top), mean);
    elbow.quaternion.slerp(local.copy(top).invert().multiply(lower), mean);
    wrist.quaternion.slerp(local.copy(lower).invert().multiply(rot), mean);
  };
}

function investigatorMotion(f) {
  const n = f.nodes;
  let crouch = 0, rescue = 0, trapped = 0;
  const clock = strideClock(f);
  const ropes = restraint(f), placeArm = armSolver(f);
  const beam = new THREE.Quaternion(), wrist = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0);
  f.bright.push(ropes);
  return (t, state) => {
    const { dt, cycle, run, phase, travel, reset } = clock(t, state.mode === 'trapped' ? 0 : state.speed, crouch);
    const frac = reset ? 1 : 1 - exp(-dt * 10);
    const isTrapped = state.mode === 'trapped';
    trapped += ((isTrapped ? 1 : 0) - trapped) * frac;
    rescue += ((state.mode === 'rescue' ? 1 : 0) - rescue) * frac;
    crouch += ((state.crouch && !isTrapped ? 1 : 0) - crouch) * frac;
    const step = cos(phase) * cycle, sway = sin(phase) * cycle;
    const breath = sin(t * 2.44 + .96 * f.slot);
    const work = sin(t * 8 + f.slot);
    const reach = .248 * rescue + .351 * crouch * (1 - rescue) + .256 * trapped;
    const drop = .019 + (.034 + .037 * run) * step ** 2 + reach + .003 * breath;
    legs(f, phase, travel, cycle, run, drop, crouch, trapped);
    n.pelvis.position.z = -.132 * crouch + .04 * rescue + .053 * trapped;
    n.pelvis.position.x = .018 * sway;
    n.pelvis.rotation.y = .093 * step;
    const pitch = Math.max(-1.16, Math.min(1.16, state.pitch || 0)) * (1 - rescue) * (1 - trapped);
    const tuck = max(crouch, rescue);
    const startle = smooth(.82, .995, sin(t * 1.92 - f.slot * .67)) * trapped;
    n.eyes.scale.y = 1 - .985 * smooth(.973, .999, cos(t * 1.74 + .39 * sin(t * 2.18) + f.slot * 1.23));
    const spine = .027 + .08 * run + .176 * tuck + .308 * rescue + .137 * trapped + .014 * breath - .074 * pitch;
    const chest = .057 + .071 * run + .153 * tuck + .107 * rescue + .176 * trapped + .017 * breath - .152 * pitch;
    n.spine.rotation.set(spine, -.092 * step, .034 * sway);
    n.chest.rotation.set(chest, -.118 * step + .077 * work * rescue, .046 * sway + .033 * trapped * breath);
    n.neck.rotation.set(-.058 - .296 * pitch + .195 * trapped + .114 * rescue, 0, .011 * breath);
    n.head.rotation.set(-.052 - .463 * pitch - .149 * run - .28 * crouch + .161 * rescue + .14 * trapped + .013 * breath - .48 * startle,
      .083 * step + .042 * sin(t * 1.9) + .27 * startle * sin(t * 2.3), -.036 * sway + .096 * trapped * sin(t * 3.6));
    for (const s of sides) {
      const k = sid(s), lamp = s < 0;
      const hold = lamp ? 1 - max(rescue, trapped) : 0;
      const move = .214 - .578 * step * s - .147 * run + .038 * breath;
      const armX = mix(move * (1 - max(rescue, trapped)), -.286 - .624 * pitch - .129 * tuck - .069 * run, hold)
        - .17 * trapped - (.336 + .159 * work * s) * rescue;
      const elbowX = mix(-.557 - .626 * run, -PI * .5 - pitch - spine - chest - armX, hold)
        - trapped * .877 + rescue * (.254 + .135 * work * s);
      n['arm' + k].rotation.set(armX, -s * .091 * rescue, s * (.159 + .039 * cycle + .247 * trapped - .094 * rescue));
      n['elbow' + k].rotation.set(elbowX, -.076 * s * hold, -s * (.134 + .512 * trapped + .112 * rescue));
      n['hand' + k].rotation.set(.077 * sin(3.03 * t + s) * (1 - hold), 0, -.042 * s - .142 * s * rescue);
    }
    // Keep the lens and the physical light aligned while the trunk sways.
    beam.setFromAxisAngle(axis, -PI / 2 - pitch);
    wrist.copy(n.pelvis.quaternion).multiply(n.spine.quaternion).multiply(n.chest.quaternion)
      .multiply(n.armR.quaternion).multiply(n.elbowR.quaternion).invert().multiply(beam);
    n.handR.quaternion.slerp(wrist, 1 - max(rescue, trapped));
    for (const s of sides) placeArm(s, trapped, rescue, work);
    ropes.visible = trapped > .875;
    f.bright[0].visible = !!state.light && !isTrapped;
  };
}

/** Slots 0..3. Positive pitch looks up. flashlight.getWorldDirection()
 * returns the beam axis. 'trapped' expects a 0.50 m chair below the root.
 */
export function createSurvivor(slot = 0) {
  const f = new Figure(false, (slot | 0) & 3);
  makeRig(f);
  jacket(f);
  neck(f);
  equipment(f);
  makeHead(f);
  makeHair(f);
  surveyKit(f);
  for (const s of sides) {
    fieldTrouser(f, s);
    jacketSleeve(f, s);
    glove(f, s);
  }
  return f.finish();
}
