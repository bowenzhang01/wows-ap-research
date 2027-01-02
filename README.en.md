# Angled armor and residual AP shell velocity in World of Warships

[中文报告](README.md) · [Technical appendix in Chinese](METHODS.md) · [First-plate data](data/plates.csv) · [Exit-speed data](data/speed.csv)

At 6.02 km, a 283 mm AP shell from Gouden Leeuw hit Yamato. The replay showed a single non-penetration ribbon. The puzzling part is that a straightforward projection of the shell's penetration gives it almost **30 mm to spare** against the reconstructed belt.

This report tests two ways of applying the same normal penetration to an oblique hit. The second model, labelled **#2602** in this project, also predicts speed after a sequence of plates. All results concern the PC game. They are empirical estimates based on historical replays across builds, with client build 13699633 as the armor reference. The server implementation is unknown.

**Two different tests.** On selected belt hits, the two thickness limits disagreed 63 times. All 63 outcomes favored the empirical model in the primary reconstruction. A different plate-selection method produced two counterexamples. For shells that exited, I also tested four combinations of plate resistance and velocity loss, holding each reconstructed path fixed. Both tests use information available after the hit.

[Worked example](#one-shell-two-predictions) · [Equations](#the-comparison) · [First-plate results](#where-the-predictions-split) · [Speed results](#a-separate-test-using-speed) · [Replication](#reproduce-the-tables)

## One shell, two predictions

Look up record **2116** in `data/plates.csv`. The replay provides the outcome. The plate, speed and impact angle come from reconstruction. Angles are measured from the plate normal, so a perpendicular hit is 0°.

| Quantity | Estimate |
| --- | ---: |
| Impact speed | 730.83 m/s |
| Normal penetration | 484.19 mm |
| Belt thickness | 410 mm |
| Obliquity | 30.675° |
| Start of ricochet interval | 45° |
| Maximum thickness under a fixed 6° correction and cosine projection | 439.97 mm |
| Maximum thickness under #2602 | 385.04 mm |

The shell falls below the ricochet interval. The belt lies between the two predicted limits. A second reconstruction gives 31.125° on the same thickness, so this example survives a small change of angle. A single ribbon still cannot tell us which plate stopped the shell.

## The comparison

Start with the [normal penetration relation published by ttaro_](https://www.reddit.com/r/WorldOfWarships/comments/14d8ynz/reverse_engineered_the_formulae_to_calculate_all/). Use caliber c in mm, mass m in kg, impact speed v in m/s, and the shell's Krupp parameter K. The factor c/1000 converts caliber to meters. All trigonometry below uses degrees.

```text
A  = 10^-7 × K × (c/1000)^(-1.07)
P₀ = A × (m × v²)^0.69
```

Use the local angle θ = arccos(|d · n|) for a unit incoming direction d and a unit plate normal n. First decide whether the shell ricochets. In #2602, c > 14.3t bypasses this check on a plate of thickness t. Otherwise, for shells with an ordinary ricochet interval, the model interpolates from zero probability at the lower threshold to certainty at the upper threshold. It allows at most one actual reflection on a path. All first-plate comparisons below are below the onset angle.

### Fixed normalization and the projection baseline

With normalization parameter N, [wows_shell's angle correction](https://github.com/jcw780/wows_shell/blob/3221ac840196d3d6459d0816a697af9c19569afe/src/shellCPP.hpp#L90-L103) and [effective thickness calculation](https://github.com/jcw780/wows_shell/blob/3221ac840196d3d6459d0816a697af9c19569afe/src/shellCPP.hpp#L1569-L1579) give the following on the non-ricocheting branch.

```text
φ = max(0°, θ − N)
C = t / cos φ
T_cos = P × cos φ
```

C is a penetration cost in mm. The condition C ≤ P is equivalent to t ≤ T_cos. In this report P always starts from the common formula above, so differences in range tables do not enter the comparison.

There is a separate check against the [iWarship V3 calculator](https://iwarship.net/wowsdb/dap). At 23.5 km, the archived Yamato readings for 0°, 30° and 6° normalization were 474.0, 506.2 and 490.0 mm. Assuming the fall angle is below 30°, estimate it as arccos(474.0/506.2) ≈ 20.546°. The projection then predicts 489.993 mm for the third reading. The [seven-point check](METHODS.md#怎样从浩舰页面读出对照曲线) concerns a vertical plate. Extending a curve to arbitrary local angles is our comparison choice. The displayed numbers cannot identify the site's internal implementation.

### Empirical resistance

For a plate of thickness t on a non-ricocheting path, #2602 uses

```text
β = θ − N × max(0, θ − 20°) / 70°
D = t × min((cos β)^(-1.62), 1.5856 + 89.428 × t/c)
```

Compare the available penetration P against the resistance D. At the first plate P = P₀. In record 2116, β ≈ 29.760° and D ≈ 515.58 mm. The estimated 484.19 mm falls short. Solving D(t) = P gives the 385.04 mm thickness limit above. The resistance at 410 mm and the maximum penetrable thickness answer different questions.

For the same shot, c = 283, m = 330, K = 2562, N = 6° and v = 730.833624 m/s. The baseline gives C = 451.20 mm, leaving 32.99 mm. Model #2602 yields a deficit of 31.39 mm. To compute the limiting thickness without a numerical search, set a = 89.428/c and b = 1.5856.

```text
T_2602 = max(P × (cos β)^1.62, 2P / (b + sqrt(b² + 4aP)))
```

The maximum appears because the resistance is the *minimum* of two increasing functions of t. The plate passes the resistance check if either branch fits within P. The thickness-dependent cap matters especially on thin plates at very oblique angles.

Where did the constants come from? An earlier fit to 4,004 historical paths yielded an angular exponent of 1.620274, a correction onset of 19.9991°, cap coefficients of 1.58536 and 89.43066, and a speed exponent of 1.44899979. The [fit notes](METHODS.md#末速对照怎样计分) discuss compensating parameters. These fitted values motivate the rounded model. They do not establish unique constants in server code.

## Where the predictions split

Of 24,978 own-ship AP hits, the primary reconstruction retained 3,632 candidate hits on fixed, above-water belt surfaces below the shell's ricochet interval. Matching notifications to shell order, excluding kill batches and restricting the usable ribbon classes left 2,763 hits in 287 battles. Only 29 were tagged PvP. Penetrations, overpenetrations and citadels count as evidence of passage. A non-penetration counts as a stop. These are proxies for what happened at the first plate.

| Reconstruction | Scored | Both agree with label | Only cosine agrees | Only #2602 agrees | Both miss |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primary | 2,763 | 2,699 | 0 | 63 | 1 |
| Static | 1,798 | 1,751 | 2 | 41 | 4 |

The primary path selection used the existing model and may favor it. The static check instead casts from outside the hull toward the original hit point. The two groups share 1,757 hits, including all 41 static disagreements favoring #2602. **Do not add the two sets of wins.** The 63 primary disagreements span 28 battles. Only seven were isolated single-hit settlements.

Three useful checks follow.

- **619 and 785** favor the cosine projection under static reconstruction. In 619, changing the reconstruction changes the candidate plate from 60 to 220 mm. That is a larger issue than the last decimal in the exponent.
- **942** defeats both models. The reconstructed plate is 390 mm. The limits are 421.01 and 401.73 mm, yet the recorded result is a non-penetration.
- **Ten hits in seven battles** still separate the models after requiring geometric agreement and moving the angle by 1° against each prediction while retaining a thickness margin above 10 mm on both sides. All ten produced non-penetrations. Record 2116 is one of them.

These results favor #2602 for the selected oblique belt hits. No scored primary disagreement exceeded 15.38 km. In 100 geometry-matched cases within 5° of both a broadside approach and a vertical plate, both methods gave the same binary prediction. Long-range broadside limits remain open.

### Two hits from one salvo

Latouche-Tréville fired 305 mm AP at Hizen at about 9.94 km. Consider two shells reconstructed on 356 mm casemate armor. The replay supplies the ribbons and damage. Angles, plate identity, costs and residual speeds are modeled. The input values are c = 305, m = 442, K = 2225 and N = 6°.

| Record | Angle | P, mm | C, mm | D, mm | P − D, mm | Recorded result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 2517 | 24.584° | 418.354 | 375.58 | 413.157 | +5.197 | Penetration, 2,871 damage |
| 2518 | 25.666° | 418.352 | 378.05 | 418.503 | −0.151 | Non-penetration, 0 damage |

The baseline passes both. The second #2602 result flips with a reduction of only 0.05° in the reconstructed angle. Record 2116 is more useful for testing the two models because its margin survives a much larger perturbation.

## A separate test using speed

### Two ways to update the shell

The historical [fnord_disc post, crediting iChase](https://www.reddit.com/r/WorldOfWarships/comments/560yg2/wows_ballistic_model_penetration/) gives an exponential loss rule. In [jcw780's wows_shell](https://github.com/jcw780/wows_shell/blob/3221ac840196d3d6459d0816a697af9c19569afe/src/shellCPP.hpp#L1526-L1532) the denominator is the effective thickness. For X = C, this gives the following outgoing speed on penetration.

```text
v_out = v_in × (1 − exp(1 − P / X))
```

For this comparison only, I extend that single-plate step to multiple plates by evaluating P = A(mv_in²)^0.69 at each encounter. If P ≤ X, the path stops and the predicted terminal speed is zero. I also run the same update with X = D to isolate the effect of resistance. These extensions are my experiments. They do not run the entire external calculator or attribute a multi-plate algorithm to its authors.

Model #2602 instead carries the remaining penetration forward and estimates the outgoing speed from it. For a perforated plate the update is

```text
P_out = P − D
v_out = sqrt((P_out / A)^1.449 / m)
```

The next plate starts with P_out directly. The model uses β for resistance and retains the incoming direction after perforation. A modeled ricochet redirects the shell without an extra penetration deduction in this test.

For record 2517 the C + exponential combination gives 71.76 m/s after the first plate. D + carry gives 27.70 m/s. With the model's 33 ms fuse already armed, straight-line travel at these speeds would be 2.37 and 0.91 m respectively, assuming no further contact. This shell exploded internally, so the speeds here are predictions. The next test uses shells with a recorded terminal velocity.

### Crossed comparison on common paths

The speed comparison holds each reconstructed path fixed. Of 1,754 above-water exit paths from 47 battles, 1,645 met endpoint and angular criteria, including 1,643 passing through at least two plates. These paths were already selected for a predicted free exit and an available terminal record. The aligned subset additionally requires da < 0.3°, dp < 0.50 m and dr < 0.25° for final plate angle, endpoint and final direction. The selection uses post-hit geometry and may favor the reconstruction model. It does not filter by speed error.

Each row below uses the same 1,645 paths. C + carry substitutes C for D in the subtraction. Reflection events leave speed unchanged in all four calculations. Only a path's final speed is scored, against the recorded final-segment speed. Errors are absolute, in m/s.

| Plate cost | Update rule | Median | 90th percentile |
| --- | --- | ---: | ---: |
| Fixed-angle projection C | Exponential | 81.4763 | 202.9871 |
| Empirical D | Exponential | 78.4989 | 163.4287 |
| Fixed-angle projection C | Carry residual penetration | 12.6620 | 64.0325 |
| Empirical D | Carry residual penetration | **0.0222** | **0.2059** |

The 12.6620 m/s row corresponds to the “固定转正加视线厚度” variant in `speed.mjs`. It still uses the residual-penetration update. This distinction matters when comparing the result with a published speed formula. On the 1,129 aligned paths without reflections, C + exponential and D + carry give median errors of 81.3983 and 0.0212 m/s respectively. On all 1,754 candidate paths the same two medians are 81.7630 and 0.0254 m/s. These are overlapping sensitivity checks on a selected population.

### How the exponent affects the result

Direct inversion of 0.69 gives approximately 1.44927536. With the fitted 1.449, converting a balance Q to speed and then back gives A × (Q/A)^0.99981. Repeating the conversion changes the balance after each plate.

| Calculation on the same 1,645 paths | Median absolute error, m/s | 90th percentile, m/s |
| --- | ---: | ---: |
| Carry remaining penetration, exponent 1.449 | 0.0222 | 0.2059 |
| Replace 1.449 with 1/0.69 | 1.0333 | 1.2951 |
| Recalculate penetration from speed at each plate | 1.2336 | 3.6259 |

The comparison tests a conditional speed calculation. It cannot establish that all the reconstructed paths are correct or that the server stores a literal 1.449.

### Additional check by plate count

I grouped those same aligned paths by the number of plates perforated, excluding two paths with just one plate. Reflections do not count as perforations. The table shows median absolute speed error in m/s.

| Plates | Paths | Carry P_out | Recalculate from speed |
| --- | ---: | ---: | ---: |
| 2 | 1,193 | 0.0188 | 1.1461 |
| 3 | 165 | 0.0282 | 2.3058 |
| 4 or more | 285 | 0.0395 | 3.6454 |

The gap widens across these groups. Different calibers, impact speeds and geometries may be represented in each group, so this comparison cannot isolate the effect of an additional plate. To reproduce this extra breakdown, append the following to a local copy of `speed.mjs` alongside the original file and run the copy.

```js
for (const n of [2, 3, 4]) {
  const group = aligned.filter(row => n === 4 ? row.plates >= 4 : row.plates === n)
  console.log(n, group.length, ...['full', 'reload'].map(key => summarize(group, key)[0].toFixed(4)))
}
```

### A fuse example with an internal reflection

In one reconstruction of Salem hitting Yoshino at 7.84 km, a 203 mm shell crosses 30 mm plating. The modeled cost of 76.28 mm exceeds its 34 mm arming threshold. The 33 ms timer starts. At 9.79 ms the shell reflects off a 125 mm slope. At 16.87 ms it passes a 25 mm deck, leaving 143.78 mm of penetration and a speed of 313.63 m/s. The timer expires about 0.43 m before the next plate. The recorded result is an ordinary penetration for 1,650 damage. The proposed sequence illustrates how an internal reflection and a penetration ribbon can coexist. The ribbon alone cannot establish that path.

## Reproduce the tables

Download the repository and run these commands in its root with Node.js (tested on version 24). The scripts use the standard library. No game installation is needed.

```sh
node examples.mjs
node plates.mjs
node plates.mjs 2116
node plates.mjs 942
node speed.mjs
```

<details>
<summary>Four-way speed comparison · save as compare.mjs in the repository root and run node compare.mjs</summary>

The original `speed.mjs` reproduces the carry and parameter-variant rows. This supplemental script also evaluates the exponential alternatives. Its three groups are aligned, all candidates, and aligned without reflections. Each output line gives count, variant, median and 90th percentile.

```js
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const cos = x => Math.cos(x * Math.PI / 180)
const lines = readFileSync(new URL('./data/speed.csv', import.meta.url), 'utf8')
  .trim().split(/\r?\n/).slice(1)
function run(line) {
  const fields = line.split(',')
  const [,c,m,K,N,v0,observed,da,dp,dr] = fields.slice(0,10).map(Number)
  const A = 1e-7 * K * (c / 1000) ** -1.07
  const pen = v => A * (m * v ** 2) ** 0.69
  const speed = p => Math.sqrt((Math.max(0,p) / A) ** 1.449 / m)
  let pC = pen(v0), pD = pC, vC = v0, vD = v0, plates = 0, reflected = false
  for (const step of fields[10].split('|')) {
    const [label, angle] = step.split(':')
    if (label === 'R') { reflected = true; continue }
    const t = Number(label), theta = Number(angle)
    const C = t / cos(Math.max(0, theta - N))
    const beta = theta - N * Math.max(0, theta - 20) / 70
    const D = t * Math.min(Math.max(1e-12, cos(beta)) ** -1.62, 1.5856 + 89.428*t/c)
    const expStep = (v, d) => v * Math.max(0, 1 - Math.exp(1 - pen(v)/d))
    pC -= C
    pD -= D
    vC = expStep(vC, C)
    vD = expStep(vD, D)
    plates++
  }
  const predicted = [vC, vD, speed(pC), speed(pD)]
  assert(predicted.every(Number.isFinite))
  return {aligned: da < 0.3 && dp < 0.50 && dr < 0.25, plates, reflected,
          errors: predicted.map(v => Math.abs(v - observed))}
}
const all = lines.map(run)
const aligned = all.filter(x => x.aligned)
assert.equal(all.length, 1754)
assert.equal(aligned.length, 1645)
for (const group of [aligned, all, aligned.filter(x => !x.reflected)]) {
  for (const [i,name] of ['C+exp','D+exp','C+carry','D+carry'].entries()) {
    const e = group.map(x => x.errors[i]).sort((a,b) => a-b)
    function q(p) {
      const index = p * (e.length - 1), j = Math.floor(index)
      return (e[j] + (index-j) * (e[Math.ceil(index)]-e[j])).toFixed(4)
    }
    console.log(group.length, name, q(0.5), q(0.9))
  }
}
```

</details>

In the per-record output, `a` is the cosine prediction, `b` is #2602, `passed` is the ribbon proxy, and `keep` controls scoring. The first block is primary and the second is static. In the speed output, the first three numeric columns give count, median and 90th percentile. Battle IDs are local to each CSV.

The released files start at reconstructed inputs. They omit raw replays, ship meshes and player identities. They support these comparisons but cannot reproduce the entire path-selection pipeline or the separate five-ribbon benchmark. A useful independent test would fix the plate geometry before inspecting the ribbon and collect isolated hits where the predictions disagree in a new game build.

*OpenAI Codex assisted with the English report, numerical checks and supplemental comparison code. The source material is the Chinese report, its technical appendix and the two reconstructed datasets in this repository.*
