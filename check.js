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
console.log('Passed release, steady precession, bearing transfer, gravity torque and energy checks.');
