(function (root) {
  'use strict'
  const threshold = 0.45
  const ranges = [
    ['Gate voltage', 'V', 0, 1.5, .01, 1.1],
    ['Drain voltage', 'V', 0, 1.5, .01, .5],
    ['Gate length', 'nm', 10, 120, 1, 45],
    ['Oxide thickness', 'nm', .7, 4, .05, 1.5],
  ]
  const presets = [[90, 3], [45, 1.5], [14, .8]]
  // Width 100 nm, mobility 0.02 m²/(V·s). Current is returned in µA.
  function current(g, d, length, oxide) {
    const v = Math.max(0, g - threshold)
    const x = Math.min(d, v)
    return 1e6 * .02 * 3.9 * 8.854e-12 / (oxide * 1e-9) * 100 / length * x * (v - x / 2)
  }
  // Mean square root of a linear SiO₂ barrier, source end, m* = 0.5 me.
  function tunnel(g, t) {
    const u = Math.max(0, g - threshold)
    const a = 3.1
    const mean = u ? 2 * (a ** 1.5 - (a - u) ** 1.5) / (3 * u) : Math.sqrt(a)
    return Math.exp(-2 * t * 1e-9 * Math.sqrt(2 * .5 * 9.109e-31 * 1.602e-19) * mean / 1.05457e-34)
  }
  function evaluate(params) {
    const [g, d, l, t] = params
    const i = current(g, d, l, t)
    const v = Math.max(0, g - threshold)
    const beta = current(threshold + 1, 1, l, t) * 2
    return {
      params: [...params],
      values: [i, i * d, i ? 1000 * d / i : null, beta * Math.min(v, d), 10 * v / t,
        tunnel(g, t), 3.9 * 8.854e-12 * 100 * l / t * 1e9, v],
      region: g <= threshold ? 'Cutoff' : d >= g - threshold - 1e-10 ? 'Saturation' : 'Linear',
      on: g > threshold,
    }
  }
  const model = { threshold, ranges, presets, current, tunnel, evaluate }
  if (typeof module === 'object') module.exports = model
  else root.NanocoreModel = model
})(globalThis)
