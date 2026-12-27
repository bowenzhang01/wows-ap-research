// node plates.mjs          复算两种首板模型及其分歧
// node plates.mjs 2116     查看指定匿名行的输入和预测
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const file = new URL('./data/plates.csv', import.meta.url)
const [head, ...lines] = readFileSync(file, 'utf8').trim().split(/\r?\n/)
// 附件仅有无逗号、无引号的字段。空值代表该重建方式没有可用的首板。
const keys = head.split(',')
const rows = lines.map(line => {
  const fields = line.split(',')
  assert.equal(fields.length, keys.length)
  return Object.fromEntries(keys.map((k,i) => {
    const s = fields[i]
    return [k, s === '' ? null : Number.isFinite(+s) ? +s : s]
  }))
})
const count = (a,f) => a.filter(f).length
const games = a => new Set(a.map(x => x.battle)).size
const cos = deg => Math.cos(deg * Math.PI / 180)
const labels = new Set(['pen','over','cit','stop'])

function compare(r, alt) {
  const {K, m, v, c, N, rc} = r
  const t = alt ? r.alt_t : r.t
  const theta = alt ? r.alt_theta : r.theta
  if (t === null) return null
  assert.ok(t > 0 && theta !== null && theta >= 0 && theta < rc && theta <= 70)
  const P = 1e-7 * K * (c/1000) ** -1.07 * (m*v*v) ** .69
  // 两式共享同一发炮弹的法向穿深。第一式是对垂直板曲线的外推。
  const simple = a => P * cos(Math.max(0, a - N))
  const beta = a => a - N * Math.max(0, a-20) / 70
  const capRoot = 2*P / (1.5856 + Math.sqrt(1.5856**2 + 4*89.428*P/c))
  const limit = a => Math.max(P * cos(beta(a)) ** 1.62, capRoot)
  const D = t * Math.min(cos(beta(theta)) ** -1.62, 1.5856 + 89.428*t/c)
  const T1 = simple(theta), T2 = limit(theta)
  const a = T1 >= t, b = T2 >= t
  assert.equal(b, P >= D)
  // 勋带仅作首板通过与否的代理。两套重建采用完全相同的计分条件。
  const keep = Boolean(r.verified && r.equal && r.offset === 1 && !r.kill && labels.has(r.ribbon))
  const passed = keep ? r.ribbon !== 'stop' : null
  const robust = !!r.geom && theta+1 < rc && simple(theta+1)-t > 10 &&
      t-limit(Math.max(0, theta-1)) > 10
  return {...r, t, theta, P, beta:beta(theta), D, T1, T2, a, b, keep, passed, robust}
}

function report(alt) {
  const candidates = rows.map(r => compare(r,alt)).filter(Boolean)
  const scored = candidates.filter(r => r.keep)
  const diff = scored.filter(r => r.a !== r.b)
  const summary = [candidates.length,scored.length,games(scored),
    count(scored,r=>r.a===r.passed),count(scored,r=>r.b===r.passed),
    diff.length,count(diff,r=>r.a===r.passed),count(diff,r=>r.b===r.passed)]
  console.log(alt ? '\n静态重建' : '\n主重建')
  console.log('候选、计分、局数、余弦符合、#2602 符合、分歧、分歧中两式各符合', summary.join(' / '))
  assert.deepEqual(summary, alt ? [2308,1798,267,1753,1792,43,2,41] : [3632,2763,287,2699,2762,63,0,63])
  for (const a of [true,false]) for (const b of [true,false]) {
    const s = scored.filter(r=>r.a===a && r.b===b)
    console.log('余弦',a?'穿':'挡','  #2602',b?'穿':'挡','  样本',s.length,'  穿透类',count(s,r=>r.passed),'  未穿',count(s,r=>!r.passed))
  }
  if (!alt) {
    const margin = diff.filter(r=>r.robust)
    const square = scored.filter(r=>r.geom && r.side<=5 && r.slope<=5)
    const excluded = candidates.filter(r=>r.a!==r.b && !r.keep)
    const diagnostics = [games(diff),count(diff,r=>r.single),excluded.length,margin.length,games(margin),square.length,count(square,r=>r.a!==r.b)]
    assert.deepEqual(diagnostics,[28,7,14,10,7,100,0])
    console.log('分歧局数、单发、另排除、留余量、留余量局数、近正横垂直板、其中分歧',diagnostics.join(' / '))
    console.log('分歧最远距离 km', Math.max(...diff.map(r=>r.km)))
    console.log('留余量的匿名编号',margin.map(r=>r.id).join(', '))
    console.log('共同失误的匿名编号',scored.filter(r=>r.a===r.b && r.b!==r.passed).map(r=>r.id))
    console.log('计分中的 pvp 发数', count(scored,r=>r.mode==='pvp'))
  } else console.log('静态分歧中余弦符合的匿名编号',diff.filter(r=>r.a===r.passed).map(r=>r.id))
  return scored
}

assert.equal(new Set(rows.map(r=>r.id)).size,3699)
const primary = report(false)
const secondary = report(true)
const ids = new Set(primary.map(r=>r.id))
const differences = new Set(primary.filter(r=>r.a!==r.b).map(r=>r.id))
const overlap = count(secondary,r=>ids.has(r.id))
const sharedDiff = count(secondary,r=>r.a!==r.b && differences.has(r.id))
assert.deepEqual([overlap,sharedDiff],[1757,41])
console.log('\n两组重合计分、重合分歧',overlap,'/',sharedDiff)
if (process.argv[2]) {
  const r = rows.find(r=>r.id===Number(process.argv[2]))
  assert.ok(r, '请提供 1 到 3699 的整数编号')
  console.log('主重建',compare(r,false),'静态重建',compare(r,true))
}
