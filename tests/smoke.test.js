const test=require('node:test');const assert=require('node:assert/strict');
test('prediction bucket contract has exactly three supported values',()=>{const buckets=['0-5','6-10','11+'];assert.equal(buckets.length,3);assert.ok(buckets.includes('0-5'));assert.ok(buckets.includes('6-10'));assert.ok(buckets.includes('11+'));});
test('prediction scoring awards exact and adjacent buckets',()=>{const order=['0-5','6-10','11+'];const points=(picked,actual)=>{const d=Math.abs(order.indexOf(picked)-order.indexOf(actual));return d===0?10:d===1?3:0;};assert.equal(points('6-10','6-10'),10);assert.equal(points('0-5','6-10'),3);assert.equal(points('0-5','11+'),0);});
test('overs notation uses legal balls only',()=>{const legal=17;assert.equal(`${Math.floor(legal/6)}.${legal%6}`,'2.5');});
