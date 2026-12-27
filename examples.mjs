// 在该文件所在目录执行 node examples.mjs。只使用 Node.js 内置模块。
// 重算 #2602 的逐板数学。角度和板间路程是输入，不在这里还原船模、抽取散布或推断舱室。
// 单位为 mm、kg、m、m/s、s 和度。所有中间值保留原精度，只对打印值四舍五入。
import assert from 'node:assert/strict'

const rad = Math.PI / 180
const fmt = x => x.toFixed(6)
const ms = seconds => fmt(seconds * 1000) + ' ms'
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `复算值 ${actual} 与参考值 ${expected} 不符`)

// 四种弹的延时均为 0.033 s。rc 和 arc 是起跳角和必跳角，N 是最大转正角。
const french = { c: 305, m: 442, K: 2225, N: 6, rc: 45, arc: 60, threshold: 51, delay: .033 }
const salem  = { c: 203, m: 152, K: 2919, N: 7, rc: 60, arc: 67.5, threshold: 34, delay: .033 }
const leeuw  = { c: 283, m: 330, K: 2562, N: 6, rc: 45, arc: 60, threshold: 47, delay: .033 }
const yamato = { c: 460, m: 1460, K: 2574, N: 6, rc: 45, arc: 60, threshold: 77, delay: .033 }

const A = s => 1e-7 * s.K * (s.c / 1000) ** -1.07
const initial = (s, v) => A(s) * (s.m * v ** 2) ** .69
const residualSpeed = (s, P) => Math.sqrt((P / A(s)) ** 1.449 / s.m)
const beta = (s, theta) => theta - s.N * Math.max(0, theta - 20) / 70
const angular = (s, theta) => Math.cos(beta(s, theta) * rad) ** -1.62
const resistance = (s, t, theta) => t * Math.min(angular(s, theta), 1.5856 + 89.428 * t / s.c)

function probability(s, t, theta, reflected = false) {
  if (reflected || s.c > 14.3 * t || s.rc > 90) return 0
  if (theta >= s.arc) return 1
  return Math.max(0, (theta - s.rc) / (s.arc - s.rc))
}

// 算例只沿指定路径行进。遇到概率分叉时应分别计算，不能把平均损失当作单发损失。
function through(s, P, t, theta, reflected = false) {
  assert.equal(probability(s, t, theta, reflected), 0)
  const D = resistance(s, t, theta)
  assert.ok(P > D)
  // 向下一块板传的是穿深差 P - D。速度只用于计算路程与时间。
  return { D, P: P - D, v: residualSpeed(s, P - D) }
}

console.log('一、拉图什·特雷维尔打肥前，第二轮重建的两条代表路径')
for (const [id, speed, angle] of [
  [152, 666.7548324316451, 24.583782689724206],
  [153, 666.7530610228588, 25.66576439200587]
]) {
  const P = initial(french, speed)
  const D = resistance(french, 356, angle)
  assert.equal(probability(french, 356, angle), 0)
  console.log(`  ${id} 号 β=${fmt(beta(french, angle))}°，P=${fmt(P)}，D=${fmt(D)}，差值 ${fmt(P - D)} mm`)
  if (id === 152) {
    const out = through(french, P, 356, angle)
    assert.ok(out.D >= french.threshold)
    const reach = out.v * french.delay
    const gap = 4.428207997208309 - reach
    near(out.P, 5.196654)
    near(gap, 3.514251)
    console.log(`    穿后 ${fmt(out.v)} m/s，飞 ${fmt(reach)} m 到时，距下一板 ${fmt(gap)} m`)
  } else {
    near(P - D, -.150984)
    console.log('    首板挡停')
  }
}

console.log('\n二、塞勒姆打吉野，609 号弹穿板、反射、再穿板')
{
  const P = initial(salem, 530.8702091817083)
  const first = through(salem, P, 30, 59.77596992311036)
  assert.ok(first.D >= salem.threshold)
  near(first.P, 220.318069)
  console.log(`  30 mm 侧板 P=${fmt(P)}，D=${fmt(first.D)}，余穿 ${fmt(first.P)} mm，余速 ${fmt(first.v)} m/s`)

  const toSlope = 4.182185285842668
  const toDeck = 7.209919260093816 - toSlope
  const atSlope = salem.delay - toSlope / first.v
  assert.equal(probability(salem, 125, 73.29483060607461), 1)
  assert.ok(atSlope > 0)
  console.log(`  125 mm 斜板必跳，余时 ${ms(atSlope)}，速度和穿深不变`)

  // 反射后按新方向量路程。沿用上一次的剩余时间，后续不再反射。
  const atDeck = atSlope - toDeck / first.v
  const angle = 64.35452260096972
  const deck = through(salem, first.P, 25, angle, true)
  assert.ok(atDeck > 0)
  near(probability(salem, 25, angle), .580603)
  near(deck.P, 143.777770)
  const reach = deck.v * atDeck
  const gap = 5.4863657016994125 - reach
  near(gap, .428640)
  console.log(`  25 mm 甲板余时 ${ms(atDeck)}，D=${fmt(deck.D)}，余穿 ${fmt(deck.P)} mm，余速 ${fmt(deck.v)} m/s`)
  console.log(`  再飞 ${fmt(reach)} m 到时，总路程 ${fmt(toSlope + toDeck + reach)} m，距下一板 ${fmt(gap)} m`)
}

console.log('\n三、金狮打大和，294 号弹对 410 mm 装甲带的两种单板上限')
{
  const P = initial(leeuw, 730.8336235684133)
  const theta = 30.675413278155553
  assert.equal(probability(leeuw, 410, theta), 0)
  // 余弦外推是对照假设。#2602 取两条阻力曲线的较小值，反求极限时取两个根的较大值。
  const cosine = P * Math.cos(Math.max(0, theta - leeuw.N) * rad)
  const root = 2 * P / (1.5856 + Math.sqrt(1.5856 ** 2 + 4 * 89.428 * P / leeuw.c))
  const limit = Math.max(P / angular(leeuw, theta), root)
  near(cosine, 439.973304)
  near(limit, 385.036633)
  near(resistance(leeuw, limit, theta), P)
  console.log(`  P=${fmt(P)}，D=${fmt(resistance(leeuw, 410, theta))}，余弦外推 ${fmt(cosine)} mm，#2602 为 ${fmt(limit)} mm`)
}

const V = 520.87
const fall = 20.46
const P0 = initial(yamato, V)
console.log('\n四、23.5 km 大和打正横征服者，舰中水线的一个静态点')
{
  // 舰体坐标约 [17.68376, 0, 0] m。命中 406 mm 核心带后在核心内遇到 19 mm 板。
  const belt = through(yamato, P0, 406, 20.61384341054603)
  assert.ok(belt.D >= yamato.threshold)
  const distance = 2.342989835920118
  const dt = distance / belt.v
  const theta = 90 - fall
  const D = resistance(yamato, 19, theta)
  assert.equal(probability(yamato, 19, theta), 0)
  near(belt.v, 102.915311)
  near(belt.P - D, -23.994868)
  assert.ok(dt < yamato.delay)
  console.log(`  406 mm 带 P=${fmt(P0)}，D=${fmt(belt.D)}，余穿 ${fmt(belt.P)} mm，余速 ${fmt(belt.v)} m/s`)
  console.log(`  引信最多走 ${fmt(belt.v * yamato.delay)} m，飞 ${ms(dt)} 撞下一板，还余 ${ms(yamato.delay - dt)}`)
  console.log(`  19 mm 板免跳，D=${fmt(D)} mm，穿深不足，在核心内挡停`)
}

console.log('\n五、独立的水下假设，沿用 23.5 km 大和的入水速度与落角')
{
  // 假定深度 0.75 m 后向水平转 3.75°，再走 3 m 遇板。此处不指定目标舰。
  const f = .8, g = .9
  const L0 = .75 / Math.sin(fall * rad)
  const L1 = 3
  const afterTurn = fall - 3.75
  const depth = .75 + L1 * Math.sin(afterTurn * rad)
  const range = V * yamato.delay * f
  assert.ok(L0 + L1 <= range)
  const k = (1 - g) / range
  const q = (1 - k * L0) * (1 - k * L1)
  const mid = V * (1 - k * L0) ** (1 / 1.38)
  const v = V * q ** (1 / 1.38)
  const elapsed = 2 * L0 / (V + mid) + 2 * L1 / (mid + v)
  const remaining = Math.max(0, yamato.delay - elapsed / f)
  near(P0 * q, 487.010222)
  near(v, 506.802053)
  near(remaining * 1000, 20.481392)
  console.log(`  航程上限 ${fmt(range)} m，第一段 ${fmt(L0)} m，第二段 ${L1} m，末点深度 ${fmt(depth)} m`)
  console.log(`  q=${fmt(q)}，折点速度 ${fmt(mid)} m/s，遇板 P=${fmt(P0 * q)} mm，v=${fmt(v)} m/s，余时 ${ms(remaining)}`)
}

console.log('\n五组算例均通过数值核对。')
