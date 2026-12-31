// Unit tests for the offline application's embedded solver and event handlers.
'use strict';
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const js=html.split('<script>')[1].split('</script>')[0];
assert(!html.includes('/* SOLVER */'));
const guide=fs.readFileSync(path.join(__dirname,'why.html'),'utf8');
assert(html.includes('fixed-pivot-gyroscope/why.html'));
assert(guide.includes('href="why.pdf"') && guide.includes('href="./#equations"'));
// The full derivation is available even offline, at the end of the simulator.
assert(guide.includes('href="./#derivation"') && html.includes('href="#derivation"'));
assert(html.indexOf('<article id="derivation"') > html.indexOf('id="equations"'));
assert(!html.includes('<!-- DERIVATION -->') && !html.includes('<!-- AXES -->'));
assert.match(html, /\.equation-list\s*\{[^}]*flex-direction:\s*column/);
assert(!html.includes('eqgrid'));
assert(html.includes('class="axes"') && html.includes('Crimson Pro'));
assert.equal((html.match(/data:font\/woff2;base64,/g)||[]).length,2);
const anchors=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(anchors).size,anchors.length,'Duplicate HTML IDs');
for(const [,target] of html.matchAll(/href="#([^"]+)"/g))
  assert(anchors.includes(target),'Broken internal link to '+target);
const steps=[...html.matchAll(/class="step(?: result)?" id="d(\d+)"[\s\S]*?<span>\((\d+)\)<\/span>/g)];
assert.deepEqual(steps.map(([,id,num])=>[+id,+num]),Array.from({length:41},(_,i)=>[i+1,i+1]));
// The lab numbers its figure and equations. No measured or simulated values.
const prose=guide.split('<body>')[1]
  .replace(/<math\b[^>]*>[\s\S]*?<\/math>/g,'').replace(/<[^>]+>/g,'')
  .replace(/Fig\. 1|\(\d+\)|0/g,'');
assert(!/\d/.test(prose), 'Keep numeric results in the simulator');
const labels=[...guide.matchAll(/class="eq" id="eq(\d+)"/g)].map(m=>Number(m[1]));
assert.deepEqual(labels,Array.from({length:10},(_,i)=>i+1));
for(const [,label] of guide.matchAll(/href="#eq(\d+)"/g))assert(labels.includes(Number(label)));
assert(guide.includes('Theoretical considerations') && html.includes('why.html#eq10'));
assert(fs.readFileSync(path.join(__dirname,'why.pdf')).subarray(0,5).toString()==='%PDF-');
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
assert(html.includes('href="#equations"') && ids.equations);
assert.equal(ids.eqClock.value,'62.8373 s');
assert.equal(ids.eqA.textContent,'366.29662');
assert.equal(ids.eqD.textContent,'−10.18125');
assert.equal(ids.eqD2.textContent,ids.eqD.textContent);
assert.match(ids.eqInitial.textContent,/0\.05759587/);
assert.match(ids.eqEnergy.textContent,/−27\.016910 J .*0\.047997 J .*26\.968913 J/);
assert.match(ids.eqTilt.textContent,/0\.445°.*45\.010 mm/);
const vertical=ids.eqVertical.textContent;
ids.eqStart.onclick();
assert.equal(ids.clock.value,'0.00 s');
assert.match(ids.eqBearing.textContent,/1\.047198 mN·m/);
assert.match(ids.eqRise.textContent,/Wheel center = 0\.000 mm · Center of mass = 0\.000 mm/);
assert.match(ids.eqGravity.textContent,/ = 0\.000000 mN·m/);
ids.eqTime.oninput({target:{value:'58'}});
assert.equal(ids.angleNow.textContent,'14.04°');
assert.match(ids.eqGravity.textContent,/−0\.282950 mN·m/);
assert.match(ids.eqBearing.textContent,/0\.362687 mN·m/);
assert.match(ids.eqWork.textContent,/W = 0\.045751 J · K = 0\.000310 J · W − K = 0\.045441 J/);
assert.match(ids.eqRise.textContent,/mg Δu = 0\.001628 J · Wheel center = 28\.265 mm · Center of mass = 29\.315 mm/);
assert.equal(ids.eqVertical.textContent,vertical);
ids.eqBest.onclick();assert.equal(ids.angleNow.textContent,'0.445°');
console.log(ids.outcome.textContent,ids.motion.textContent);
ids.late.onclick();assert.equal(ids.angleNow.textContent,'14.04°');
ids.best.onclick();ids.play.onclick();assert.equal(ids.angleNow.textContent,'70.00°');
tick(performance.now()+50);assert(parseFloat(ids.clock.value)>0);
ids.time.oninput({target:{value:'80'}});assert.equal(ids.angleNow.textContent,'46.96°');
ids.drag.value='0';ids.drag.onchange();assert.match(ids.outcome.textContent,/70\.000°/);
ids.eqLate.onclick();assert.match(ids.eqBearing.textContent,/ = 0\.000000 mN·m/);
assert.match(ids.eqEnergy.textContent,/Q = 0\.000000 J/);
ids.drag.value='1';ids.load.value='axial';ids.load.onchange();
assert.equal(ids.clock.value,'0.00 s');assert.match(ids.outcome.textContent,/69\.970°/);
assert.equal(ids.eqD.textContent,'0.00000');
ids.eqLate.onclick();assert.match(ids.eqGravity.textContent,/ = 0\.000000 mN·m/);
assert.match(ids.eqRise.textContent,/mg Δu = 0\.000000 J · Wheel center = (−[\d.]+) mm · Center of mass = \1 mm/);
for(const name of ['sym','bare','split']){
  ids.load.value=name;ids.load.onchange();
  assert.equal(ids.eqD.textContent,'0.00000');
  assert.equal(ids.eqA.textContent===ids.eqB.textContent,name==='sym');
  assert.match(ids.eqGravity.textContent,/ = 0\.000000 mN·m/);
}
ids.reset.onclick();assert.equal(ids.angleNow.textContent,'0.445°');
ids.csv.onclick();
exported.text().then(data=>{
  const rows=data.split('\n').slice(1).map(r=>r.split(',').map(Number));
  assert.equal(rows.length,8002);
  assert(rows.every((r,i)=>!i||rows[i-1][0]<r[0]));
  assert(Math.min(...rows.map(r=>r[1])).toFixed(3)==='0.445');
  console.log('Passed offline solver, playback, live equations for all five frames, reset and CSV tests.');
});
