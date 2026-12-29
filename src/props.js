/**
 * 回铃 · 老病区陈设
 * Original parametric models. One Y-up metre per unit, origin at the base,
 * front faces +Z. The texture sheets are hand-authored procedural artwork.
 * Each object is batched by finish and all finishes share the same UV atlas.
 */
import * as THREE from 'three'
import {fileURL,trackMap} from './assets.js'

const { sin, cos, sqrt, abs, max, min, exp, hypot, PI, atan2 } = Math
const TAU = PI * 2, RIGHT = PI / 2, SIDES = [-1, 1]
const clamp = (x, lo = 0, hi = 1) => max(lo, min(x, hi))
const mix = (a, b, t) => a + (b - a) * t
const bell = u => exp(-u * u)
const v3 = xyz => new THREE.Vector3(...xyz)
const swatch = (t, color = 0xffffff, finish, patch) => ({ t, color, finish, patch })
const decal = (t, x, y, w, h, color = 0xffffff, finish = 0) => swatch(t, color, finish, [x, y, w, h])
const enamel = swatch(0), nickel = swatch(1), iron = swatch(2, 0xc0b6a9)
const rubber = swatch(2, 0x656264, 0), bakelite = swatch(2, 0x56524c, 2)
const brass = swatch(1, 0xe2ae61, 1), tarnish = swatch(1, 0x917346, 1)
const teak = swatch(3, 0xb08162), mahogany = swatch(13, 0x95694c)
const mint = swatch(8), ceramic = swatch(11), black = swatch(2, 0x373230, 0)
const ticking = swatch(6), page = swatch(10), plaster = swatch(5)
const label = i => decal(12, 3 + (i % 2) * 256, 3 + (i >> 1) * 128, 250, 122)
const binderTag = i => decal(12, 3 + (i % 4) * 64, 258, 58, 252)
const inventory = decal(12, 261, 388, 246, 120), caution = decal(12, 261, 260, 246, 120)
const grille = decal(15, 261, 5, 246, 182, 0xffffff, 1)
const vu = decal(15, 259, 195, 250, 122, 0xffffff, 2)

let finishes, texturesReady
function materials() {
  if (finishes) return finishes
  const pending = []
  const texture = (file, srgb) => {
    if (typeof document === 'undefined') return null
    const url = fileURL('textures/' + file)
    let map
    pending.push(new Promise(resolve => {
      map = new THREE.TextureLoader().load(url, () => resolve(true), undefined, () => {
        // A missing atlas must not leave the entire room black.
        for (const mat of finishes) {
          mat[srgb ? 'map' : 'normalMap'] = null
          mat.needsUpdate = true
        }
        map.dispose()
        resolve(false)
      })
    }))
    trackMap('textures/'+file,map)
    map.name = file
    if (srgb) map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  const map = texture('prop-surface.webp', true)
  const normalMap = texture('prop-normal.webp', false)
  texturesReady = Promise.all(pending).then(results => results.every(Boolean))
  finishes = [
    ['Canvas', .94, 0, .75], ['Patina', .50, .32, .62],
    ['Lacquer', .28, .08, .27], ['Drapery', .96, 0, .84],
  ].map(([name, roughness, metalness, depth], i) => new THREE.MeshStandardMaterial({
    name: 'Ward-' + name, vertexColors: true, roughness, metalness, map, normalMap,
    normalScale: new THREE.Vector2(depth, depth), side: i === 3 ? THREE.DoubleSide : THREE.FrontSide,
  }))
  return finishes
}

/** Optional preflight. Creation itself remains synchronous. */
export function preloadProps() {
  materials()
  return texturesReady
}

const finishesByTile = [1, 1, 1, 0, 3, 0, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0]
const randStream = seed => {
  // Disperse nearby room instance indices before picking colour families.
  seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
  seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b) ^ (seed >>> 16)
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const colorCache = new Map()
function linear(hex) {
  if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex))
  return colorCache.get(hex)
}

// Compact indexed geometry writer. Every surface has a cell-local UV unwrap,
// optional smooth normals, and small, directional occlusion tints at contacts.
class Model {
  constructor(seed) {
    this.random = randStream((seed | 0) ^ 0x2951b104)
    this.cropRand = randStream((seed | 0) ^ 0x6a22a725)
    this.frame = new THREE.Matrix4()
    this.buffers = materials().map(() => ({ pos: [], uv: [], rgb: [], idx: [], normals: [] }))
  }
  range(a, b) { return mix(a, b, this.random()) }
  pick(a) { return a[Math.floor(this.random() * a.length)] }
  at(center, angles, draw) {
    const prev = this.frame
    const f = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...angles))
    f.setPosition(...center)
    this.frame = prev.clone().multiply(f)
    draw()
    this.frame = prev
  }
  surface(mat, nx, ny, fn, w = 1, h = 1, flip = false) {
    const { t, finish, color, patch } = mat
    const b = this.buffers[finish ?? finishesByTile[t]]
    const start = b.pos.length / 3
    const { r, g, b: blue } = linear(color)
    const e = this.frame.elements
    let crop = patch, rotate = false
    if (!crop) {
      if (t === 4 || t === 5 || t === 6 || t === 9 || t === 10 || t === 14) crop = [8, 8, 496, 496]
      else {
        if ((t === 3 || t === 13) && h > w) { [w, h] = [h, w]; rotate = true }
        const rate = .86 + .28 * this.cropRand()
        const dw = clamp(w * 740 * rate, 78, 494), dh = clamp(h * 740 * rate, 78, 494)
        crop = [9 + this.cropRand() * (494 - dw), 9 + this.cropRand() * (494 - dh), dw, dh]
      }
    }
    const [ox, oy, uw, vh] = crop
    const u0 = (t % 4) * 512 + ox, v0 = 2048 - (t >> 2) * 512 - oy - vh
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny
      const [x, y, z, ao = 1, norm, s = u, a = v] = fn(u, v, i, j)
      const worldY = e[1] * x + e[5] * y + e[9] * z + e[13]
      const tint = ao * (.66 + .34 * clamp(worldY * 5.3))
      b.pos.push(
        e[0] * x + e[4] * y + e[8] * z + e[12], worldY,
        e[2] * x + e[6] * y + e[10] * z + e[14])
      b.uv.push((u0 + (rotate ? a : s) * uw) / 2048, (v0 + (rotate ? 1 - s : a) * vh) / 2048)
      b.rgb.push(r * tint, g * tint, blue * tint)
      if (norm) {
        const [x1, y1, z1] = norm
        b.normals.push(start + j * (nx + 1) + i,
          e[0] * x1 + e[4] * y1 + e[8] * z1, e[1] * x1 + e[5] * y1 + e[9] * z1, e[2] * x1 + e[6] * y1 + e[10] * z1)
      }
      if (i && j) {
        const d = start + j * (nx + 1) + i, c = d - 1, a = c - nx - 1, p = a + 1
        if (flip) b.idx.push(a, c, p, p, c, d)
        else b.idx.push(a, p, c, p, d, c)
      }
    }
  }
  // Clipped corners and bevel normals catch a flashlight even on narrow edges.
  box(mat, x, y, z, w, h, d, bevel = 0, shade = 1) {
    const c = [x, y, z], size = [w, h, d]
    const b = min(bevel, .487 * min(w, h, d))
    const steps = b < .0001 ? 1 : 3
    for (let axis = 0; axis < 3; axis++) for (const sign of SIDES) {
      const a = axis === 0 ? 2 : 0, l = axis === 1 ? 2 : 1
      const us = sign * (axis === 0 ? -1 : 1), vs = axis === 1 ? -1 : 1
      const W = size[a], H = size[l]
      this.surface(mat, steps, steps, (u, v, i, j) => {
        const s = i === 0 || i === steps ? u : i === 1 ? b / W : 1 - b / W
        const t = j === 0 || j === steps ? v : j === 1 ? b / H : 1 - b / H
        const normal = [0, 0, 0]
        normal[axis] = sign
        if (steps === 3 && (i === 0 || i === steps)) normal[a] = us * (i === 0 ? -1 : 1)
        if (steps === 3 && (j === 0 || j === steps)) normal[l] = vs * (j === 0 ? -1 : 1)
        const f = 1 / hypot(...normal)
        const p = c.slice()
        p[a] += W * (s - .5) * us
        p[l] += H * (t - .5) * vs
        p[axis] += size[axis] * .5 * sign
        for (let k = 0; k < 3; k++) { p[k] += b * normal[k] * (f - 1); normal[k] *= f }
        const occlusion = axis === 1 ? sign === 1 ? 1 : .71 : .86 + .14 * t
        return [...p, shade * occlusion * (1.11 - .11 * f), normal, s, t]
      }, W, H)
    }
  }
  plaque(mat, x, y, z, w, h) {
    this.surface(mat, 1, 1, (u, v) => [x + w * (u - .5), y + h * (v - .5), z], w, h)
  }
  top(mat, x, y, z, w, d) {
    this.surface(mat, 1, 1, (u, v) => [x + w * (u - .5), y, z + d * (.5 - v)], w, d)
  }
  // Smooth swept tubes, with optional radius per point for tapered shafts.
  tube(mat, raw, radius, sides = 7, caps = false) {
    const points = raw.map(p => new THREE.Vector3(p[0], p[1], p[2]))
    const n = points.length - 1
    const closed = points[0].distanceToSquared(points[n]) < 1e-9
    const angles = [], lengths = [0]
    for (let j = 0; j <= n; j++) {
      const prev = points[j - 1] || points[closed ? n - 1 : 0]
      const next = points[j + 1] || points[closed ? 1 : n]
      const axis = points[j].clone().sub(prev).normalize().add(next.clone().sub(points[j]).normalize()).normalize()
      const ref = !j ? (abs(axis.y) < .89 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)) : angles[j - 1][0].clone()
      const a = ref.addScaledVector(axis, -ref.dot(axis)).normalize()
      const b = axis.clone().cross(a).normalize()
      angles.push([a, b, axis])
      if (j > 0) lengths.push(lengths[j - 1] + points[j].distanceTo(points[j - 1]))
    }
    const vert = (j, u, k) => {
      const [a, b] = angles[j], p = points[j]
      const cs = cos(u * TAU), sn = sin(u * TAU), r = (raw[j][3] ?? radius) * k
      const x = a.x * cs + b.x * sn, y = a.y * cs + b.y * sn, z = a.z * cs + b.z * sn
      return [p.x + r * x, p.y + r * y, p.z + r * z, .94 + .06 * y, [x, y, z], u, lengths[j] / lengths[n]]
    }
    this.surface(mat, sides, n, (u, v, i, j) => vert(j, u, 1), TAU * radius, lengths[n])
    if (caps && !closed) for (const j of [0, n]) this.surface(mat, sides, 1, (u, v) => {
      const [x, y, z] = vert(j, u, v * .997 + .003)
      return [x, y, z, .93, angles[j][2].toArray().map(a => j === n ? a : -a)]
    }, radius * 2, radius * 2, j === n)
  }
  rod(mat, p, q, r, sides = 7, caps = false) { this.tube(mat, [p, q], r, sides, caps) }
  bent(mat, path, r, bend = .04, sides = 7, caps = false, divisions = 3) {
    const pts = [path[0]]
    for (let i = 1; i < path.length - 1; i++) {
      const p = v3(path[i]), a = v3(path[i - 1]).sub(p), b = v3(path[i + 1]).sub(p)
      const round = min(a.length() * .48, b.length() * .48, bend)
      a.normalize().multiplyScalar(round); b.normalize().multiplyScalar(round)
      for (let j = 0; j <= divisions; j++) {
        const k = j / divisions
        pts.push(p.clone().addScaledVector(a, (1 - k) ** 2).addScaledVector(b, k * k).toArray())
      }
    }
    pts.push(path.at(-1))
    this.tube(mat, pts, r, sides, caps)
  }
  // Turned parts take bottom-to-top [radius, height, optional tint] profiles.
  lathe(mat, x, y, z, profile, sides = 12, squeeze = 1) {
    const height = max(...profile.map(p => p[1])) - min(...profile.map(p => p[1]))
    const radius = max(...profile.map(p => p[0]))
    this.surface(mat, sides, profile.length - 1, (u, v, i, j) => {
      const [r, dy, tint = 1] = profile[j]
      const l = profile[max(0, j - 1)], h = profile[min(profile.length - 1, j + 1)]
      const a = sin(u * TAU), b = cos(u * TAU)
      const norm = new THREE.Vector3(a * (h[1] - l[1]), l[0] - h[0], b * (h[1] - l[1]) / squeeze).normalize()
      return [x + a * max(.00001, r), y + dy, z + b * max(.00001, r) * squeeze, tint, norm.toArray()]
    }, radius * TAU, height)
  }
  disc(mat, x, y, z, radius, depth, sides = 12) {
    this.rod(mat, [x, y, z - depth * .5], [x, y, z + depth * .5], radius, sides, true)
  }
  ring(mat, x, y, z, r, tr, sides = 20, seg = 5) {
    this.tube(mat, Array.from({ length: sides + 1 }, (_, i) => [x + r * cos(TAU * i / sides), y + r * sin(TAU * i / sides), z]), tr, seg)
  }
  build(kind) {
    const group = new THREE.Group()
    group.name = 'Ward-' + kind
    this.buffers.forEach(({ pos, uv, rgb, idx, normals }, i) => {
      if (!idx.length) return
      const g = new THREE.BufferGeometry()
      g.setIndex(idx)
      for (const [name, array, size] of [['position', pos, 3], ['uv', uv, 2], ['color', rgb, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(array, size))
      g.computeVertexNormals()
      const n = g.attributes.normal
      for (let j = 0; j < normals.length; j += 4) n.setXYZ(normals[j], normals[j + 1], normals[j + 2], normals[j + 3])
      const mesh = new THREE.Mesh(g, materials()[i])
      mesh.castShadow = mesh.receiveShadow = true
      mesh.name = kind + '-' + mesh.material.name
      group.add(mesh)
    })
    return group
  }
}

// Common hospital equipment fittings
function caster(m, x, z, r, yaw = 0, full = true) {
  m.at([x, r, z], [0, yaw, 0], () => {
    m.at([0, 0, r * .16], [0, RIGHT, 0], () => {
      m.disc(rubber, 0, 0, 0, r, r * .57, full ? 12 : 8)
      m.disc(iron, 0, 0, 0, r * .65, r * .586, 7)
      for (const k of SIDES) m.rod(nickel, [0, 0, k * r * .38], [r * .19, r * 1.22, k * r * .38], r * .139, 5)
      if (full) m.disc(tarnish, 0, 0, 0, r * .255, r * 1.08, 6)
    })
    m.rod(iron, [0, r * 1.05, 0], [0, r * 1.77, 0], r * .48, 7, true)
  })
}

function pull(m, x, y, z, width, mat = tarnish) {
  for (const k of SIDES) m.disc(mat, x + k * width / 2, y, z, .014, .008, 7)
  m.bent(mat, [[x - width / 2, y, z], [x - width / 2, y - .014, z + .027], [x + width / 2, y - .014, z + .027], [x + width / 2, y, z]], .0058, .018, 6)
}

function vial(m, x, y, z, r = .04, h = .155, kind = 0, simple = false, inverted = false) {
  const mat = [swatch(1, 0x884218, 2), swatch(1, 0x405b43, 2), swatch(11, 0xc7d1c4), swatch(1, 0x4f2c16, 2)][kind]
  const cap = [iron, swatch(2, 0x91241d), enamel, bakelite][kind]
  const neck = kind === 2 ? .79 : .52, body = kind === 2 ? .796 : .67
  const n = simple ? 7 : 11
  m.lathe(mat, x, y, z, [[r * .93, 0, .41], [r, h * .061], [r, body * h], [r * neck, h * .805], [r * neck, h * .92]], n)
  m.lathe(cap, x, y, z, [[r * (neck + .118), h * .85, .52], [r * (neck + .118), h], [0, h]], n)
  m.surface(label(kind), simple ? 4 : 8, 1, (u, v) => {
    const a = (u - .5) * 2.793
    const dr = r + .0014
    return [x + dr * sin(a), y + h * (.173 + .397 * v), z + dr * cos(a), .84 + .16 * v, null, inverted ? 1 - u : u, inverted ? 1 - v : v]
  })
}

// Quilted pillow with hand-sewn, pinched seams.
function pillow(m, x, y, z, yaw) {
  m.at([x, y, z], [0, yaw, 0], () => {
    const shape = (u, v, upper) => {
      const a = u * 2 - 1, b = v * 2 - 1
      const width = .331 - .023 * bell(a / .4) * abs(b) + .012 * cos(b * 5)
      const depth = .204 - .02 * bell(b / .4) * abs(a) + .009 * sin(a * 8)
      const fullness = (max(0, 1 - a * a) * max(0, 1 - b * b)) ** .42
      const folds = (.006 * cos(26 * a + 6 * b) + .003 * sin(a * 42 - 7 * b)) * abs(b) + .005 * sin(14 * b + 3 * a) * abs(a)
      const height = upper ? .032 + .12 * fullness + folds - .042 * bell(a / .45) * bell((b + .04) / .69) : .032 * (1 - fullness) - .009
      return [width * a, height, -depth * b, .72 + fullness * .26 + folds * 6]
    }
    m.surface(plaster, 26, 16, (u, v) => shape(u, v, true))
    m.surface(plaster, 10, 6, (u, v) => shape(u, v, false), .66, .4, true)
    for (const k of [0, 1]) for (const side of [true, false]) {
      const path = []
      for (let i = 0; i <= 14; i++) {
        const u = i / 14
        path.push((side ? shape(k, u, true) : shape(u, k, true)).slice(0, 3))
      }
      m.tube(swatch(5, 0xbfa988), path, .0057, 4)
    }
  })
}

function drape(m, occupied, y, width) {
  // Surface is sampled over the mattress and continued below the rail. The
  // upper envelope of resting limbs creates silhouette, tension and folds.
  const roll = m.range(-.074, .074), phase = m.range(0, TAU), r = m.range(.65, 1)
  const blood = occupied || m.random() < .18
  const shift = m.range(0, .999)
  const cloth = blood ? 14 : m.pick([4, 4, 4, 5])
  const w = m.range(417, 487), h = !blood && shift > .71 ? 227 : m.range(408, 488)
  const reverse = blood && m.random() < .5
  const sheet = swatch(cloth, m.pick([0xf8f4e9, 0xeef2ec, 0xffedd5]), 3,
    [12 + m.range(0, 484 - w) + (reverse ? w : 0), 9 + m.range(0, h > 300 ? 488 - h : 40), reverse ? -w : w, h])
  const straps = occupied ? [24, 43] : []
  const shape = (u, v) => {
    const a = (u - .112) / .774, b = (v - .055) / (occupied ? .89 : .945)
    const slope = mix(-1, 1, clamp(a)), side = max(0, -a, a - 1)
    const end = max(0, -b, b - 1)
    const h = occupied ? -.949 : -.492 + roll + .075 * slope + .039 * sin(6 * slope + phase)
    let z = mix(.954, h, clamp(b))
    let x = width * slope
    const pleat = sin(z * 25 + phase) + .55 * sin(44 * z - phase) + .25 * cos(z * 63)
    x += (slope > 0 ? 1 : -1) * side * (.097 + pleat * .047 + .019 * sin(z * 15 + side * 63))
    z += (b > 1 ? -1 : 1) * end * (.183 + .084 * sin(x * 31 + phase))
    const sag = hypot(1.681 * side * (r + .19 * cos(4 * z + phase)), 2.4 * end * (.9 + .11 * sin(x * 15 + phase))) * (occupied ? 1.18 : .97)
    const fold = .007 * sin(z * 17 + x * 12 + phase) + .005 * sin(x * 33 - z * 8 + 2 * sin(z * 5)) + .0038 * cos(z * 48 - x * 11) + .0028 * sin(z * 39 + x * 58)
    let height = .046, shade = .9
    if (occupied) {
      const raised = (cx, cz, rx, rz, dy) => dy * bell((x - cx) / rx) * bell((z - cz) / rz)
      // Soft longitudinal contours keep the sheet taut where it bridges
      // the face, folded arms and feet but slack at the sides of the bier.
      const head = raised(-.018, -.737, .132, .183, .196)
        + raised(-.036, -.727, .034, .045, .037)
        + raised(-.023, -.647, .083, .054, .022)
      const shoulder = raised(.011, -.449, .239, .101, .052)
      const chest = raised(.011, -.301, .252, .328, .204)
      const stomach = raised(-.022, .021, .231, .285, .13)
      const arms = raised(.163, -.142, .074, .185, .052)
        + raised(-.171, -.147, .083, .232, .056)
        + raised(.028, -.108 + x * .231, .156, .081, .047)
      const legs = raised(.079, .319, .109, .415, .108)
        + raised(-.064, .365, .124, .436, .124)
        + raised(.086, .29, .073, .105, .044)
      const feet = raised(-.063, .755, .077, .145, .117)
        + raised(.058, .775, .089, .134, .166)
      const relief = .61 * max(head, chest, stomach, legs, feet)
        + .39 * (head + chest + stomach + legs + feet)
        + shoulder + .64 * arms
      height += relief
      const tension = cos(atan2(z + .71, x) * 15 + z * 15)
      const gathering = cos(atan2(z - .762, x - .034) * 19 - z * 8)
      height += .008 * (tension * bell((z + .72) / .161) + gathering * bell((z - .75) / .208)) * clamp(.92 - relief * 2.8)
      shade += relief * .36
      for (const j of straps) {
        const tension = bell((v * 76 - j) / 1.41)
        height -= tension * .016
        shade -= tension * .173
      }
    } else {
      const turned = bell((b - .918) / .069)
      const stripe = x + .193 * sin(z * 2.7 + phase) + .154
      const pleats = .058 * bell(stripe / .132) + .026 * bell((stripe - .154) / .053) + .031 * bell((stripe + .172) / .088)
      height += .049 * turned + .013 * cos(x * 16 + z * 7) + pleats * (.75 + .31 * cos(z * 6))
      shade -= .11 * bell((b - .798) / .036)
    }
    height = (height + fold) * (1 - clamp(side * 6 + end * 8)) - sag
    // Soft crease shadows, including the hems that curl under the frame.
    const pinch = max(bell((side - .064) / .023), bell((end - .04) / .016))
    shade -= .089 * pinch + .072 * abs(slope) ** 5
    shade += 8.3 * fold - .19 * clamp(sag * 4) + .056 * sin(z * 24 + x * 9)
    return [x, y + height, z, max(.39, shade)]
  }
  m.surface(sheet, occupied ? 48 : 40, occupied ? 76 : 58, shape)
  if (!occupied) {
    m.surface(swatch(5, 0xd0c8b1, 3), 40, 4, (u, v) => {
      const [x, py, z, shade] = shape(u, 1 - v * .107)
      return [x, py + .006 + .018 * sin(PI * v), z - .008 * cos(PI * v), shade]
    }, .91, .18, true)
  }
  // Tight retainer belts follow the same deformed surface, including its
  // side folds. Stitch darkening and the buckle shadows are vertex-tinted.
  for (const j of straps) {
    const band = (u, v) => {
      const [x, py, z, shade] = shape(u, (j + 2 * v - 1) / 76)
      const off = clamp((abs(u - .5) - .331) * 17)
      return [x + .006 * Math.sign(x) * off, py + .006 - .004 * off, z, shade * (.82 + .24 * sin(PI * v))]
    }
    m.surface(swatch(7, 0x5c3e2b, 3), 48, 2, band, .72, .052)
    const [x, py, z] = band(.5, .5)
    const roll = atan2(band(.536, .5)[1] - band(.464, .5)[1], .063)
    const tilt = atan2(band(.5, 1)[1] - band(.5, 0)[1], .056)
    m.at([x, py + .006, z], [tilt, 0, roll], () => {
      for (const k of SIDES) {
        m.box(tarnish, k * .033, 0, 0, .006, .009, .067)
        m.box(tarnish, 0, 0, k * .031, .067, .008, .006)
      }
      m.box(brass, .016, .004, 0, .038, .004, .003)
      m.box(iron, 0, .002, 0, .006, .011, .062)
    })
  }
}

function bed(m) {
  const color = m.pick([enamel, swatch(0, 0xdce5e1), mint])
  for (const k of SIDES) {
    const z = k * .98, y = k === -1 ? 1.122 : .862
    for (const s of SIDES) {
      const x = s * .431
      caster(m, x, z, .051, m.range(-.47, .47))
      m.rod(iron, [x, .127, z], [x, .209, z], .026, 8, true)
      m.rod(color, [x, .196, z], [x, .561, z], .023, 9, true)
      m.rod(nickel, [x, .429, z], [x, .518, z], .028, 7)
    }
    m.bent(color, [[-.431, .56, z], [-.431, y, z], [.431, y, z], [.431, .56, z]], .021, .105, 9, false, 4)
    for (let s = -3; s <= 3; s++) m.rod(color, [s * .103, .505, z], [s * .103, y - .015, z], .0086, 6)
    m.rod(color, [-.43, .517, z], [.43, .517, z], .017, 7)
    m.rod(iron, [-.434, .278, z], [.434, .278, z], .011, 6)
    m.box(color, .423 * k, .454, 0, .05, .077, 1.96, .005)
    m.rod(iron, [.425 * k, .445, -.926], [.425 * k, .193, -.732], .011, 5)
    m.rod(iron, [.425 * k, .193, -.732], [.425 * k, .193, .703], .011, 5)
    m.rod(iron, [.425 * k, .193, .703], [.425 * k, .445, .926], .011, 5)
  }
  for (let j = -6; j <= 6; j++) m.box(iron, 0, .458, j * .135, .87, .023, .08)
  m.box(ticking, 0, .558, 0, .917, .139, 1.907, .042)
  for (const s of SIDES) for (const y of [.513, .606]) m.rod(swatch(6, 0xbaa992), [s * .456, y, -.895], [s * .456, y, .895], .005, 5)
  pillow(m, m.range(-.04, .04), .622, -.719, m.range(-.143, .143))
  drape(m, false, .624, .458)
  for (const x of [.106, .206]) m.rod(iron, [x, .754, .982], [x, .754, 1.009], .004, 5)
  m.box(iron, .164, .752, 1.005, .174, .083, .012, .003)
  m.plaque(inventory, .164, .752, 1.012, .159, .072)
}

function gurney(m) {
  for (const k of SIDES) {
    const x = k * .277, z = k * .834
    for (const s of SIDES) {
      caster(m, x, s * .834, .066, m.range(-.56, .56))
      m.rod(nickel, [x, .156, s * .834], [x, .702, s * .834], .0195, 9)
      m.rod(iron, [x, .162, s * .834], [x, .251, s * .834], .026, 8)
      m.rod(nickel, [x, .216, s * .77], [x, .668, -s * .77], .011, 6)
    }
    m.rod(nickel, [x, .211, -.834], [x, .211, .834], .019, 8)
    m.rod(iron, [-.28, .208, z], [.28, .208, z], .019, 7)
    m.rod(nickel, [x, .654, -.903], [x, .654, .903], .022, 7)
    m.bent(nickel, [[-.278, .663, z], [-.278, .886, k * .972], [.278, .886, k * .972], [.278, .663, z]], .017, .076, 8)
  }
  for (let i = -7; i <= 7; i++) m.rod(iron, [-.28, .212, i * .102], [.28, .212, i * .102], .006, 5)
  m.box(enamel, 0, .706, 0, .667, .06, 1.892, .014)
  m.box(swatch(7, 0x454034), 0, .758, 0, .652, .056, 1.871, .022)
  drape(m, true, .777, .334)
  m.bent(tarnish, [[.15, .876, .973], [.154, .846, .995], [.177, .812, .996]], .0022, .01, 4)
  m.at([.182, .771, .997], [0, 0, -.112], () => {
    m.box(page, 0, 0, 0, .069, .093, .002)
    m.disc(tarnish, 0, .035, 0, .004, .003, 6)
  })
}

function wheelchair(m) {
  const hide = swatch(7, m.pick([0x68452c, 0x213735, 0x513422, 0x2c2520]))
  for (const k of SIDES) {
    const x = k * .217
    m.at([k * .302, .302, -.174], [0, k * RIGHT, 0], () => {
      m.ring(rubber, 0, 0, 0, .284, .018, 32, 7)
      m.ring(nickel, 0, 0, 0, .265, .008, 28)
      m.ring(nickel, 0, 0, .041, .246, .009, 28)
      m.disc(iron, 0, 0, -.031, .026, .147, 9)
      m.disc(nickel, 0, 0, .044, .0165, .012, 8)
      for (let j = 0; j < 24; j++) {
        const a = j * TAU / 24, b = a + (j % 2 === 0 ? .28 : -.28)
        m.rod(nickel, [.024 * cos(b), .024 * sin(b), (j % 2 ? 1 : -1) * .018], [.265 * cos(a), .265 * sin(a), 0], .00175, 4)
        if (!(j % 4)) m.rod(nickel, [.246 * cos(a), .246 * sin(a), .041], [.265 * cos(a), .265 * sin(a), 0], .005, 5)
      }
    })
    caster(m, k * .224, .197, .081, k * .26)
    m.bent(nickel, [[x, .177, .195], [x, .444, .166], [x, .442, -.315], [x, .969, -.41], [x, .964, -.487]], .0135, .051, 8)
    m.bent(nickel, [[x, .177, .201], [x, .222, -.305], [x, .47, -.309]], .012, .034, 7)
    m.bent(nickel, [[x, .483, .14], [x, .694, .14], [x, .694, -.292], [x, .444, -.3]], .0125, .051, 7)
    m.rod(rubber, [x, .963, -.397], [x, .963, -.478], .0215, 8, true)
    m.box(hide, x + k * .01, .718, -.046, .061, .053, .369, .017)
    m.box(iron, x, .573, -.061, .009, .19, .361, .003)
    m.rod(nickel, [x, .312, -.171], [x, .22, -.17], .015, 6)
    m.rod(nickel, [x, .43, .083], [-x, .224, .03], .012, 6)
    m.rod(nickel, [x, .43, -.21], [-x, .224, -.166], .012, 6)
    m.rod(iron, [x, .387, .129], [x + .037 * k, .514, .176], .0065, 5)
    m.rod(rubber, [x + .037 * k, .514, .176], [x + .045 * k, .561, .196], .012, 6, true)
    m.bent(nickel, [[x, .436, .051], [x, .436, .201], [x * .854, .105, .374], [k * .057, .104, .371]], .0118, .047, 7)
    m.at([k * .119, .114, .399], [-.168, 0, .04 * k], () => {
      m.box(rubber, 0, 0, 0, .177, .02, .173, .005)
      for (let i = -2; i <= 2; i++) m.box(iron, 0, .012, i * .029, .153, .004, .005)
    })
    for (let i = 0; i < 5; i++) m.disc(nickel, x, .537 + i * .092, -.293 - i * .016, .007, .011, 6)
  }
  // Double stitched vinyl sling, gently deformed by years of use.
  const seat = swatch(7, hide.color, 3)
  m.surface(seat, 18, 9, (u, v) => {
    const a = u * 2 - 1
    const crease = .008 * cos((v + u * .4) * 19) * abs(a)
    return [a * .222, .466 - .045 * (1 - a * a) + crease * .69, .151 - .452 * v, .91 - .15 * v + crease * 8]
  })
  m.surface(seat, 17, 10, (u, v) => {
    const a = 2 * u - 1
    return [a * .219, .456 + .446 * v + .023 * a * a, -.289 - .08 * v - .046 * (1 - a * a) + .005 * sin(22 * v + a * 3), .75 + .22 * v]
  })
  m.rod(hide, [-.196, .228, .29], [.196, .228, .29], .027, 6)
  m.rod(hide, [-.217, .475, -.283], [.217, .475, -.283], .022, 7)
  // Faded pocket on the outer backrest and a slack leather retaining band.
  m.surface(seat, 13, 6, (u, v) => {
    const x = u * 2 - 1
    return [.161 * x, .527 + .211 * v - .007 * (1 - x*x), -.329 - .035 * v - .059 * (1 - x*x) - .034 * v * (1 - x*x), .73 + .19 * v]
  }, .322, .211, true)
  m.bent(hide, [[-.161, .73, -.362], [0, .72, -.452], [.161, .73, -.362]], .005, .12, 5)
  for (const k of SIDES) m.rod(iron, [k * .16, .523, -.329], [k * .16, .735, -.363], .005, 5)
  m.surface(swatch(7, 0x453426, 3), 17, 1, (u, v) => {
    const a = u * 2 - 1
    return [.216 * a, .536 + .123 * a * a + .043 * v, -.013 + .081 * (1 - a * a), .88 + .083 * v]
  }, .46, .043)
  m.box(tarnish, 0, .557, .07, .064, .052, .011, .003)
  m.box(iron, 0, .557, .077, .038, .034, .007)
  for (const k of SIDES) m.box(iron, k * .218, .666, -.013, .021, .046, .032, .004)
}

function iv(m) {
  for (let j = 0; j < 5; j++) m.at([0, 0, 0], [0, j * TAU / 5, 0], () => {
    caster(m, 0, .196, .032, -.11, false)
    m.bent(enamel, [[0, .148, 0], [0, .133, .126], [0, .118, .196], [0, .082, .196]], .0128, .026, 6)
  })
  m.lathe(iron, 0, 0, 0, [[.035, .085], [.038, .171], [.025, .188], [.022, .235]], 10)
  m.rod(nickel, [0, .207, 0], [0, 1.26, 0], .014, 8)
  m.rod(nickel, [0, 1.23, 0], [0, 2.013, 0], .008, 8)
  m.lathe(iron, 0, 1.22, 0, [[.022, 0], [.022, .049], [.013, .057], [.013, .072]], 9)
  m.disc(iron, 0, 1.24, .029, .011, .025, 7)
  m.disc(bakelite, 0, 1.24, .044, .021, .014, 8)
  for (let j = 0; j < 4; j++) m.at([0, 0, 0], [0, j * RIGHT, 0], () => {
    m.bent(nickel, [[0, 1.925, 0], [0, 2.021, 0], [.118, 2.021, 0], [.147, 1.951, 0], [.187, 1.957, 0], [.191, 1.99, 0]], .0053, .028, 6, true)
  })
  m.at([.161, 1.693, 0], [0, 0, -.059], () => {
    m.at([0, .193, 0], [0, 0, PI], () => vial(m, 0, 0, 0, .045, .179, 2, false, true))
    for (const k of SIDES) m.bent(tarnish, [[0, .264, 0], [k * .047, .201, 0], [k * .047, .067, 0], [0, .056, 0]], .0025, .021, 4)
    m.rod(iron, [0, .014, 0], [0, -.025, 0], .0052, 6)
    m.rod(plaster, [0, -.025, 0], [0, -.079, 0], .01, 7)
    m.rod(iron, [-.186, -.392, .022], [-.194, -.414, .023], .006, 6, true)
    m.rod(nickel, [-.186, -.392, .022], [-.175, -.362, .021], .0016, 4)
    m.box(swatch(0, 0xaa5336), .013, -.403, .021, .018, .048, .019, .004)
    m.bent(swatch(0, 0xa99577), [[0, -.077, 0], [.006, -.416, .024], [.073, -.959, .081], [.039, -1.239, .112], [-.112, -1.289, .098], [-.205, -.983, .088], [-.207, -.428, .031], [-.186, -.392, .022]], .0031, .15, 5, true, 5)
  })
}

function cabinet(m) {
  const coat = m.pick([mint, swatch(0, 0xe1e5d2), swatch(8, 0xcbdacb)])
  for (const x of [-.491, .491]) for (const z of [-.162, .162]) {
    m.box(iron, x, .063, z, .058, .126, .055, .003)
    m.box(coat, x, .085, z, .062, .08, .06)
  }
  m.box(coat, 0, 1.023, -.206, 1.058, 1.792, .024)
  m.box(swatch(8, 0x6d786c), 0, 1.408, -.193, 1.018, .977, .003)
  m.box(black, 0, .524, .136, 1.024, .785, .059)
  for (const k of SIDES) m.box(coat, k * .52, 1.02, -.009, .034, 1.818, .425, .003)
  for (const y of [.135, .904, 1.914]) m.box(coat, 0, y, -.009, 1.09, .068, .439, .009)
  m.box(iron, 0, 1.891, -.007, 1.054, .019, .416)
  for (const k of SIDES) {
    const x = k * .25
    m.box(coat, x, .432, .178, .493, .516, .031, .005)
    m.box(coat, x, .784, .178, .493, .16, .031, .003)
    for (let j = 0; j < 5; j++) {
      const y = .264 + .031 * j
      m.box(iron, x, y, .194, .304, .011, .003)
      m.box(coat, x, y + .008, .198, .308, .009, .008)
    }
    for (const y of [.24, .621]) m.rod(tarnish, [k * .493, y - .034, .199], [k * .493, y + .034, .199], .0084, 7, true)
    pull(m, x, .786, .196, .133, nickel)
    m.disc(iron, k * .055, .626, .202, .017, .013, 8)
    m.disc(nickel, k * .055, .626, .219, .0145, .018, 8)
    // The upper panes are mostly gone. Retain a few irregular glass teeth.
    const broken = swatch(1, 0x89a699, 2)
    for (const j of SIDES) m.box(coat, x + j * .224, 1.41, .172, .047, .948, .042, .004)
    for (const y of [.963, 1.85]) m.box(coat, x, y, .173, .409, .056, .042, .003)
    for (const j of SIDES) {
      const z = .166, y = j === 1 ? 1.824 : .987
      const heights = Array.from({ length: 8 }, (_, i) => m.range(.008, .092) * (i === 0 || i === 7 ? 1.51 : .53))
      m.surface(broken, 7, 1, (u, v, i) => [x + (u - .5) * .412, y - j * heights[i] * v, z + .0009 * sin(i * 1.5), .84 + .13 * v], .41, .093, j === 1)
    }
    m.bent(nickel, [[k * .026, 1.204, .195], [k * .026, 1.204, .224], [k * .026, 1.351, .224], [k * .026, 1.351, .195]], .0055, .026, 6)
  }
  for (let j = 0; j < 3; j++) {
    const y = .939 + .299 * j
    if (j) m.box(enamel, 0, y - .013, -.023, 1.006, .026, .347, .003, .74)
    for (const k of SIDES) {
      const x = k * .242
      const type = (j + (k === 1 ? 1 : 0)) % 3
      if (type === 1) {
        const ages = m.pick([0xcddbaa, 0xb4ae9b, 0xe6d7a6])
        for (let c = -1; c <= 1; c++) {
          const h = m.range(.115, .238)
          m.box(swatch(0, ages, 0), x + c * .118, y + h / 2, -.027, .114, h, .19)
          m.plaque(label((j + c + 1) % 4), x + c * .118, y + h * .63, .0687, .101, .054)
        }
      } else {
        const count = type === 0 ? 4 : 3
        for (let i = 0; i < count; i++) {
          const w = .391 / count
          const xx = x + (i - (count - 1) * .5) * w
          const h = m.range(.108, .224)
          if (m.random() < .79) vial(m, xx, y, -.104, w * .413, h * 1.11, m.pick([0, 1, 3]), true)
          m.at([xx, y, m.range(.023, .07)], [0, m.range(-.67, .67), 0], () => {
            vial(m, 0, 0, 0, w * .414, m.range(.126, .215), m.pick([0, 1, 2, 3]), i % 2 === 0)
          })
        }
      }
    }
  }
  m.at([-.254, .554, .195], [0, 0, -.038], () => m.plaque(caution, 0, 0, 0, .238, .113))
  m.plaque(inventory, .382, .618, .195, .143, .068)
}

function desk(m) {
  const wood = swatch(3, m.pick([0xa87653, 0x905f42, 0xb48d5e]))
  const panel = swatch(13, 0x9b6b49)
  // Flat useable worktop at y = .82.
  m.box(wood, 0, .791, 0, 1.65, .058, .78, .012)
  m.box(mahogany, 0, .755, -.009, 1.591, .024, .723, .006, .76)
  m.box(panel, 0, .531, -.328, 1.546, .433, .042, .004)
  m.box(black, 0, .681, .253, .772, .129, .061)
  m.box(wood, 0, .681, .31, .757, .118, .038, .006)
  pull(m, 0, .696, .332, .172)
  for (const k of SIDES) {
    const x = k * .578
    for (const sx of SIDES) for (const sz of SIDES) {
      const xx = x + .165 * sx, z = .301 * sz
      m.box(wood, xx, .383, z, .063, .752, .061, .006)
      m.box(tarnish, xx, .023, z, .065, .046, .064)
    }
    m.box(panel, x, .431, -.03, .377, .61, .634, .008)
    m.box(black, x, .432, .289, .34, .609, .021)
    for (let i = 0; i < 3; i++) {
      const y = .239 + i * .201, z = .309 + (i === 1 && k === -1 ? .017 : 0)
      if (z > .32) {
        m.box(teak, x, y, .317, .308, .141, .04)
        m.box(page, x, y + .079, .304, .262, .012, .048)
      }
      m.box(wood, x, y, z, .309, .189, .042, .007)
      m.box(panel, x, y, z + .021, .26, .139, .006, .002)
      pull(m, x, y + .005, z + .028, .138)
      m.disc(tarnish, x, y + .05, z + .028, .011, .007, 6)
      m.disc(black, x, y + .05, z + .032, .004, .003, 6)
    }
    m.box(wood, x, .128, -.006, .394, .059, .675, .004)
    for (const u of SIDES) m.box(mahogany, x + .19 * u, .399, -.014, .012, .413, .448)
  }
}

function chair(m) {
  const wood = swatch(3, m.pick([0xa47853, 0xb28b6b, 0x80593e]))
  for (const k of SIDES) {
    const x = k * .186
    m.at([x, .219, .168], [.09, 0, k * .073], () => m.box(wood, 0, 0, 0, .049, .433, .047, .006))
    m.at([x, .225, -.179], [-.027, 0, k * .052], () => m.box(wood, 0, 0, 0, .048, .447, .047, .006))
    m.at([x, .677, -.205], [-.147, 0, k * -.032], () => m.box(wood, 0, 0, 0, .05, .522, .043, .007))
    m.box(mahogany, x, .182, .004, .029, .035, .36, .004)
    m.box(wood, 0, .373, .179 * k, .366, .076, .032, .004)
    m.box(mahogany, x, .373, .012, .03, .07, .372)
    m.disc(tarnish, x, .373, .198, .0061, .009, 7)
  }
  m.rod(mahogany, [-.192, .146, -.032], [.192, .146, -.032], .015, 7)
  m.box(wood, 0, .433, .012, .472, .049, .428, .017)
  m.box(mahogany, 0, .453, .012, .44, .015, .401, .005)
  m.at([0, .674, -.206], [-.147, 0, 0], () => {
    m.box(wood, 0, .21, 0, .44, .111, .045, .01)
    m.box(wood, 0, -.171, 0, .348, .053, .038, .004)
    for (let i = -2; i <= 2; i++) m.box(teak, .063 * i, .001, -.007 * (1 - abs(i) * .5), .031, .341, .019, .004)
    for (const k of SIDES) m.disc(tarnish, k * .183, .224, .024, .007, .006, 7)
  })
}

function folders(m, x, y, z, w, count) {
  for (let i = 0; i < count; i++) {
    const paper = swatch(10, m.pick([0xc6bfa2, 0xd3c9b4, 0xe9e6cc, 0xecdbaf, 0xb6ac90]))
    m.at([x + m.range(-.017, .012), y + i * .041, z + m.range(-.013, .02)], [0, m.range(-.092, .092), 0], () => {
      m.box(paper, 0, .019, 0, w, .038, .319)
      m.box(swatch(0, 0xd6c6a3, 0), 0, .017, .003, w - .012, .029, .317)
      for (const k of SIDES) m.box(tarnish, .276 * w * k, .02, .002, .003, .041, .327)
    })
  }
}

function records(m, x, y, z, count, lean) {
  for (let i = 0; i < count; i++) {
    const cover = swatch(7, m.pick([0x77584c, 0x384c45, 0x826b42, 0x37424a, 0x454734]))
    const offset = (i - (count - 1) / 2) * .067
    const height = m.range(.282, .341)
    m.at([x + offset, y, z + m.range(-.021, .024)], [0, m.range(-.015, .015), i === count - 1 ? lean : 0], () => {
      m.box(cover, 0, height / 2, 0, .063, height, .278)
      m.box(swatch(0, 0xc4b48d, 0), 0, height - .014, -.005, .052, .029, .25)
      m.box(cover, 0, height * .5, .139, .064, height, .013)
      m.plaque(binderTag(m.pick([0, 1, 2, 3])), 0, height * .653, .146, .047, .178)
      m.disc(tarnish, 0, .06, .146, .014, .002, 7)
      m.disc(black, 0, .06, .148, .009, .002, 7)
    })
  }
}

function shelf(m) {
  const frame = m.pick([swatch(8, 0x9aa49c), swatch(0, 0xa5b9bb), swatch(0, 0x949392)])
  const levels = [.12, .579, 1.046, 1.504, 1.973]
  for (const sx of SIDES) for (const sz of SIDES) {
    const x = sx * .629, z = sz * .226
    m.box(frame, x, 1.025, z, .041, 2.046, .042, .003)
    m.box(iron, x, .012, z, .042, .024, .045)
    if (sz === 1) for (let i = 0; i < 28; i++) {
      m.box(iron, x, .068 + i * .071, .247, .009, .018, .002)
    }
  }
  for (const k of SIDES) m.rod(iron, [k * .612, .139, -.219], [-k * .612, 1.978, -.219], .008, 5)
  for (const y of levels) {
    m.box(frame, 0, y - .025, 0, 1.25, .05, .46, .004, .87)
    m.box(iron, 0, y - .044, .23, 1.226, .008, .003)
    for (const k of SIDES) m.disc(nickel, k * .628, y - .026, .248, .009, .004, 6)
  }
  for (let j = 0; j < 4; j++) {
    const y = levels[j]
    for (let k = 0; k < 3; k++) {
      const x = (k - 1) * .399, v = (j + k * 2) % 4
      if (v === 1) {
        const count = m.pick([3, 4, 5])
        records(m, x - .034, y, .019, count, count < 5 ? -.203 : -.079)
      } else if (v === 2) folders(m, x, y, 0, .324, m.pick([3, 5, 7]))
      else {
        const h = m.range(.216, .326)
        const cardboard = swatch(9, m.pick([0xd8cab4, 0xe3d5b8, 0xe6cc9d, 0xcac0a9]))
        m.at([x, y, m.range(-.013, .016)], [0, m.range(-.05, .05), 0], () => {
          m.box(cardboard, 0, h / 2, 0, .351, h, .371)
          m.box(cardboard, 0, h - .015, 0, .363, .043, .382)
          m.box(black, 0, h * .667, .185, .085, .022, .005)
          m.plaque(m.random() < .4 ? inventory : page, -.083, h * .418, .186, .124, .105)
        })
      }
    }
  }
}

function bench(m) {
  const seat = swatch(7, m.pick([0x588079, 0x527170, 0x84543c, 0x567769]))
  for (const k of SIDES) {
    const x = k * .675
    m.box(iron, x, .211, .008, .064, .321, .064, .005)
    m.box(nickel, x, .054, 0, .073, .053, .492, .006)
    for (const s of SIDES) m.box(rubber, x, .0185, .201 * s, .078, .037, .073)
  }
  m.box(iron, 0, .339, .01, 1.74, .071, .084, .008)
  for (const x of [-.573, 0, .573]) {
    m.at([x, .443, -.178], [-.202, 0, 0], () => {
      m.box(iron, 0, .19, -.023, .507, .363, .062, .02)
      m.box(seat, 0, .201, .014, .512, .37, .089, .037)
      for (let j = -3; j <= 3; j++) m.box(swatch(7, 0x334340), j * .061, .203, .058, .002, .281, .003)
    })
    m.at([x, .419, .047], [-.054, 0, 0], () => {
      m.box(iron, 0, -.031, 0, .517, .051, .448, .017)
      m.box(seat, 0, .009, 0, .514, .079, .449, .034)
      for (let j = -3; j <= 3; j++) m.box(swatch(7, 0x3f4845), j * .061, .048, -.01, .002, .002, .364)
    })
    for (const k of SIDES) {
      const xx = x + k * .192
      m.bent(nickel, [[xx, .769, -.292], [xx, .343, -.197], [xx, .349, .231]], .016, .077, 7)
    }
  }
  for (const k of SIDES) {
    const x = k * .859
    m.bent(nickel, [[x, .375, .017], [x, .368, .162], [x, .621, .162], [x, .621, -.15], [x, .35, -.15]], .017, .047, 8)
    m.box(rubber, x, .638, .009, .068, .039, .307, .014)
  }
}

function cart(m) {
  for (const x of [-.349, .349]) for (const z of [-.182, .182]) {
    caster(m, x, z, .045, m.range(-.416, .416))
    m.rod(nickel, [x, .114, z], [x, .844, z], .014, 8, true)
    m.rod(iron, [x, .106, z], [x, .173, z], .019, 7)
  }
  for (const y of [.253, .754]) {
    m.box(mint, 0, y - .016, 0, .724, .032, .416, .008)
    for (const k of SIDES) {
      m.box(enamel, 0, y + .019, .202 * k, .721, .043, .013)
      m.box(enamel, k * .354, y + .019, 0, .013, .043, .411)
      m.rod(nickel, [-.349, y + .071, .182 * k], [.349, y + .071, .182 * k], .006, 6)
    }
  }
  for (const k of SIDES) m.bent(nickel, [[k * .349, .733, -.182], [k * .399, .927, -.182], [k * .399, .927, .182], [k * .349, .733, .182]], .0115, .069, 7)
  // Lower shelf with a wash pan and folded dressing packs.
  m.lathe(enamel, -.149, .254, 0, [[.103, 0], [.117, .02], [.146, .104], [.146, .116], [.136, .116], [.106, .019], [0, .014, .6]], 16)
  for (let i = 0; i < 3; i++) m.box(swatch(5, 0xe8d9bf), .174, .289 + i * .062, -.009 + .007 * i, .214, .067, .253, .011)
  m.box(iron, .113, .645, 0, .44, .167, .376, .007)
  m.box(mint, .113, .646, .195, .418, .154, .023, .006)
  pull(m, .113, .66, .207, .113)
  vial(m, -.26, .755, -.093, .044, .17, 0)
  vial(m, -.149, .755, -.101, .038, .145, 2)
  vial(m, -.19, .755, .047, .046, .136, 1)
  m.box(enamel, .135, .766, -.006, .32, .022, .204, .009)
  // Browned antiseptic left to dry on an enamel tray.
  m.top(decal(4, 272, 284, 172, 119, 0xeee2cc, 1), .135, .7775, -.006, .301, .184)
  for (const k of SIDES) {
    m.box(nickel, .135, .785, -.006 + .099 * k, .315, .029, .007)
    m.box(nickel, .135 + k * .157, .785, -.006, .007, .029, .201)
  }
  m.at([.141, .784, -.011], [0, -.226, 0], () => {
    for (const k of SIDES) {
      m.rod(nickel, [-.086, .002 * k, k * .019], [.102, -.003 * k, k * -.017], .004, 5)
      m.at([-.103, .002 * k, k * .026], [RIGHT, 0, 0], () => m.ring(nickel, 0, 0, 0, .018, .003, 10, 4))
    }
    m.rod(tarnish, [0, -.006, 0], [0, .008, 0], .005, 6, true)
  })
}

function sink(m) {
  // Continuous rolled rim, basin and outer shell, with a softened rectangle
  // in plan instead of a scaled oval. The drain remains genuinely recessed.
  const bowl = [
    [.091, .647, .079, .61], [.173, .677, .137, .81], [.259, .715, .178, .84],
    [.305, .789, .198, .96], [.327, .808, .203, 1], [.327, .86, .203, 1],
    [.318, .872, .199, 1], [.268, .874, .156, .98], [.249, .863, .146, .83],
    [.242, .828, .142, .83], [.212, .761, .121, .75], [.166, .731, .092, .67],
    [.099, .716, .064, .66], [.023, .706, .023, .55],
  ]
  m.surface(ceramic, 40, bowl.length - 1, (u, v, i, j) => {
    const [rx, y, rz, shade] = bowl[j]
    const a = u * TAU, s = sin(a), c = cos(a), p = j === bowl.length - 1 ? 1 : .563
    return [rx * Math.sign(s) * abs(s) ** p, y, .041 + rz * Math.sign(c) * abs(c) ** p, shade]
  }, 1.05, .46)
  m.box(ceramic, 0, .834, -.18, .637, .078, .134, .017)
  m.box(ceramic, 0, .884, -.232, .639, .276, .04, .014)
  m.lathe(iron, 0, .706, .041, [[.032, -.003], [.033, .001], [.023, .005], [.018, .005]], 15)
  m.lathe(black, 0, .706, .041, [[.021, .001], [0, .001]], 12)
  for (let i = -1; i <= 1; i++) m.rod(nickel, [-.015, .709, .041 + i * .008], [.015, .709, .041 + i * .008], .0015, 4)
  m.bent(nickel, [[0, .859, -.165], [0, 1.089, -.165], [0, 1.089, -.018], [0, 1.041, -.018]], .016, .074, 10)
  m.lathe(nickel, 0, .859, -.165, [[.043, 0], [.043, .02], [.024, .032], [.018, .112]], 12)
  m.rod(iron, [0, 1.041, -.018], [0, 1.025, -.018], .02, 9, true)
  for (const k of SIDES) {
    const x = .125 * k
    m.lathe(nickel, x, .87, -.171, [[.033, 0], [.033, .011], [.019, .018], [.014, .069]], 10)
    m.rod(nickel, [x - .039, .943, -.171], [x + .039, .943, -.171], .008, 7, true)
    m.rod(nickel, [x, .943, -.212], [x, .943, -.128], .008, 7, true)
    m.rod(swatch(0, k === 1 ? 0x52778c : 0x9c4b3b), [x, .942, -.171], [x, .954, -.171], .013, 8, true)
    m.rod(tarnish, [x, .817, -.171], [x, .45, -.171], .012, 8)
    m.bent(nickel, [[x, .46, -.171], [x, .423, -.171], [x, .423, -.248]], .015, .032, 7)
    m.rod(iron, [k * .26, .749, .094], [k * .26, .541, -.231], .013, 6)
    m.box(iron, k * .26, .672, -.235, .053, .275, .016)
  }
  m.bent(swatch(0, 0xbbb3a1), [[0, .683, .041], [0, .348, .041], [0, .348, -.103], [0, .497, -.103], [0, .497, -.246]], .027, .066, 10)
  for (const y of [.614, .532, .451]) m.rod(iron, [0, y, .041], [0, y + .023, .041], .031, 8)
}

function radiator(m) {
  const cast = m.pick([swatch(8, 0xc9c5b8), swatch(0, 0xdacdb0), swatch(0, 0xa69e8a)])
  for (const y of [.124, .681]) m.rod(iron, [-.518, y, 0], [.513, y, 0], .046, 8, true)
  for (let i = -5; i <= 5; i++) {
    const x = i * .091
    m.lathe(cast, x, 0, 0, [[0, .061], [.031, .074], [.04, .098], [.04, .143], [.032, .184], [.029, .591], [.04, .639], [.04, .707], [.028, .728], [0, .736]], 10, 2.23)
    for (const k of SIDES) m.bent(cast, [[x, .123, k * .056], [x, .156, k * .088], [x, .654, k * .088], [x, .684, k * .061]], .016, .027, 6, false, 2)
    if (abs(i) === 4) m.box(cast, x, .047, 0, .052, .094, .173, .01)
  }
  m.bent(tarnish, [[-.501, .68, 0], [-.571, .68, 0], [-.571, .011, 0]], .019, .038, 8)
  m.rod(nickel, [-.554, .68, 0], [-.504, .68, 0], .032, 6, true)
  m.bent(iron, [[.5, .124, 0], [.552, .124, 0], [.552, .009, 0]], .022, .04, 8)
  m.rod(tarnish, [.552, .124, 0], [.552, .192, 0], .013, 6)
  m.ring(swatch(0, 0xa34437), .552, .19, .018, .039, .007, 12)
  for (let i = 0; i < 3; i++) m.rod(iron, [.552, .19, .018], [.552 + .04 * cos(i * TAU / 3), .19 + .04 * sin(i * TAU / 3), .018], .004, 4)
}

// Bakelite rotary telephone with ten separate finger stops and a coiled cord.
function phone(m) {
  const shell = m.pick([bakelite, swatch(2, 0x4d4a40, 2)])
  m.box(black, 0, .009, .007, .19, .018, .194, .006)
  m.box(shell, 0, .032, .006, .204, .051, .21, .014)
  m.box(shell, 0, .059, -.045, .19, .079, .114, .017)
  m.at([0, .068, .034], [-1.144, 0, 0], () => {
    m.box(shell, 0, -.003, -.009, .199, .151, .037, .015)
    m.disc(iron, 0, 0, .01, .073, .007, 28)
    m.disc(bakelite, 0, 0, .015, .069, .009, 28)
    const numbers = decal(15, 1, 193, 254, 254, 0xffffff, 2)
    m.surface(numbers, 36, 1, (u, v) => {
      const a = u * TAU, x = sin(a) * (.001 + v * .998), y = cos(a) * (.001 + v * .998)
      return [.068 * x, .068 * y, .01965, 1, [0, 0, 1], .5 + .5 * x, .5 + .5 * y]
    })
    m.ring(tarnish, 0, 0, .021, .064, .0028, 32)
    m.ring(brass, 0, 0, .022, .027, .0025, 24)
    for (let i = 0; i < 10; i++) {
      const a = (26 + 29 * i) * PI / 180, x = .047 * cos(a), y = .047 * sin(a)
      m.ring(iron, x, y, .0218, .0104, .0021, 12, 5)
      m.ring(tarnish, x, y, .0237, .0102, .0008, 12, 4)
    }
    m.at([.045, -.026, .025], [0, .18, -.51], () => m.box(nickel, .005, 0, 0, .042, .009, .005, .001))
  })
  for (const k of SIDES) {
    m.at([k * .062, .097, -.048], [0, 0, -.132 * k], () => {
      m.box(shell, 0, .007, 0, .027, .029, .061, .008)
      for (const s of SIDES) m.box(shell, 0, .025, .023 * s, .018, .033, .017, .007)
    })
    m.at([k * .106, .106, -.054], [0, 0, .242 * k], () => {
      m.lathe(shell, 0, 0, 0, [[0, -.018, .42], [.031, -.018], [.036, -.012], [.035, -.005], [.032, .003], [.031, .016], [.027, .027], [.021, .033], [0, .034]], 15)
      m.lathe(iron, 0, 0, 0, [[.034, -.006], [.035, -.004], [.034, -.002]], 15)
    })
  }
  m.tube(shell, [[-.108, .114, -.054, .023], [-.084, .129, -.054, .023], [-.059, .142, -.054, .017], [-.032, .148, -.054, .015], [.032, .148, -.054, .015], [.059, .142, -.054, .017], [.084, .129, -.054, .023], [.108, .114, -.054, .023]], .018, 12)
  const spiral = []
  for (let i = 0; i <= 124; i++) {
    const t = i / 124, a = t * 14 * TAU
    spiral.push([-.124 - .009 * cos(a) - .006 * sin(t * PI), .022 + .009 * sin(a) + .078 * (1 - t) ** 5, -.052 + t * .149])
  }
  m.tube(rubber, spiral, .0027, 5)
  m.bent(rubber, [spiral.at(-1), [-.115, .018, .108], [-.091, .022, .087]], .0032, .019, 6)
}

function knob(m, x, y, z, r, angle = .32, shell = bakelite) {
  m.disc(iron, x, y, z, r * 1.14, .005, 13)
  m.disc(shell, x, y, z + r * .42, r, r * .8, 13)
  m.disc(nickel, x, y, z + r * .81, r * .83, r * .07, 13)
  m.box(black, x + sin(angle) * r * .542, y + cos(angle) * r * .542, z + r * .865, r * .13, r * .13, .0015)
}

function recorder(m) {
  const casing = swatch(0, 0xc4bcaa)
  m.box(iron, 0, .034, -.003, .423, .063, .23, .011)
  m.box(casing, 0, .061, -.004, .419, .031, .226, .008)
  m.box(bakelite, 0, .079, -.018, .403, .009, .185, .004)
  for (const k of SIDES) {
    m.box(rubber, .164 * k, .005, 0, .043, .01, .198, .003)
    m.box(tarnish, .205 * k, .074, .004, .006, .011, .202)
  }
  m.at([0, .084, 0], [-RIGHT, 0, 0], () => {
    m.box(iron, -.124, .018, .001, .142, .175, .006, .002)
    m.plaque(grille, -.124, .018, .0043, .133, .167)
    for (let i = -5; i <= 5; i++) m.box(bakelite, -.124 + i * .0116, .018, .0053, .0015, .163, .0018)
    // Loaded cassette. Two recessed reels under a worn inset lid.
    m.box(iron, .022, .025, .001, .134, .147, .007, .002)
    m.box(swatch(2, 0x615e57), .022, .025, .0045, .121, .125, .003)
    m.box(swatch(0, 0xccbb8e, 0), .022, .034, .0063, .105, .072, .003)
    m.plaque(decal(15, 6, 455, 242, 50), .022, .054, .008, .099, .022)
    m.box(tarnish, .022, .022, .0081, .028, .014, .002)
    for (const k of SIDES) {
      const x = .022 + k * .024
      m.disc(black, x, .022, .0087, .011, .002, 12)
      m.ring(nickel, x, .022, .01, .0067, .0014, 12, 4)
      m.disc(tarnish, x, .022, .01, .0024, .002, 7)
      for (let i = 0; i < 3; i++) m.rod(nickel, [x, .022, .01], [x + .007 * cos(i * TAU / 3), .022 + .007 * sin(i * TAU / 3), .01], .0011, 4)
    }
    m.box(iron, .141, .07, .002, .089, .048, .006, .002)
    m.plaque(vu, .141, .07, .0051, .084, .043)
    for (const x of [.119, .164]) knob(m, x, .011, .002, .016, x * 31)
    for (let i = 0; i < 5; i++) m.box(nickel, .14, -.028 - i * .006, .002, .069, .0019, .0017)
    m.plaque(decal(15, 263, 455, 244, 49), .018, -.058, .0041, .127, .017)
    for (let i = 0; i < 7; i++) {
      const isRed = i === 0
      const pressed = i === 2
      m.box(isRed ? swatch(0, 0xa5331c) : i < 5 ? enamel : iron, -.043 + i * .021, -.089, pressed ? -.003 : .001, .019, .032, .017, .002)
    }
    for (const k of SIDES) for (const j of SIDES) m.disc(nickel, k * .195, .018 + j * .084, .005, .0032, .002, 6)
  })
  m.bent(iron, [[-.195, .035, .097], [-.195, .035, .116], [.195, .035, .116], [.195, .035, .097]], .005, .02, 6)
  m.rod(rubber, [-.087, .035, .116], [.087, .035, .116], .009, 8, true)
}

function fan(m) {
  const shell = swatch(8, m.pick([0x8dada7, 0x7e9987, 0xb9c4ac]))
  m.lathe(rubber, 0, 0, 0, [[.114, 0], [.121, .012], [.114, .019]], 18, .848)
  m.lathe(shell, 0, .012, 0, [[.121, 0], [.119, .011], [.103, .029], [.076, .041], [.043, .051], [0, .053]], 19, .838)
  m.bent(shell, [[0, .055, -.02, .031], [0, .174, -.067], [0, .24, -.071], [0, .304, -.038]], .024, .062, 10)
  m.rod(iron, [-.04, .27, -.06], [.04, .27, -.06], .016, 10, true)
  for (let i = 0; i < 4; i++) m.box(i ? bakelite : swatch(0, 0x812c21), -.035 + i * .023, .059, .053, .017, .019, .024, .004)
  m.at([0, .342, .046], [-.044, .053, 0], () => {
    m.at([0, 0, 0], [RIGHT, 0, 0], () => m.lathe(shell, 0, 0, 0, [[0, -.178], [.045, -.177], [.069, -.163], [.075, -.139], [.075, -.074], [.068, -.059], [.043, -.051], [0, -.05]], 18))
    m.disc(iron, 0, 0, -.011, .014, .104, 10)
    m.at([0, 0, -.177], [0, PI, 0], () => {
      m.disc(iron, 0, 0, .001, .042, .004, 16)
      m.ring(tarnish, 0, 0, .003, .037, .002, 16)
      for (let i = -2; i <= 2; i++) m.box(black, 0, i * .011, .003, .049 - .002 * i * i, .004, .003)
      for (const k of SIDES) m.disc(nickel, k * .031, 0, .004, .0027, .002, 7)
    })
    m.rod(iron, [0, .059, -.139], [0, .083, -.139], .005, 7)
    m.rod(bakelite, [0, .081, -.139], [0, .092, -.139], .01, 8, true)
    for (let i = 0; i < 4; i++) {
      m.at([0, 0, 0], [0, 0, i * RIGHT + .267], () => {
        m.surface(swatch(8, 0x769989, 3), 7, 12, (u, v) => {
          const r = .012 + .164 * v
          const width = (.023 + .048 * v) * (.59 + .41 * sqrt(1 - v ** 8))
          const a = u * 2 - 1
          return [width * a + .027 * sin(PI * v), r - .015 * a * a * v ** 5, .018 * a * sin(v * 1.85) + .008 * v ** 2, .75 + .28 * v]
        }, .114, .19)
      })
    }
    m.disc(tarnish, 0, 0, .013, .028, .034)
    // Domed wire cage with radial ribs and flattened front badge.
    for (const k of SIDES) {
      for (let j = 0; j < 20; j++) {
        const a = j * TAU / 20, s = sin(a), c = cos(a)
        const rim = k === 1 ? .046 : .058
        m.tube(nickel, [[s * rim, c * rim, k * .061], [s * .162, c * .162, k * .049], [s * .194, c * .194, k * .031], [s * .2, c * .2, k * .004]], .0016, 4)
      }
      m.ring(nickel, 0, 0, .058 * k, .088, .0017, 24, 4)
      m.ring(nickel, 0, 0, .049 * k, .162, .0019, 28, 4)
      m.ring(tarnish, 0, 0, .006 * k, .2, .003, 32, 5)
    }
    m.disc(shell, 0, 0, .062, .049, .01, 20)
    m.ring(brass, 0, 0, .069, .041, .0027, 18)
    m.disc(tarnish, 0, 0, .069, .024, .003, 12)
    m.disc(shell, 0, 0, .072, .021, .004, 12)
    for (let i = 0; i < 4; i++) m.at([0, 0, 0], [0, 0, i * RIGHT], () => m.box(iron, 0, .199, 0, .017, .009, .027, .002))
  })
}

function monitor(m) {
  const shell = m.pick([swatch(0, 0xddd6c4), swatch(8, 0xd4d8cc), enamel])
  for (const x of [-.189, .189]) for (const z of [-.121, .121]) m.box(rubber, x, .014, z, .047, .028, .04, .004)
  m.box(shell, 0, .19, -.009, .472, .341, .324, .017)
  m.box(iron, 0, .193, .151, .447, .308, .017, .006)
  m.box(shell, .145, .193, .159, .139, .298, .011, .004)
  m.box(bakelite, -.073, .207, .161, .274, .212, .018, .008)
  m.box(black, -.073, .207, .169, .257, .199, .012, .005)
  // Convex phosphor faceplate.
  m.surface(decal(15, 2, 2, 252, 188, 0xffffff, 2), 12, 10, (u, v) => {
    const x = 2 * u - 1, y = 2 * v - 1, k = (1 - x * x) * (1 - y * y)
    return [-.073 + .12 * x * (1 - .041 * y * y), .207 + .089 * y * (1 - .054 * x * x), .176 + .0084 * k, .83 + .27 * k]
  })
  for (const k of SIDES) {
    for (let i = 0; i < 9; i++) m.box(iron, k * .236, .263, -.12 + i * .026, .003, .096, .008)
    m.box(iron, k * .121, .364, -.029, .013, .019, .03, .003)
    m.box(tarnish, k * .116, .366, -.029, .018, .013, .022)
  }
  m.box(rubber, 0, .37, -.029, .227, .018, .023, .005)
  m.plaque(decal(15, 264, 328, 239, 113), .144, .295, .165, .116, .056)
  m.plaque(grille, -.129, .074, .16, .155, .029)
  for (const x of [.114, .171]) {
    knob(m, x, .223, .166, .021, x * 13)
    knob(m, x, .153, .166, .018, x * 32)
  }
  m.at([0, 0, -.1715], [0, PI, 0], () => {
    m.box(iron, -.061, .181, .0007, .249, .173, .001)
    m.plaque(grille, -.061, .181, .0014, .241, .161)
    m.plaque(decal(15, 264, 328, 239, 113), .124, .221, .0006, .094, .047)
    m.disc(iron, .128, .118, .001, .019, .004, 10)
    m.disc(black, .128, .118, .002, .012, .003, 8)
    for (const x of [-.195, .195]) for (const y of [.053, .328]) m.disc(iron, x, y, .001, .004, .003, 6)
  })
  for (let i = 0; i < 5; i++) {
    const key = i === 0 ? swatch(0, 0xa1371d) : i === 1 ? mint : bakelite
    m.box(key, .099 + i * .022, .079, .168, .018, .029, .012, .003)
  }
  for (let i = 0; i < 3; i++) {
    m.disc(tarnish, -.023 + i * .029, .074, .161, .011, .011, 8)
    m.disc(black, -.023 + i * .029, .074, .167, .006, .003, 7)
  }
}

function lamp(m) {
  const glass = swatch(8, 0x32654a, 2)
  m.lathe(tarnish, 0, 0, 0, [[.107, 0], [.11, .006], [.11, .014], [.097, .021], [.094, .027], [.079, .036], [.043, .041], [.027, .05], [.026, .06], [.018, .068]], 24)
  m.lathe(brass, 0, .012, 0, [[.111, 0], [.11, .0035], [.106, .0055]], 24)
  m.lathe(brass, 0, 0, 0, [[.018, .056], [.022, .067], [.02, .088], [.012, .13], [.011, .247], [.015, .257], [.022, .276], [.018, .291], [0, .294]], 14)
  m.rod(tarnish, [0, .154, 0], [0, .25, 0], .0117, 10)
  for (const k of SIDES) {
    m.bent(brass, [[0, .273, 0], [.132 * k, .273, 0], [.132 * k, .386, 0], [.106 * k, .386, 0]], .006, .041, 7)
    m.rod(tarnish, [.108 * k, .386, 0], [.145 * k, .386, 0], .011, 9, true)
  }
  m.at([0, .384, 0], [-.178, 0, 0], () => {
    const hood = (u, v, inner) => {
      const x = 2 * u - 1, a = (v - .5) * 3.57
      const shape = 1 - .08 * x ** 8 - (inner ? .046 : 0)
      return [.12 * x, .054 * cos(a) * shape, -.088 * sin(a) * shape, .83 + .15 * cos(a)]
    }
    m.surface(glass, 10, 22, (u, v) => hood(u, v, false), .23, .27)
    m.surface(ceramic, 10, 22, (u, v) => hood(u, v, true), .23, .27, true)
    for (const k of [0, 1]) {
      m.surface(glass, 1, 22, (u, v) => {
        const [x, y, z] = hood(k, v, false)
        return [x, mix(-.0095, y, u), z, .82 + .16 * u]
      }, .065, .18, k === 1)
      const path = Array.from({ length: 13 }, (_, i) => hood(i / 12, k, false).slice(0, 3))
      m.tube(glass, path, .0028, 5)
    }
    m.rod(ceramic, [-.111, .008, 0], [-.061, .008, 0], .022, 9, true)
    m.at([-.075, .008, 0], [0, 0, -RIGHT], () => m.lathe(swatch(11, 0xffefce), 0, 0, 0, [[.012, 0], [.013, .04], [.026, .064], [.025, .082], [.016, .094], [0, .1]], 12))
  })
  m.rod(tarnish, [-.083, .382, .018], [-.074, .237, .028], .0016, 5)
  for (let i = 0; i < 18; i++) {
    const t = i / 18
    m.rod(brass, [-.083 + t * .009, .376 - t * .14, .018 + t * .01], [-.083 + t * .009, .38 - t * .14, .018 + t * .01], .0022, 4)
  }
  m.lathe(tarnish, -.074, .217, .028, [[0, 0], [.006, .002], [.007, .012], [.003, .022]], 7)
}

/** Returns a new, individually disposable set of geometries; materials are shared. */
export function createProp(kind, seed = 0) {
  const build = { bed, gurney, wheelchair, iv, cabinet, desk, chair, shelf, bench, cart, sink, radiator, phone, recorder, fan, monitor, lamp }
  if (!Object.hasOwn(build, kind)) throw new Error('Unknown ward prop ' + kind)
  const m = new Model(seed)
  // Centre the asymmetric pieces on their collision footprints.
  if (kind === 'chair' || kind === 'bench') m.frame.makeTranslation(0, 0, .01)
  if (kind === 'monitor') m.frame.makeTranslation(0, 0, -.005)
  build[kind](m)
  return m.build(kind)
}
