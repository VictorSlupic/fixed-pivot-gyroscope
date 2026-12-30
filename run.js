'use strict';
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const {integrate}=require('./fixed-pivot');
const cases={
  balancedFree:{beta:0},balancedDrag:{}, bareCage:{cage:true},
  axial:{cage:true,extra:0.00724},
  split:{cage:true,extra:0.00724,offset:0.03125,split:true},
  rimFree:{cage:true,extra:0.00724,offset:0.03125,beta:0},
  rim:{cage:true,extra:0.00724,offset:0.03125}
};
const save=(name,rows)=>{
  const keys=Object.keys(rows[0]);
  fs.writeFileSync(path.join(__dirname,name),[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
};
const summaries=[],traces=[],convergence=[],sweep=[];
for(const [id,params] of Object.entries(cases)){
  const test=integrate({...params,samplesPerSec:100});
  const fine=integrate({...params,samplesPerSec:100,precision:2});
  const {summary:s,top}=fine;
  assert(s.errNorm<1e-7 && s.errH<1e-9 && s.errE<1e-8);
  let peakError=0;
  for(let i=0;i<fine.series.length;i++){
    const d=fine.series[i];
    peakError=Math.max(peakError,Math.abs(d.tilt_deg-test.series[i].tilt_deg));
    if(i%10===0)traces.push({id,...d});
  }
  const dU=top.potential_J-fine.series[0].potential_J;
  const dK=top.mechanical_J-fine.series[0].mechanical_J-dU;
  summaries.push({id,...s,wheel_at_closest_rpm:top.rotor_rpm,frame_at_closest_rpm:top.frame_rpm,
    delta_U_J:dU,delta_K_J:dK,heat_at_closest_J:top.heat_J});
  convergence.push({id,coarse_min_deg:test.summary.minTilt,fine_min_deg:s.minTilt,
    max_sampled_difference_deg:peakError,max_energy_error_J:s.errE,max_vertical_H_error:s.errH});
  console.log(id,s.minTilt,s.at_s,s.maxRise_mm,'diff',peakError);
  assert(peakError<0.01);
  if(id==='rim') {
    // Include the exact internal step of closest approach in a separate row.
    save('closest.csv',[fine.series[0],top,fine.series.at(-1)]);
    save('rim-detail.csv',fine.series.filter(d=>d.time_s>=57 && d.time_s<=68));
    assert(s.minTilt<1 && s.maxRise_mm>30);
  }
}
save('summary.csv',summaries);save('trajectories.csv',traces);save('convergence.csv',convergence);
// One parameter at a time. These use the standard timestep.
for (const [param,values] of Object.entries({offset:[0,0.005,0.010,0.015,0.020,0.025,0.030,0.03125],
    beta:[0,0.25e-6,0.5e-6,0.75e-6,1e-6,1.25e-6,1.5e-6],azimuth:[0,45,90,135,180],
    spin:[6000,8000,10000,12000]})){
  for(const value of values){
    const {summary}=integrate({...cases.rim,[param]:value});
    sweep.push({param,value,...summary});
  }
}
save('sensitivity.csv',sweep);
