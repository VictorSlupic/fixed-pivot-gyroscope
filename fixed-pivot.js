// Fixed-point gyrostat. Pure JS, SI units, no dependencies. Run with Node >=18.
// The frame can turn freely. The support at the origin supplies force but no couple.
// Axes fixed to the frame: shaft along +z. We need only the lab vertical k
// expressed in this frame, since the gravity field is invariant in azimuth.
'use strict';
const pi = Math.PI, rad = pi/180, rpm = 30/pi;

function model(opts={}) {
  const {spin=10000, tilt=70, beta=1e-6, extra=0, offset=0, azimuth=0,
         cage=false, steady=false, split=false, rotorJ=55e-6, L=0.045, R=0.03125,
         rotorMass=0.1159, frameMass=0.03487, g=9.81, transverse=29.3e-6} = opts;
  const mass = rotorMass+frameMass+extra;
  // Effective frame: equal masses in one equatorial and one meridional
  // thin hoop, both at the rotor center. For the balanced control we
  // average the meridional hoop over all azimuths. Keep its axial inertia.
  const F=frameMass*R*R, D0=transverse+mass*L*L;
  // D = inertia at the pivot, excluding only the axial inertia of the rotor.
  // A point mass in the xz plane contributes both diagonal and xz terms.
  const alpha=cage?0.5:0.625, gamma=cage?0.75:0.625;
  const A=D0+alpha*F, B=D0+gamma*F+extra*offset**2;
  const eccentric=split?0:extra*offset; // split evenly between +x and -x
  const C=0.75*F+extra*offset**2, D=-eccentric*L;
  const determinant=A*C-D*D;
  const xx=C/determinant, yy=1/B, zz=A/determinant, xz=-D/determinant;
  // g times the first moment about O. Potential energy U = K dot k.
  const Kx=g*eccentric, Kz=g*mass*L, J=rotorJ;
  const c=Math.cos(tilt*rad), s=Math.sin(tilt*rad);
  const h0=spin/rpm*J; // absolute axial angular momentum of wheel alone
  const init=new Float64Array([-s*Math.cos(azimuth*rad),s*Math.sin(azimuth*rad),c,0,0,h0,h0,0]);
  // Set housing initially still, unless using the exact steady reference.
  if(steady){
    if(A!==B || D!==0 || Kx!==0 || h0*h0<4*A*c*Kz) throw Error('Invalid steady reference');
    let Om=2*Kz/(h0+Math.sqrt(h0*h0-4*A*c*Kz));
    init[3]=A*Om*init[0]; init[4]=A*Om*init[1];
  }
  // State = [up vector k, total angular momentum H, rotor h, heat].
  // w=D^(-1)(H-h e3); T=beta*(h/J-w3) acts on the frame, -T on rotor.
  // k'=k cross w; H'=(-K cross k) + H cross w. There is NO term
  // from the bearing in total H'. The frame receives exactly what the rotor loses.
  function rhs(y,out) {
    const a=y[0],b=y[1],c=y[2],x=y[3],v=y[4],z=y[5],h=y[6];
    const p=xx*x+xz*(z-h),q=yy*v,r=xz*x+zz*(z-h);
    const slip=h/J-r, drag=beta*slip;
    out[0]=b*r-c*q; out[1]=c*p-a*r; out[2]=a*q-b*p;
    out[3]=Kz*b+v*r-z*q; out[4]=Kx*c-Kz*a+z*p-x*r; out[5]=-Kx*b+x*q-v*p;
    out[6]=-drag; out[7]=drag*slip;
  }
  function observe(y) {
    const [a,b,c,x,v,z,h,heat]=y, norm=Math.hypot(a,b,c);
    const p=xx*x+xz*(z-h),q=yy*v,r=xz*x+zz*(z-h);
    const U=Kx*a+Kz*c, E=0.5*(p*x+q*v+r*(z-h)+h*h/J)+U;
    return {tilt_deg:Math.atan2(Math.hypot(a,b),c)/rad,cm_mm:1000*U/(g*mass),
      rotor_rpm:h/J*rpm, frame_rpm:r*rpm,relative_rpm:(h/J-r)*rpm,
      vertical_H:a*x+b*v+c*z, axial_H:z, rotor_H:h, potential_J:U, mechanical_J:E,
      heat_J:heat,unit_norm:norm,up_x:a,up_y:b,up_z:c};
  }
  return {rhs,observe,init,A,B,C,D,J,Kx,Kz,xx,yy,zz,xz,mass,beta,g,
    alpha,gamma,frameMass,rotorMass,transverse,extra,offset,eccentric,L,R};
}

function integrate(opts={}) {
  const m=model(opts), {rhs,observe,init,zz,xz}=m;
  const {seconds=80, samplesPerSec=20, precision=1}=opts;
  const n=Math.round(seconds*samplesPerSec), y=init.slice();
  const tmp=new Float64Array(8),k1=tmp.slice(),k2=tmp.slice(),k3=tmp.slice(),k4=tmp.slice();
  const start=observe(y), series=[];
  let t=0,steps=0, minTilt=start.tilt_deg,maxTilt=start.tilt_deg;
  let cosBest=y[2],cosWorst=y[2],top={time_s:0,...start},peakU=start.potential_J;
  let errH=0,errE=0,errNorm=0,framePeak=0;
  // Fixed maximum step at low roll. At large housing rates also limit
  // each step to ~0.015 radians of housing roll. No projections onto an
  // energy shell, no imposed tilt or precession rate. Only the release
  // conditions and the derivatives above are used.
  for(let i=0;i<=n;i++) {
    const target=i/samplesPerSec;
    while(target-t>1e-12) {
      const roll=Math.abs(xz*y[3]+zz*(y[5]-y[6]));
      const dt=Math.min(target-t,0.015/(precision*Math.max(150,roll)));
      rhs(y,k1);
      for(let j=0;j<8;j++) tmp[j]=y[j]+0.5*dt*k1[j];
      rhs(tmp,k2);
      for(let j=0;j<8;j++) tmp[j]=y[j]+0.5*dt*k2[j];
      rhs(tmp,k3);
      for(let j=0;j<8;j++) tmp[j]=y[j]+dt*k3[j];
      rhs(tmp,k4);
      for(let j=0;j<8;j++) y[j]+=dt/6*(k1[j]+2*k2[j]+2*k3[j]+k4[j]);
      steps++;t+=dt;
      const u=m.Kx*y[0]+m.Kz*y[2];
      if(u>peakU) peakU=u;
      // Check extrema at the internal time step, even between file samples.
      {
        const c=y[2]/Math.sqrt(y[0]**2+y[1]**2+y[2]**2);
        if(c>cosBest) {cosBest=c; minTilt=Math.acos(Math.min(1,c))/rad;
          top={time_s:t,...observe(y)};}
        if(c<cosWorst) {cosWorst=c; maxTilt=Math.acos(Math.max(-1,c))/rad;}
      }
    }
    const d=observe(y);
    series.push({time_s:target,...d});
    errH=Math.max(errH,Math.abs(d.vertical_H-start.vertical_H));
    errE=Math.max(errE,Math.abs((d.mechanical_J-start.mechanical_J)+d.heat_J));
    errNorm=Math.max(errNorm,Math.abs(d.unit_norm-1));
    framePeak=Math.max(framePeak,Math.abs(d.frame_rpm));
  }
  const end=series.at(-1);
  const maxRise=(peakU-start.potential_J)*1000/(m.g*m.mass);
  const summary={minTilt,maxTilt,at_s:top.time_s,endTilt:end.tilt_deg,
    maxRise_mm:maxRise,endRise_mm:end.cm_mm-start.cm_mm,
    rotorEnd:end.rotor_rpm,frameEnd:end.frame_rpm,framePeak,errH,errE,errNorm,steps};
  return {series,summary,model:m,top};
}
module.exports={model,integrate};
