// Unit tests for the offline application's embedded solver and event handlers.
'use strict';
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const js=html.split('<script>')[1].split('</script>')[0];
assert(!html.includes('/* SOLVER */'));
const pen=new Proxy({},{get:(obj,key)=>obj[key]??(()=>{})});
const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],{
  style:{},setAttribute(){},getContext:()=>pen,clientWidth:550,clientHeight:250
}]));
for(const [k,v] of Object.entries({spin:10000,angle:70,load:'rim',drag:1}))ids[k].value=String(v);
let tick,exported;
const doc={getElementById:id=>ids[id],createElement:()=>({click(){}})};
const windowStub={devicePixelRatio:1,addEventListener(){}};
const url={createObjectURL:blob=>{exported=blob;return 'blob:test';},revokeObjectURL(){}};
new Function('document','window','requestAnimationFrame','cancelAnimationFrame','URL',js)(
  doc,windowStub,cb=>{tick=cb;return 1},()=>{},url);
assert.equal(ids.angleNow.textContent,'0.445°');
assert.equal(ids.clock.value,'62.84 s');
assert.equal(ids.frame.textContent,'340 rpm');
assert.equal(ids.height.textContent,'30.96 mm');
console.log(ids.outcome.textContent,ids.motion.textContent);
ids.late.onclick();assert.equal(ids.angleNow.textContent,'14.04°');
ids.best.onclick();ids.play.onclick();assert.equal(ids.angleNow.textContent,'70.00°');
tick(performance.now()+50);assert(parseFloat(ids.clock.value)>0);
ids.time.oninput({target:{value:'80'}});assert.equal(ids.angleNow.textContent,'46.96°');
ids.drag.value='0';ids.drag.onchange();assert.match(ids.outcome.textContent,/70\.000°/);
ids.drag.value='1';ids.load.value='axial';ids.load.onchange();
assert.equal(ids.clock.value,'0.00 s');assert.match(ids.outcome.textContent,/69\.970°/);
ids.reset.onclick();assert.equal(ids.angleNow.textContent,'0.445°');
ids.csv.onclick();
exported.text().then(data=>{
  const rows=data.split('\n').slice(1).map(r=>r.split(',').map(Number));
  assert.equal(rows.length,8002);
  assert(rows.every((r,i)=>!i||rows[i-1][0]<r[0]));
  assert(Math.min(...rows.map(r=>r[1])).toFixed(3)==='0.445');
  console.log('Passed offline solver, playback, time slider, input changes, reset and CSV tests.');
});
