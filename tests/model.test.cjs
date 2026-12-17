const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')
const model = require('../model.js')
const originalPath = path.join(__dirname, '../original/nanomosfet shi.html')
const source = fs.existsSync(originalPath) ? fs.readFileSync(originalPath, 'utf8') : null
const extract = name => source.match(new RegExp('function '+name+'\\([^]*?\\n\\}'))[0]
const original = source ? vm.runInNewContext(`([G,D,L,T]) => {
  const vt=.45
  ${extract('current')}
  ${extract('tunnel')}
  const P=tunnel(G,T)
  ${extract('sample')}
  return sample()
}`) : require('./original-reference.cjs')
test('matches all original operating-point outputs across model boundaries and presets', () => {
  const geometries = [...model.presets, [10,.7], [120,4], [10,4], [120,.7]]
  let count = 0
  for (const [l,t] of geometries)
    for (const g of [0,.44,.45,.46,1.1,1.5])
      for (const d of [0,.01,.3,.65,1.5]) {
        const p = [g,d,l,t]
        const actual = model.evaluate(p)
        const expected = original(p)
        actual.values.forEach((n,i) => assert.equal(n, expected.values[i], String(p) + ' metric ' + i))
        count++
      }
  assert.equal(count, 210)
})
test('classifies cutoff, zero-drain, linear, and saturation boundaries', () => {
  for (const [g,d,region,on] of [[.45,.2,'Cutoff',false],[1.1,0,'Linear',true],
    [1.1,.3,'Linear',true],[1.1,.65,'Saturation',true],[1.1,1.5,'Saturation',true]]) {
    const actual = model.evaluate([g,d,45,1.5])
    assert.equal(actual.region,region)
    assert.equal(actual.on,on)
  }
})
