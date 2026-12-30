// Build the offline demonstration using the same solver as the command line.
const fs=require('node:fs'), path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const solver=read('fixed-pivot.js').split('module.exports=')[0];
const html=read('view.html').replace('/* SOLVER */',()=>solver);
for(const name of ['index.html','Gyroscope.html']) fs.writeFileSync(path.join(__dirname,name),html);
