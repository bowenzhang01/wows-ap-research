// 在本目录执行 node speed.mjs。只需 Node.js 标准库和 data/speed.csv。
// 每个模型沿同一条已重建路径计算速度，不重新选取碰撞面或判断是否反弹。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const lines = readFileSync(new URL('data/speed.csv', import.meta.url), 'utf8').trim().split(/\r?\n/)
assert.equal(lines.shift(), 'battle,cal_mm,mass_kg,K_eff,N_deg,v_in_mps,v_end_mps,da_deg,dp_m,dr_deg,path')
const rad = Math.PI / 180

function evaluate(line) {
  const fields = line.split(',')
  assert.equal(fields.length, 11)
  const path = fields.pop().split('|')
  const [battle, c, m, K, N, v, measured, da, dp, dr] = fields.map(Number)
  assert.ok(fields.every(x => x !== '' && Number.isFinite(+x) && +x >= 0))
  // 三项分别是末板材料角差、末端位置差和末段方向差。筛选不使用速度差。
  const aligned = da < 0.3 && dp < 0.50 && dr < 0.25
  const A = 1e-7 * K * (c / 1000) ** -1.07
  const P = A * (m * v ** 2) ** 0.69
  // 替代公式可能在路径中耗尽穿深，按末速 0 计入误差。
  const speed = (p, q = 1.449) => Math.sqrt((Math.max(0, p) / A) ** q / m)
  const pen = {
    full: P, power16: P, exactInverse: P, reload: P, noNorm: P, fixedNorm: P,
    classical: P, discount: 0.9 * P, fixed: P, uncapped: P, drag: P
  }
  let capped = false, turn = false, plates = 0
  for (const [i, step] of path.entries()) {
    const [event, value] = step.split(':')
    const angle = Number(value)
    assert.ok(angle >= 0 && angle <= 90)
    if (event === 'R') {
      // 反射只改变后续入射角。另一种假设另损失一部分穿深。
      turn = true
      pen.drag *= Math.sin(angle * rad) ** 1.38
      continue
    }
    const t = Number(event)
    assert.ok(t > 0)
    plates++
    const beta = angle - N * Math.max(0, angle - 20) / 70
    const u = Math.max(0, angle - N)
    const cap = 1.5856 + 89.428 * t / c
    const loss = (a, exponent = 1.62, limit = cap) =>
      t * Math.min(Math.max(1e-12, Math.cos(a * rad)) ** -exponent, limit)
    const D = loss(beta)
    const uncapped = loss(beta, 1.62, Infinity)
    if (uncapped > t * cap) capped = true
    const other = {
      power16: loss(beta, 1.60), noNorm: loss(angle), fixedNorm: loss(u),
      classical: loss(u, 1, Infinity), fixed: t, uncapped
    }
    for (const method of Object.keys(pen)) pen[method] -= other[method] ?? D
    if (i < path.length - 1) pen.reload = A * (m * speed(pen.reload) ** 2) ** 0.69
  }
  const error = {}
  for (const [method, p] of Object.entries(pen)) {
    const predicted = method === 'exactInverse' ? speed(p, 1 / 0.69) : speed(p)
    error[method] = Math.abs(predicted - measured)
  }
  return { battle, aligned, plates, capped, turn, error }
}

// 对排序后的逐发绝对误差作线性插值，等价于 NumPy percentile 的默认算法。
function summarize(rows, method) {
  const errors = rows.map(x => x.error[method]).sort((a, b) => a - b)
  function quantile(p) {
    const j = p * (errors.length - 1)
    const i = Math.floor(j)
    return errors[i] + (j - i) * (errors[Math.ceil(j)] - errors[i])
  }
  return [quantile(0.5), quantile(0.9), errors.filter(x => x < 1.3).length]
}

const all = lines.map(evaluate)
const aligned = all.filter(x => x.aligned)
const capped = aligned.filter(x => x.capped)
const turn = aligned.filter(x => x.turn)
assert.equal(all.length, 1754)
assert.equal(new Set(all.map(x => x.battle)).size, 47)
assert.equal(aligned.length, 1645)
assert.equal(new Set(aligned.map(x => x.battle)).size, 47)
assert.equal(aligned.filter(x => x.plates >= 2).length, 1643)
assert.equal(capped.length, 326)
assert.equal(turn.length, 516)

// 回归参照值只用于最后核验。每组实算中位数和 P90 保留四位小数。
function check(rows, method, label, median, p90, count) {
  const [a, b, n] = summarize(rows, method)
  console.log([label, rows.length, a.toFixed(4), b.toFixed(4), n].join('\t'))
  assert.deepEqual([+a.toFixed(4), +b.toFixed(4), n], [median, p90, count], label)
}

console.log('末速绝对误差（m/s），共 47 局。几何吻合组中 1,643 发穿过至少两层。')
console.log('计算方式\t发数\t中位数\tP90\t误差 < 1.3 的发数')
check(all, 'full', '全部路径', 0.0254, 0.4193, 1632)
check(aligned, 'full', '几何吻合', 0.0222, 0.2059, 1592)
check(aligned, 'power16', '阻力幂 1.60', 0.2635, 1.6191, 1436)
check(aligned, 'exactInverse', '精确倒数', 1.0333, 1.2951, 1486)
check(aligned, 'reload', '逐层重算穿深', 1.2336, 3.6259, 960)
check(aligned, 'noNorm', '不转正', 1.7697, 18.6033, 761)
check(aligned, 'fixedNorm', '固定转正', 4.7389, 16.0278, 179)
check(aligned, 'classical', '固定转正加视线厚度', 12.6620, 64.0325, 88)
check(aligned, 'discount', '初始穿深九折', 50.8754, 60.0639, 0)
check(aligned, 'fixed', '只扣名义厚度', 24.5557, 133.0574, 74)
check(aligned, 'uncapped', '不设上限', 0.0368, 116.6880, 1291)
check(aligned, 'drag', '反射时额外扣穿深', 0.0595, 8.8098, 1147)
check(capped, 'full', '触及上限组', 0.0175, 0.2972, 306)
check(capped, 'uncapped', '同组去掉上限', 117.4900, 289.5466, 5)
check(turn, 'full', '含反射组', 0.0238, 0.2351, 501)
check(turn, 'drag', '同组额外扣穿深', 5.0236, 36.2415, 56)
