/** Pairs of faces that lie in the same plane, face the same way, overlap, and differ in colour. The graphics card can't tell which is in front, so they flicker as the plane turns. */
export function fights(geometry, least = 0.0015) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, c = g.attributes.color, planes = new Map(), found = []
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map(k => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), [a, b, d] = v, u = b.map((n, k) => n - a[k]), w = d.map((n, k) => n - a[k])
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n)
    if (l < 1e-6 || n[1] / l < -0.7) continue // nothing is ever seen from underneath
    const m = n.map(x => x / l), off = m[0] * a[0] + m[1] * a[1] + m[2] * a[2], t = { v, m, off, colour: c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1] }
    const key = m.map(x => Math.round(x * 20)).join()
    if (!planes.has(key)) planes.set(key, [])
    for (const o of planes.get(key)) {
      if (Math.abs(o.off - off) > 0.05 || o.m[0] * m[0] + o.m[1] * m[1] + o.m[2] * m[2] < 0.99999) continue
      if (v.some(q => Math.abs(q[0] * o.m[0] + q[1] * o.m[1] + q[2] * o.m[2] - o.off) > 0.0015)) continue // the same plane, to a millimetre or so
      if (Math.hypot(...o.colour.map((x, k) => x - t.colour[k])) < 0.02) continue
      const area = overlap(o.v, v, m)
      if (area > least) found.push({ area, at: v[0].map((_, k) => +((v[0][k] + v[1][k] + v[2][k]) / 3).toFixed(2)), way: m.map(x => +x.toFixed(2)) })
    }
    planes.get(key).push(t)
  }
  return found
}
/** The area two triangles in one plane have in common: one is cut down by each edge of the other. */
function overlap(a, b, m) {
  const k = m.map(Math.abs).indexOf(Math.max(...m.map(Math.abs))), flat = t => t.map(q => q.filter((_, i) => i !== k)), area = s => s.reduce((n, [x, y], i) => { const [u, w] = s[(i + 1) % s.length]; return n + x * w - u * y }, 0) / 2
  let s = flat(a), c = flat(b)
  if (area(c) < 0) c = c.reverse()
  for (let i = 0; i < 3 && s.length; i++) {
    const [px, py] = c[i], [qx, qy] = c[(i + 1) % 3], side = ([x, y]) => (qx - px) * (y - py) - (qy - py) * (x - px)
    s = s.flatMap((q, j) => { const r = s[(j + 1) % s.length], f = side(q), h = side(r), cut = [q[0] + (r[0] - q[0]) * f / (f - h), q[1] + (r[1] - q[1]) * f / (f - h)]; return f >= 0 ? h >= 0 ? [q] : [q, cut] : h >= 0 ? [cut] : [] })
  }
  return s.length ? Math.abs(area(s)) / (Math.abs(m[k]) || 1) : 0
}
