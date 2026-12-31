// Build the offline demonstration using the same solver as the command line.
const fs=require('node:fs'), path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const solver=read('fixed-pivot.js').split('module.exports=')[0];
// Keep the downloadable simulator self-contained, including the font license.
const fonts=read('fonts/crimson.css').replace(/url\("([^"]+\.woff2)"\)/g, (_,file)=>{
  const data=fs.readFileSync(path.join(__dirname,'fonts',file)).toString('base64');
  return 'url("data:font/woff2;base64,'+data+'")';
});
const html=read('view.html')
  .replace('<link rel="stylesheet" href="fonts/crimson.css">',()=>
    '<style>\n/*\n'+read('fonts/OFL.txt')+'\n*/\n'+fonts+'</style>')
  .replace('<!-- DERIVATION -->',()=>read('derivation.html').replace('<!-- AXES -->',()=>read('axes.html')))
  .replace('/* SOLVER */',()=>solver);
for(const name of ['index.html','Gyroscope.html']) fs.writeFileSync(path.join(__dirname,name),html);
