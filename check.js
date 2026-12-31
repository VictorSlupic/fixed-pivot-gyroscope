// Run with node gyro/check.js
'use strict';
const assert = require('node:assert/strict');
const { model, integrate } = require('./fixed-pivot');
const rad = Math.PI / 180;
const close = (x, y, tol, name) =>
  assert.ok(Math.abs(x-y) <= tol, `${name} expected ${y}, got ${x}`);

const opts = {spin:10000, tilt:70, seconds:1, samplesPerSec:2000, precision:2};
const free = integrate({...opts, beta:0});
const braked = integrate({...opts, beta:4e-4});
const steady = integrate({...opts, beta:4e-4, steady:true});
const {A, C, J, Kz, beta} = braked.model;
const w = opts.spin * Math.PI / 30, S = J*w, c0 = Math.cos(opts.tilt*rad);

// At the lower turning point, S²(c0-c) = 2 A Kz (1-c²).
const u = 2*A*Kz/(S*S);
const cMin = 2*(c0-u)/(1+Math.sqrt(1-4*u*(c0-u)));
const limit = Math.acos(cMin)/rad;
close(free.summary.maxTilt, limit, 0.0005, 'Release turning angle');
const omega = (S-Math.sqrt(S*S-4*A*Kz*c0))/(2*A*c0);
const steadyHz = S*c0 + A*omega*(1-c0*c0);

// Viscous bearing drag exponentially removes the relative angular speed.
const reduced = C*J/(C+J);
for (const [i, d] of braked.series.entries()) {
  const f = free.series[i], s = steady.series[i];
  const decay = Math.exp(-beta*d.time_s/reduced);
  close(f.rotor_rpm, opts.spin, 1e-8, 'Free rotor');
  close(f.frame_rpm, 0, 1e-8, 'Free frame');
  assert.ok(f.tilt_deg >= opts.tilt-1e-7 && f.tilt_deg <= limit+1e-7);
  close(d.tilt_deg, f.tilt_deg, 2e-7, 'Tilt independent of bearing drag');
  close(s.tilt_deg, opts.tilt, 2e-7, 'Steady cone angle');
  close(s.vertical_H, steadyHz, 1e-10, 'Steady angular momentum');
  for (const row of [d, s]) {
    close(row.axial_H, S, 1e-11, 'Axial angular momentum');
    close(row.relative_rpm, opts.spin*decay, 1e-6, 'Relative speed');
    close(row.frame_rpm, opts.spin*J/(J+C)*(1-decay), 1e-6, 'Frame speed');
    close(row.heat_J, 0.5*reduced*w*w*(1-decay*decay), 1e-9, 'Heat');
  }
}
assert.ok(braked.series.at(-1).relative_rpm < 1e-5);

// Off-axis gravity changes the axial momentum even at rest in tilt.
const loaded = {...opts, cage:true, extra:0.003, offset:0.020, azimuth:33, beta:4e-6};
const m = model(loaded), dy = new Float64Array(8);
m.rhs(m.init, dy);
const arm = loaded.extra*loaded.offset, b = Math.sin(opts.tilt*rad)*Math.sin(loaded.azimuth*rad);
close(dy[5], -9.81*arm*b, 1e-13, 'Axial gravity torque');
close(dy[6], -loaded.beta*w, 1e-13, 'Rotor torque');
close(dy[7], loaded.beta*w*w, 1e-12, 'Dissipation rate');

// Start with known nonzero frame rates and form H by forward multiplication.
// Check the velocity form of Euler's equations against the momentum solver.
for (const gyro of [m, model({...loaded, split:true}), model({...loaded, cage:false, offset:0})]) {
  const {A,B,C,D,J,Kx,Kz,beta} = gyro;
  const y=gyro.init.slice(), [a,b,c]=y, h=y[6], p=1.7, q=-2.3, r=8.4;
  y.set([A*p+D*r, B*q, D*p+C*r+h],3);
  gyro.rhs(y,dy);
  const F1=Kz*b+(B-C)*q*r-D*p*q-h*q;
  const F2=Kx*c-Kz*a+(C-A)*p*r+D*(p*p-r*r)+h*p;
  const F3=-Kx*b+(A-B)*p*q+D*q*r;
  const torque=beta*(h/J-r), det=A*C-D*D;
  const dp=(C*F1-D*(F3+torque))/det, dq=F2/B, dr=(A*(F3+torque)-D*F1)/det;
  close(A*dp+D*dr, dy[3], 1e-13, 'Transverse momentum rate 1');
  close(B*dq, dy[4], 1e-13, 'Transverse momentum rate 2');
  close(D*dp+C*dr+dy[6], dy[5], 1e-13, 'Axial momentum rate');

  // Differentiate the angular representation of k and check the tilt
  // independently by a centered difference of the displayed angle.
  const s=Math.hypot(a,b), tiltRate=(b*p-a*q)/s, precession=(a*p+b*q)/(s*s);
  const rollRate=r-c*precession;
  close(a*c*tiltRate/s+b*rollRate, dy[0], 1e-12, 'Vertical component rate 1');
  close(b*c*tiltRate/s-a*rollRate, dy[1], 1e-12, 'Vertical component rate 2');
  close(-s*tiltRate, dy[2], 1e-12, 'Vertical component rate 3');
  const tilt=t=>gyro.observe(y.map((v,i)=>v+t*dy[i])).tilt_deg*rad;
  const dt=1e-6;
  close((tilt(dt)-tilt(-dt))/(2*dt), tiltRate, 1e-8, 'Tilt rate');
  // Equations (30) and (32) give the second derivative of tilt. Compare it
  // to the directional derivative of the tilt rate along the solver's flow.
  const ddc=r*(a*p+b*q)-c*(p*p+q*q)+a*dq-b*dp;
  const tiltAcceleration=-(ddc+c*tiltRate**2)/s;
  const rate=t=>{
    const state=y.map((v,i)=>v+t*dy[i]), out=new Float64Array(8);
    gyro.rhs(state,out);
    return -out[2]/Math.hypot(state[0],state[1]);
  };
  close((rate(dt)-rate(-dt))/(2*dt),tiltAcceleration,1e-6,'Tilt acceleration');
}

for (const run of [free, braked, steady, integrate(loaded)]) {
  const start = run.series[0];
  let heat = 0;
  for (const d of run.series) {
    close(d.vertical_H, start.vertical_H, 1e-10, 'Vertical angular momentum');
    close(d.mechanical_J+d.heat_J, start.mechanical_J, 1e-9, 'Energy balance');
    close(d.unit_norm, 1, 1e-8, 'Vertical unit vector');
    assert.ok(d.heat_J >= heat);
    heat = d.heat_J;
  }
}

// Check the worked derivation for the same mass on the rim and on the axle.
// Integrate sampled bearing power and torque independently of the RK4 solver.
for (const offset of [0.03125, 0]) {
  const {model: gyro, series} = integrate({
    cage:true, extra:0.00724, offset, seconds:58, samplesPerSec:100
  });
  const {mass:M, extra:load, g, L, J, beta} = gyro;
  const start = series[0], toRad = Math.PI/30;
  const torque = d => beta * d.relative_rpm * toRad;
  const power = d => torque(d) * d.frame_rpm * toRad;
  let W = 0, impulse = 0;
  for (let i=1; i<series.length; i++) {
    const prev = series[i-1], d = series[i], dt = d.time_s-prev.time_s;
    W += (power(prev)+power(d))*dt/2;
    impulse += (torque(prev)+torque(d))*dt/2;

    // K excludes the wheel's axial spin and starts at zero.
    const K = d.mechanical_J - d.potential_J - d.rotor_H**2/(2*J);
    const dzCM = (d.cm_mm-start.cm_mm)/1000;
    const du = offset*(d.up_x-start.up_x);
    const dc = Math.cos(d.tilt_deg*rad)-Math.cos(start.tilt_deg*rad);
    const dz = L*dc;
    // Allow for trapezoidal quadrature of the sampled oscillatory power.
    close(W-K, M*g*dzCM, 2e-6, 'Work and center-of-mass rise');
    close(W-K-load*g*du, M*g*dz, 2e-6, 'Work and axle rise');

    // V is the vertical angular momentum of all motion except wheel spin.
    const V = d.vertical_H - d.rotor_H*d.up_z;
    close(impulse, start.rotor_H-d.rotor_H, 2e-9, 'Angular impulse');
    close(impulse*start.up_z-V, d.rotor_H*dc, 2e-9, 'Vertical momentum and tilt');
    if (i===series.length-1) {
      assert.ok(W>0 && impulse>0, 'The wheel transfers work and momentum in both runs');
      const sign = offset ? 1 : -1;
      assert.ok(sign*(W-K)>0 && sign*dzCM>0, 'Only the rim case ends above release');
      assert.ok(sign*(W-K-load*g*du)>0 && sign*dz>0, 'Axle rise has the predicted sign');
    }
  }
}
console.log('Passed release, steady precession, bearing transfer, torque, energy and rise checks.');
