# Can a gyroscope rise on a fixed pivot?

[Full derivation of the equations of motion](https://victorslupic.github.io/fixed-pivot-gyroscope/#derivation) · [Theory of the rise](https://victorslupic.github.io/fixed-pivot-gyroscope/why.html) · [One-page PDF](https://victorslupic.github.io/fixed-pivot-gyroscope/why.pdf)

[Run the interactive simulation](https://victorslupic.github.io/fixed-pivot-gyroscope/) · [Explore the live equations](https://victorslupic.github.io/fixed-pivot-gyroscope/#equations) · [Inspect the solver](fixed-pivot.js) · [Compare the data](summary.csv)

The model describes a spinning wheel inside a freely turning housing. The support fixes one point $O$ and supplies a force through it. That force does no work and exerts zero torque about $O$. Gravity is the only external torque in this model. The bearing transfers angular momentum between the wheel and the housing.

## Explore the simulation

The [equations of motion](https://victorslupic.github.io/fixed-pivot-gyroscope/#equations) update with the controls and time slider. In the default case, select **58 s** to see how gravity opposes the bearing torque on the frame. The gravity component about the shaft is −0.283 mN·m and the bearing contributes +0.363 mN·m to the frame. Because the shaft moves, its angular momentum component also depends on the frame’s angular velocity and inertia.

Open the [live site](https://victorslupic.github.io/fixed-pivot-gyroscope/) or [download the single HTML file](https://raw.githubusercontent.com/VictorSlupic/fixed-pivot-gyroscope/main/index.html) and open it in a browser. It works offline. Press **Play ×5** to replay the rise. Use **58 seconds** to inspect the casing during the rise and **Closest to vertical** to inspect the later motion. Move the weight to the axle or set bearing drag to zero for the two main controls.

The default two-hoop frame with a 7.24 g mass on the low side of the rim starts at 70° from vertical. At 58 s it reaches 14.04°. Through that interval the frame rocks within about 66° relative to the low point on the rim, without a complete roll. Subsequently the frame spins up. The axle passes within 0.445° of vertical at 62.8373 s and tips back to 46.96° at 80 s. At closest approach the frame spins at 340 rpm about the axle and the center of mass has risen 30.96 mm. The kinetic energy has dropped by 27.017 J, of which 26.969 J went to bearing heat and 0.048 J to lift.

This demonstrates a possible rise under classical mechanics. The simulated casing motion differs from a stationary casing. The calculated minimum is a transient, sensitive to the assumed inputs. Neither the unweighted cage with bearing drag nor the loaded cage without drag shows a comparable rise. See [summary.csv](summary.csv) for the controls and [sensitivity.csv](sensitivity.csv) for changes to single inputs. Offsets are in metres, angles in degrees, speeds in rpm, and bearing coefficients in N m s.

![Simulated tilt for the same 7.24 g weight at two positions](Gyroscope.png)

The angle of the load around the shaft relative to the instantaneous low point is atan2(k₂, −k₁). It is well defined away from vertical and distinct from the absolute angular velocity about the shaft. The supplied [trajectories.csv](trajectories.csv) contains 10 samples per second, [rim-detail.csv](rim-detail.csv) contains 100 per second around the rise, and [closest.csv](closest.csv) includes the closest step. The browser's CSV includes the closest step along with 100 samples per second.

## Reproduce the calculations

Use Node.js 18 or later from the repository root. No packages are required.

```sh
node check.js
node run.js
node build.js
node test-app.js
```

The first command checks the equations against analytic controls. The second runs the comparison, time-step convergence tests and parameter sweeps. The third embeds the solver, the derivation in `derivation.html`, the diagram in `axes.html` and the [Crimson Pro fonts](fonts/OFL.txt) in the template `view.html` to generate `index.html` and an identical offline copy, `Gyroscope.html`. The last checks the bundled logic with stand-in controls.

## Connecting the theory to the simulation

The [theory](why.html) uses the wheel center as its height reference for the rim mass. With the notation below, the height of the wheel center above the pivot is $z=Lk_3$ and the height of the added mass relative to the center is $u=dk_1$. In Fig. 1, $k_1=-\sin\theta\cos\psi$ and $k_2=\sin\theta\sin\psi$. Thus the torque in (2) is $-mgd k_2$. The absolute frame rate $\omega$ in (4) is the shaft component $\omega_3$ below. It includes a contribution from precession even when the frame stays at a fixed angle to the low point.

The simulator evaluates the work in (9) using the wheel's loss of spin energy less heat. In the following equations $K$ is a scalar kinetic energy, distinct from the vector $\mathbf K$ below.

$$
W=\frac{h_0^2-h^2}{2J}-Q,\qquad
K=T-\frac{h^2}{2J},\qquad
\Delta z=\frac{W-K-mg\,\Delta u}{Mg}.
$$

Equation (10) tests whether the axle is higher than at release. The equations of motion determine the work and kinetic energy. The [tests](check.js) independently integrate the bearing power over time and compare the predicted changes in both heights with the calculated trajectory. For the split load, the two relative height contributions cancel. The [one-page PDF](why.pdf) is built from the same HTML, MathML and diagrams with `python guide.py` using ReportLab and Times New Roman on Windows.

## Equations in the housing frame

Let $\mathbf e_3$ point along the shaft, $\mathbf k$ be the upward vertical expressed in the housing frame, and $\mathbf H$ be total angular momentum about $O$. The wheel has axial inertia $J$ and absolute axial angular momentum $h$. The inertia tensor $\mathsf D$ about $O$ includes everything except the wheel's axial inertia. For total mass $M$, define $\mathbf K=Mg\mathbf r_{\rm cm}$, with position measured from $O$.

$$
\mathsf D=\begin{pmatrix}A&0&D\\0&B&0\\D&0&C\end{pmatrix},
\qquad \boldsymbol\omega=\mathsf D^{-1}(\mathbf H-h\mathbf e_3),
\qquad s=h/J-\omega_3 .
$$

Here $\boldsymbol\omega$ is the housing's angular velocity and $s$ is the relative bearing speed. A viscous torque $+\beta s$ acts on the housing and its opposite on the rotor. With $Q$ the accumulated heat,

$$
\dot{\mathbf k}=\mathbf k\times\boldsymbol\omega,\qquad
\dot{\mathbf H}=-\mathbf K\times\mathbf k+\mathbf H\times\boldsymbol\omega,\qquad
\dot h=-\beta s,\qquad \dot Q=\beta s^2 .
$$

The cross products with $\boldsymbol\omega$ account for the rotating coordinates. The bearing torques cancel in the total angular momentum equation. Two checks follow directly.

$$
\mathbf H\cdot\mathbf k=\text{constant},\qquad
\tfrac12\boldsymbol\omega^T\mathsf D\boldsymbol\omega+
\tfrac{h^2}{2J}+\mathbf K\cdot\mathbf k+Q=\text{constant}.
$$

Thus a gain in gravitational potential energy requires a drop in kinetic energy sufficient to cover both the lift and the heat. The code integrates these equations with fourth-order Runge–Kutta and shortens the step at high housing roll rates.

## An exact control

For $A=B$, $D=0$ and $\mathbf K=K_z\mathbf e_3$, the equations give $\dot H_3=0$. The axial kinetic energy $(H_3-h)^2/(2C)+h^2/(2J)$ then decreases at exactly $\dot Q$. Subtracting the axial energy and heat from the conserved total leaves

$$
\tfrac12 A(\omega_1^2+\omega_2^2)+K_z\cos\theta
=\text{constant},\qquad \cos\theta=\mathbf k\cdot\mathbf e_3 .
$$

With the housing initially still and $K_z>0$, the first term starts at zero and stays nonnegative. **The symmetric gyro cannot rise above its release height**, even as the rotor slows. An initially precessing housing has a different energy budget.

## What breaks the symmetry?

The cage model splits the frame mass equally between an equatorial hoop and a meridional hoop. The balanced control averages the latter over all azimuths. An extra mass $m$ at $(d,0,L)$ introduces $D=-mdL$ and $K_x=mgd$. Projecting the total momentum equation onto the shaft gives

$$
\dot H_3=-K_x k_2+(A-B)\omega_1\omega_2+D\omega_2\omega_3 .
$$

Unequal transverse inertias or an eccentric load can change $H_3$, allowing energy exchange between roll and tilt. Rise depends on the parameters and release orientation. Compare both shaft tilt and center-of-mass height $U/(Mg)$, where $U=\mathbf K\cdot\mathbf k$. Their extrema can differ.

## Inputs and limits

The fixed joint can pull as well as push. The simulation allows unrestricted motion and does not check for lift-off or collisions with a stand. A gyro resting loosely on a stand may lose contact when the model would require a pulling force.

- The [manufacturer's manual, p. 7](https://www.gyroscope.com/images/super/SuperManual9C-EN.pdf#page=7) lists $J=5.5\times10^{-5}$ kg m², a 62.5 mm housing diameter, a 111.2 g brass disk and 4.7 g shaft assembly. The transverse rotor inertia of $2.93\times10^{-5}$ kg m² is a geometric estimate.
- [Experiment 15](https://ecency.com/%40mes/mesexperiments-15-gyroscopes-tend-to-rise-until-precession-rate-has-peaked-interesting) estimates 45 mm from pivot to rotor center. The model puts the frame and rotor centers there. Its baseline 150.77 g combines the reported 150.69 g gyro and 0.08 g tape from [Experiment 26](https://www.youtube.com/watch?v=YbqSemNEw_Q). The effective frame mass is the remainder after subtracting the 115.9 g rotor assembly.
- [Experiment 27](https://ecency.com/%40mes/mesexperiments-27-spin-friction-can-make-gyroscope-rise-from-steep-70-angle-no-casing-rotation) reports a 70° release and an additional 7.24 g weight intended to prevent visible casing spin. The housing remains free in the equations. The weight's offset and initial azimuth are modeling choices.
- The default 10,000 RPM and bearing coefficient $10^{-6}$ N m s are illustrative. No direct launch-speed or bearing-torque measurement was available for that trial. The hoop geometry, ideal point support and viscous law are assumptions. These calculations test mechanisms without establishing the actual joint geometry, cause of rise or timing in the footage.
