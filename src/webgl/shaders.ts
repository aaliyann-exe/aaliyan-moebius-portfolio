const waveMotion = /* glsl */ `
uniform vec2 halfView;

float waveEnergy(float power) {
  return clamp((power - 1.0) / 2.2, 0.0, 1.0);
}
float holdRadius(float strength, float frozen) {
  return mix(mix(0.20, 0.66, strength), mix(0.33, 1.62, strength), frozen);
}
float waveEdge(vec2 origin) {
  return length(halfView + abs(origin)) + 0.9;
}
float waveEdgeTime(float energy) {
  return mix(0.62, 1.19, energy);
}
float waveSpeed(vec2 origin, float start, float energy, float frozen) {
  float speed = mix(5.8 + 4.5 * energy, 6.6, frozen);
  return max(speed, (waveEdge(origin) - start) / waveEdgeTime(energy));
}
float waveStart(float strength, float frozen) {
  return holdRadius(strength, frozen) * smoothstep(0.0, 0.15, strength);
}
float waveWidth(float age, float energy, float frozen) {
  return mix(0.34 + 0.36 * energy, 0.39 + 1.35 * energy, frozen) + age * 0.16;
}
float waveFade(float age, float edgeTime) {
  return smoothstep(0.0, 0.04, age) * (1.0 - smoothstep(edgeTime, 1.65, age));
}
`

const palette = /* glsl */ `
vec3 fireTier(float t) {
  vec3 hot = mix(vec3(0.73, 0.009, 0.038), vec3(1.0, 0.19, 0.018), smoothstep(0.0, 0.34, t));
  hot = mix(hot, vec3(1.0, 0.69, 0.16), smoothstep(0.30, 0.70, t));
  return mix(hot, vec3(0.68, 0.83, 1.0), smoothstep(0.69, 1.0, t));
}
vec3 iceTier(float t) {
  return mix(vec3(0.025, 0.16, 0.33), vec3(0.12, 0.48, 0.73), t);
}
vec3 blueFlame(float heat) {
  vec3 blue = mix(vec3(0.015, 0.06, 0.82), vec3(0.08, 0.56, 1.0), smoothstep(0.06, 0.62, heat));
  return mix(blue, vec3(0.86, 0.96, 1.0), smoothstep(0.60, 1.0, heat));
}
`

const smokeMotion = /* glsl */ `
const float smokeEdgeTime = 1.40;

vec2 smokeTorus(vec2 origin, float age, float energy, float heldCharge) {
  float travel = 0.64 * age + 0.06 * (1.0 - exp(-6.0 * age));
  float speed = 5.8 + 4.5 * energy;
  float start = waveStart(heldCharge, 0.0);
  float edgeTravel = 0.64 * smokeEdgeTime + 0.06 * (1.0 - exp(-6.0 * smokeEdgeTime));
  float extra = max(0.0, waveEdge(origin) - start - edgeTravel * speed);
  float progress = age / smokeEdgeTime;
  float radius = start + travel * speed + extra * progress * progress;
  float tube = 0.22 + 0.23 * energy + 0.50 * age;
  return vec2(radius, tube);
}
`

export const vertexShader = /* glsl */ `
attribute vec3 filaments;
attribute vec3 constellations;
attribute vec3 frequency;
attribute vec3 timeline;
attribute vec3 aperture;
attribute vec4 grain;
uniform float weights[6];
uniform float clockTime, aspectScale, pixelRatio, scrollSpeed, ice, drift;
uniform float cameraDistance, viewHeight, radius, turbulence, vortex, presence;
uniform vec2 cursor, wake, velocity;
uniform vec4 waves[3]; // Interaction plane xy, age, power.
uniform vec2 well;
uniform bool holding;
uniform float charge, spin;
uniform vec2 releaseHold[3]; // Spin and charge on the last held frame.
varying vec4 dust;
varying vec3 streak;
varying float tier;
varying float freeze;
varying vec2 smokeDust;
${waveMotion}
${smokeMotion}

vec3 gradient(vec3 cell) {
  vec3 h = fract(cell * vec3(0.1031, 0.1030, 0.0973));
  h += dot(h, h.yxz + 33.33);
  return fract((h.xxy + h.yxx) * h.zyx) * 2.0 - 1.0;
}

// Analytic derivative of a compact 3D simplex kernel.
vec3 corner(vec3 cell, vec3 offset) {
  float m = max(0.6 - dot(offset, offset), 0.0);
  vec3 g = gradient(cell);
  return m*m*m * (m*g - 8.0*offset*dot(g, offset));
}
vec3 curl(vec3 p) {
  vec3 cell = floor(p + dot(p, vec3(1.0 / 3.0)));
  vec3 a = p - cell + dot(cell, vec3(1.0 / 6.0));
  vec3 order = step(a.yzx, a.xyz);
  vec3 b = min(order, 1.0 - order.zxy);
  vec3 c = max(order, 1.0 - order.zxy);
  vec3 derivative = corner(cell, a) + corner(cell+b, a-b+1.0/6.0)
    + corner(cell+c, a-c+1.0/3.0) + corner(cell+1.0, a-0.5);
  return 24.0 * cross(derivative, vec3(0.44, 0.71, -0.55));
}

vec2 focusGrain(vec2 delta, float strength, float angle) {
  float r = length(delta);
  float pull = pow(strength, 0.72) * mix(0.68, 1.0, smoothstep(0.12, 0.72, grain.x));
  float theta = atan(delta.y, delta.x + 0.00001);
  float turn = theta + (angle * mix(0.84, 1.16, grain.y) + atan(r) * mix(3.0, 3.6, ice)) * pull;
  float orbit = holdRadius(1.0, ice) * mix(0.32, 1.30, pow(grain.z, 0.76));
  // Rotation changes the angle only. The target radius is always closer to the well.
  float distanceToWell = mix(r, min(r * 0.65, orbit), pull);
  return vec2(cos(turn), sin(turn)) * distanceToWell;
}

void main() {
  vec3 p = position * weights[0] + filaments * weights[1] + constellations * weights[2]
    + frequency * weights[3] + timeline * weights[4] + aperture * weights[5];
  float phase = grain.y * 6.283185;
  float altitude = mod(position.y + drift * (0.45 + grain.z * 0.95) + 5.4, 10.8) - 5.4;
  p.y += weights[0] * (altitude - position.y)
    + (1.0 - weights[0]) * mix(0.24, -0.16, ice) * sin(clockTime * 0.54 + phase);
  p.x += sin(clockTime * mix(0.82, 0.48, ice) + phase + altitude * 0.7) * mix(0.24, 0.36, ice);
  float fade = 1.0 - weights[0] * smoothstep(4.15, 5.38, abs(altitude));
  vec3 flow = curl(p * 0.54 + vec3(0.13, -0.09, 0.11) * clockTime * mix(1.0, 0.42, ice));
  p += flow * turbulence * (0.035 + weights[3] * 0.14);
  p.x += weights[1] * (0.16 * sin(clockTime * 0.64 + phase) + scrollSpeed * (0.12 + grain.z * 0.48));
  float harmonic = sin(frequency.x * 1.16 + frequency.z - clockTime * 1.4);
  p.y += weights[3] * (0.22 + turbulence * 0.27) * harmonic;
  float twist = weights[3] * vortex * 0.44 * harmonic
    + weights[5] * 0.085 * sin(clockTime * 0.42 + aperture.z * 0.8);
  p.xy = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * p.xy;
  p.x *= aspectScale;

  // Compare at equal projected depth so the cursor touches the same pixels at every z.
  float depthScale = (cameraDistance - p.z) / cameraDistance;
  vec2 plane = p.xy / depthScale;
  vec2 offset = vec2(0.0);
  float hoverFlash = 0.0;
  if (!holding) {
    vec2 delta = plane - cursor;
    float d = length(delta);
    vec2 normal = delta / max(d, 0.001);
    float reach = max(radius, 0.0001);
    float near = presence * (1.0 - smoothstep(0.0, reach, d)) * step(0.001, radius);
    vec2 tail = cursor - wake;
    float t = clamp(dot(plane - wake, tail) / max(dot(tail, tail), 0.0001), 0.0, 1.0);
    vec2 wakeDelta = plane - (wake + t * tail);
    float trail = presence * exp(-3.0 * dot(wakeDelta, wakeDelta) / (reach * reach))
      * min(length(velocity) * 0.13 + length(tail) * 0.45, 1.0) * step(0.001, radius);
    vec2 tangent = vec2(-normal.y, normal.x);
    offset = near * reach * (normal * 0.80 + tangent * (0.34 + vortex * 1.05));
    offset += trail * (velocity * 0.038 + flow.xy * (0.22 + turbulence * 0.20));
    p.z += near * (0.13 + 0.16 * flow.z) + trail * flow.z * 0.16;
    hoverFlash = near * 0.25 + trail * 0.20;
  }

  float flash = 0.0;
  tier = 0.0;
  freeze = 0.0;
  smokeDust = vec2(0.0);
  float gust = 0.0;
  vec2 gustDirection = vec2(0.0);
  for (int i = 0; i < 3 && !holding; ++i) {
    float age = waves[i].z;
    if (age >= 1.65 || waves[i].w <= 0.0) continue;
    vec2 radial = plane - waves[i].xy;
    float r = length(radial);
    float power = waves[i].w;
    float energy = waveEnergy(power);
    float heldCharge = releaseHold[i].y;
    float smokeWeight = heldCharge > 0.0 ? 1.0 - ice : 0.0;
    vec2 outward = radial / max(r, 0.001);
    vec2 crosswind = vec2(-outward.y, outward.x);
    if (smokeWeight > 0.0 && grain.x < 0.38) {
      vec2 torus = smokeTorus(waves[i].xy, age, energy, heldCharge);
      float rim = 1.0 - smoothstep(0.40, 2.5, abs(r - torus.x) / torus.y);
      float captured = heldCharge * (1.0 - smoothstep(0.5, 2.9, r));
      float fadeOut = waveFade(age, smokeEdgeTime) * min(power, 1.0);
      float carried = max(rim * 0.70, captured) * fadeOut;
      float ember = step(0.89, grain.w);
      float roll = phase + age * (8.0 + grain.z * 6.0) - releaseHold[i].x;
      float shed = age * (grain.z - 0.48 + ember * 0.72) * (1.45 + energy);
      float loft = sin(roll) * torus.y * 0.72 + age * (0.18 + grain.w * 0.85);
      vec2 launch = normalize(radial + 0.01 * vec2(cos(phase), sin(phase)));
      vec2 ashPosition = launch * (torus.x + cos(roll) * torus.y * 0.86 + shed);
      ashPosition += crosswind * (grain.w - 0.5) * age * 1.25 + vec2(0.0, loft * 0.48);
      offset += (ashPosition - radial) * carried * smokeWeight;
      p.z += loft * carried * smokeWeight;
      smokeDust = max(smokeDust, carried * vec2(1.0, ember * (1.0 - smoothstep(0.22, 0.92, age))));
    }

    float ripple = 1.0 - smokeWeight;
    if (ripple > 0.0) {
      float initialRadius = waveStart(heldCharge, ice);
      float speed = waveSpeed(waves[i].xy, initialRadius, energy, ice);
      float front = (r - initialRadius - age * speed) / waveWidth(age, energy, ice);
      float pulse = exp(-6.0 * front * front) * waveFade(age, waveEdgeTime(energy)) * min(power, 1.0);
      float sweptTime = age - max(r - initialRadius, 0.0) / speed;
      float wakeGust = smoothstep(-0.035, 0.13, sweptTime) * (1.0 - smoothstep(0.13, 0.62, sweptTime));
      wakeGust *= (1.0 - smoothstep(0.93 + energy * 0.23, 1.62, age)) * min(power, 1.0);
      float squall = 0.55 + 0.45 * sin(phase * 2.0 + r * 1.2);
      vec2 blow = outward * (0.27 + squall * 0.87) + crosswind * (grain.w - 0.21) * 1.44;
      offset += outward * pulse * mix(0.3, 0.49, ice) * (1.0 + energy) * ripple;
      offset += wakeGust * mix(0.24, 1.15, ice) * (1.0 + energy) * blow * ripple;
      float emberKick = (1.0 - ice) * wakeGust * smoothstep(0.72, 1.0, grain.x);
      offset += (outward * (1.0 + grain.z) + crosswind * (grain.w - 0.5)) * emberKick * 1.2 * ripple;

      float scatter = 0.0;
      if (heldCharge > 0.0) {
        vec2 start = focusGrain(radial, heldCharge, releaseHold[i].x);
        float echo = 1.0 - smoothstep(0.03, 0.88, age);
        float cluster = 1.0 - smoothstep(1.8, 5.3, r);
        scatter = age * echo * cluster * heldCharge;
        vec2 launch = normalize(start + 0.01 * vec2(cos(phase), sin(phase)));
        offset += ((start - radial) * echo + launch * scatter * speed * (0.55 + grain.w)) * ripple;
        freeze = max(freeze, smoothstep(0.52, 1.0, heldCharge) * echo * cluster * ripple);
      }
      gust += (pulse + wakeGust * 0.65) * ripple;
      gustDirection += blow * (pulse + wakeGust) * ripple;
      flash += (pulse + wakeGust * 0.4 + scatter * 3.0 + emberKick) * ripple;
      tier = max(tier, (0.63 * pulse + scatter) * ripple);
    }
  }
  if (holding) {
    vec2 radial = plane - well;
    float gathered = 1.0 - smoothstep(2.2, 6.7, length(radial));
    offset = focusGrain(radial, charge, spin) - radial;
    flash += charge * gathered * (0.65 + 0.55 * grain.w);
    tier = max(tier, 0.84 * charge * gathered);
    freeze = max(freeze, smoothstep(0.52, 1.0, charge) * gathered);
  }
  p.xy = (plane + offset) * ((cameraDistance - p.z) / cameraDistance);

  vec4 eye = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * eye;
  float glint = smoothstep(0.92, 1.0, grain.x);
  float focus = clamp(cameraDistance / -eye.z, 0.55, 1.55);
  float size = (mix(2.6 + grain.z * 3.3, 7.4 + grain.z * 6.2, ice)
    + glint * mix(3.9, 6.0, ice) + min(flash, 1.0) * 2.6) * focus;
  float elongation = mix(1.22 + grain.w * 0.85 + weights[1] * abs(scrollSpeed) * 1.8, 1.0, ice);
  float soot = smokeDust.x * (1.0 - ice);
  size = mix(size, (2.2 + grain.z * 2.4) * focus, soot);
  elongation = mix(elongation, 1.13, soot);
  vec2 direction = normalize(mix(vec2(0.28 + flow.x * 0.26, 1.0) + gustDirection * gust,
    vec2(cos(phase + spin), sin(phase + spin)), ice));
  streak = vec3(direction, elongation);
  gl_PointSize = clamp(size * pixelRatio * elongation * clamp(viewHeight / 850.0, 0.76, 1.25), 1.0, 56.0);
  float flicker = sin(clockTime * (3.0 + 6.0 * grain.w) + phase) * sin(clockTime * 2.6 - phase);
  float shine = pow(0.5 + 0.5 * sin(clockTime * 2.4 + phase), 4.0);
  float illuminated = mix(0.67 + 0.32 * flicker, 0.65 + 0.35 * shine, ice);
  dust = vec4(grain.y, (0.24 + 0.55 * grain.w + flash * 0.55) * focus * illuminated * fade,
    clamp(flash + hoverFlash, 0.0, 1.0), glint);
}
`

export const fragmentShader = /* glsl */ `
uniform float ice, warmth;
varying vec4 dust;
varying vec3 streak;
varying float tier, freeze;
varying vec2 smokeDust;
${palette}

float crystal(vec2 q) {
  float r = length(q);
  float angle = atan(q.y, q.x + 0.00001);
  float sector = mod(angle + 0.523599, 1.047198) - 0.523599;
  vec2 arm = r * vec2(cos(sector), abs(sin(sector)));
  float stem = (1.0 - smoothstep(0.035, 0.11, arm.y)) * (1.0 - smoothstep(0.72, 0.92, arm.x));
  float branch = abs(arm.y - (arm.x - 0.40) * 0.93);
  float fork = (1.0 - smoothstep(0.028, 0.093, branch))
    * smoothstep(0.35, 0.44, arm.x) * (1.0 - smoothstep(0.61, 0.74, arm.x));
  return max(stem, fork * 0.91);
}

void main() {
  vec2 uv = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
  vec2 q = vec2(dot(uv, streak.xy), dot(uv, vec2(-streak.y, streak.x)) * streak.z);
  float r2 = dot(q, q);
  float core = exp(-9.0 * r2);
  float ember = (core * 0.81 + exp(-3.5 * r2) * 0.29) * max(0.0, 1.0 - r2);
  float flake = ice > 0.0 ? crystal(q) : 0.0;
  vec3 thermal = fireTier(clamp(dust.x * 0.69 - warmth * 0.18, 0.0, 0.7));
  thermal = mix(thermal, fireTier(tier), dust.z);
  thermal = mix(thermal, vec3(1.0, 0.86, 0.56), core * dust.w * (1.0 - tier) * 0.55);
  thermal = mix(thermal, blueFlame(0.34 + 0.65 * core), freeze);
  float soot = smokeDust.x;
  float hotSpeck = smokeDust.y;
  vec3 ash = mix(vec3(0.036, 0.031, 0.028), vec3(0.15, 0.12, 0.093), core);
  thermal = mix(thermal, ash, smoothstep(0.0, 0.55, soot));
  thermal = mix(thermal, vec3(0.94, 0.28, 0.052), smoothstep(0.0, 0.65, hotSpeck) * core);
  vec3 frozen = iceTier(0.12 + dust.x * 0.48 + dust.z * 0.20);
  frozen = mix(frozen, vec3(0.69, 0.91, 1.0), core * dust.w * 0.48);
  float opacity = mix(ember * dust.y, flake * dust.y * 1.48, ice) + mix(ember, flake, ice) * dust.z * 0.56;
  opacity += core * (soot * 0.24 + hotSpeck * 0.44) * (1.0 - ice);
  gl_FragColor = vec4(mix(thermal, frozen, ice), min(1.0, opacity));
  #include <colorspace_fragment>
}
`

export const ringVertex = /* glsl */ `
uniform vec4 waves[3];
uniform vec2 releaseHold[3];
uniform float ice;
varying float band, gain, age, energy;
varying vec2 heading;
varying float fireGain;
${waveMotion}
void main() {
  vec4 wave = waves[gl_InstanceID];
  age = wave.z;
  energy = waveEnergy(wave.w);
  float heldCharge = releaseHold[gl_InstanceID].y;
  gain = waveFade(age, waveEdgeTime(energy)) * min(wave.w, 1.0);
  fireGain = heldCharge <= 0.0 ? 1.0 : 0.0;
  if (gain <= 0.0 || (fireGain == 0.0 && ice == 0.0)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float start = waveStart(heldCharge, ice);
  float radius = start + age * waveSpeed(wave.xy, start, energy, ice);
  band = (length(position.xy) - 0.95) * 20.0;
  heading = normalize(position.xy);
  vec2 xy = wave.xy + heading * max(0.0, radius + band * waveWidth(age, energy, ice));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, 0.0, 1.0);
}
`

const turbulenceField = /* glsl */ `
float trace(float distanceToLine, float width) {
  return 1.0 - smoothstep(width * 0.30, width, abs(distanceToLine));
}
float randCell(vec2 cell) {
  vec3 h = fract(cell.xyx * 0.1031);
  h += dot(h, h.yzx + 33.33);
  return fract((h.x + h.y) * h.z);
}
float grainNoise(vec2 xy) {
  vec2 cell = floor(xy);
  vec2 t = fract(xy);
  t = t * t * (3.0 - 2.0 * t);
  return mix(mix(randCell(cell), randCell(cell + vec2(1, 0)), t.x),
    mix(randCell(cell + vec2(0, 1)), randCell(cell + vec2(1, 1)), t.x), t.y);
}
`

export const ringFragment = /* glsl */ `
uniform float ice;
varying float band, gain, age, energy;
varying vec2 heading;
varying float fireGain;
${turbulenceField}
void main() {
  float angle = atan(heading.y, heading.x);
  vec2 unit = normalize(heading);
  float alpha = 0.0;
  vec3 color = vec3(0.0);
  if (ice < 1.0 && fireGain > 0.0) {
    vec2 flame = unit * (11.0 - band * 2.5) + band * vec2(2.8, -4.1);
    float turbulence = grainNoise(flame + vec2(-age * 7.0, age * 3.0));
    float detail = grainNoise(flame * 2.15 + vec2(age * 5.0, -age * 8.0));
    float front = -0.25 + 0.19 * (turbulence - 0.5);
    float tip = 0.12 + 0.79 * pow(turbulence, 1.8) + 0.17 * detail;
    float base = smoothstep(-0.64, -0.28, band);
    float body = base * (1.0 - smoothstep(tip - 0.19, tip, band));
    float core = trace(band - front, 0.19) * (0.74 + 0.26 * detail);
    float strand = trace(detail - 0.53 + band * 0.15, 0.14) * body;
    float heat = clamp(core + body * (0.35 + strand * 0.34) - max(band, 0.0) * 0.42, 0.0, 1.0);
    vec3 fire = mix(vec3(0.34, 0.003, 0.014), vec3(1.0, 0.12, 0.012), smoothstep(0.0, 0.42, heat));
    fire = mix(fire, vec3(1.0, 0.87, 0.46), smoothstep(0.37, 0.78, heat));
    fire = mix(fire, vec3(1.0, 0.99, 0.82), smoothstep(0.78, 1.0, heat));
    alpha = min(1.0, body * (0.61 + 0.38 * strand) + core * 0.74
      + 0.24 * trace(band - tip + 0.11, 0.34));
    color = fire;
  }
  if (ice > 0.0) {
    float curve = 0.07 * sin(angle * 7.0 - age * 6.0) + 0.045 * sin(angle * 19.0 + age * 4.0);
    float offset = band - curve;
    float crest = trace(offset - 0.06, mix(0.21, 0.10, energy));
    float stream = angle * 15.0 + offset * (3.9 + 1.2 * sin(angle * 5.0)) - age * 13.0;
    float ribbons = trace(sin(stream * 2.0), 0.34) * smoothstep(-0.98, -0.3, offset)
      * (1.0 - smoothstep(-0.25, 0.14, offset));
    float gusts = grainNoise(unit * (16.0 + offset * 2.2) + vec2(-age * 4.0, age * 2.0));
    float spray = trace(offset + 0.44 + 0.17 * sin(angle * 13.0 - age * 8.0), 0.16) * gusts;
    vec3 frost = mix(vec3(0.034, 0.22, 0.43), vec3(0.51, 0.79, 0.95), ribbons * 0.7 + spray * 0.3);
    float frostAlpha = crest * (0.38 + 0.35 * gusts) + ribbons * 0.49 + spray * 0.32;
    frostAlpha += 0.18 * trace(offset + 0.23, 0.73) * gusts;
    frostAlpha += 0.20 * trace(offset - 0.02, 0.60);
    color = mix(color, frost, fireGain > 0.0 ? ice : 1.0);
    alpha = mix(alpha, frostAlpha, ice);
  }
  gl_FragColor = vec4(color, alpha * gain * (1.0 - smoothstep(0.87, 1.0, abs(band))));
  #include <colorspace_fragment>
}
`

export const smokeVertex = /* glsl */ `
uniform vec4 waves[3];
uniform vec2 releaseHold[3];
uniform float cameraDistance, ice;
varying vec2 local, origin, torus;
varying float age, gain;
${waveMotion}
${smokeMotion}
void main() {
  vec4 wave = waves[gl_InstanceID];
  age = wave.z;
  origin = wave.xy;
  float energy = waveEnergy(wave.w);
  float heldCharge = releaseHold[gl_InstanceID].y;
  gain = heldCharge > 0.0 ? waveFade(age, smokeEdgeTime) * min(wave.w, 1.0) * (1.0 - ice) : 0.0;
  if (gain <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  torus = smokeTorus(origin, age, energy, heldCharge);
  float depth = torus.y * 1.35;
  float spread = torus.y * 1.72;
  // Expand the proxy annulus to cover the nearest slice under perspective.
  float padding = (length(origin) + torus.x + spread) * depth / max(cameraDistance - depth, 0.1);
  float radius = mix(max(0.0, torus.x - spread - padding), torus.x + spread + padding,
    (length(position.xy) - 0.9) * 10.0);
  local = normalize(position.xy) * radius;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(origin + local, 0.0, 1.0);
}
`

export const smokeFragment = /* glsl */ `
uniform float cameraDistance;
varying vec2 local, origin, torus;
varying float age, gain;

float volumeNoise(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float key = dot(cell, vec3(1.0, 57.0, 113.0));
  vec4 z0 = fract((key + vec4(0.0, 1.0, 57.0, 58.0)) * 0.1031);
  vec4 z1 = fract(z0 + 0.6503);
  z0 = fract(z0 * (z0 + 33.33) * (z0 + 33.33));
  z1 = fract(z1 * (z1 + 33.33) * (z1 + 33.33));
  vec4 corners = mix(z0, z1, f.z);
  return mix(mix(corners.x, corners.y, f.x), mix(corners.z, corners.w, f.x), f.y);
}

void main() {
  vec2 raySlope = (origin + local) / cameraDistance;
  float depth = torus.y * 1.35;
  float distanceFromRing = abs(length(local) - torus.x);
  if (distanceFromRing > torus.y * 1.72 + depth * length(raySlope)) discard;

  float stepSize = 2.0 * depth / float(SMOKE_STEPS);
  float opticalStep = stepSize * length(vec3(raySlope, 1.0)) / torus.y;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  vec2 heading = normalize(local + vec2(0.00001, 0.0));
  float angle = atan(heading.y, heading.x);
  float bulge = volumeNoise(vec3(heading * 3.6, 5.0 + age * 0.65));
  float lobe = (bulge - 0.5) * 0.30 + sin(angle * 9.0 + age * 3.0) * 0.075
    + cos(angle * 17.0 - age * 4.0) * 0.045;
  float rise = sin(angle * 6.0 - age * 2.0) * 0.16;
  float cooling = 1.0 - smoothstep(0.06, 0.76, age);
  vec4 accumulated = vec4(0.0);

  // Integrate extinction and lit density from the camera-facing slice to the far edge.
  for (int i = 0; i < SMOKE_STEPS; ++i) {
    float z = depth - (float(i) + 0.5 + 0.28 * jitter) * stepSize;
    vec2 slice = local - raySlope * z;
    vec2 tube = vec2((length(slice) - torus.x) / torus.y - lobe, z / torus.y - rise);
    float section = length(tube * vec2(0.95, 1.18)) / mix(0.76, 1.0, bulge);
    if (section > 1.36) continue;

    // Roll the turbulence around the torus cross-section as the ring expands.
    float turn = age * 10.0 + section * 2.6 + lobe * 4.0;
    vec2 rolled = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * tube;
    vec2 around = slice / max(length(slice), 0.0001);
    vec3 field = vec3(around * (4.7 + torus.x * 0.82) + rolled.x * vec2(2.8, -2.2), rolled.y * 2.7);
    float clouds = volumeNoise(field + vec3(0.0, 0.0, age * 0.42));
    float wisps = volumeNoise(field * 2.35 + vec3(13.0, 7.0, -age * 0.9));
    float billow = 1.0 - smoothstep(0.35, 1.30, section + (0.48 - clouds) * 0.54);
    billow *= 1.0 - smoothstep(1.12, 1.35, section);
    float curl = smoothstep(0.26, 0.79, clouds * 0.75 + wisps * 0.25);
    float density = billow * mix(0.18, 1.42, curl);

    float light = smoothstep(0.15, 0.92, clouds * 0.64 + wisps * 0.14 + tube.y * 0.28);
    vec3 ash = mix(vec3(0.015, 0.013, 0.013), vec3(0.15, 0.134, 0.114), light);
    float inner = smoothstep(0.07, 0.87, -tube.x) * (1.0 - smoothstep(-0.57, 0.38, tube.y));
    vec3 color = ash + vec3(0.23, 0.065, 0.012) * inner * cooling * (0.22 + curl * 0.78);
    float opacity = 1.0 - exp(-density * opticalStep * 2.65);
    accumulated += (1.0 - accumulated.a) * opacity * vec4(color, 1.0);
    if (accumulated.a > 0.98) break;
  }

  gl_FragColor = vec4(accumulated.rgb / max(accumulated.a, 0.0001), accumulated.a * gain);
  #include <colorspace_fragment>
}
`

export const chargeVertex = /* glsl */ `
uniform vec2 well;
uniform float charge, ice, stillGlow;
varying vec2 local;
${waveMotion}
void main() {
  local = position.xy;
  float size = holdRadius(charge, ice) * 1.95 + stillGlow * 0.27;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(well + local * size, 0.0, 1.0);
}
`

export const chargeFragment = /* glsl */ `
uniform float clockTime, charge, ice, stillGlow, spin;
varying vec2 local;
${palette}
${turbulenceField}

vec4 glacierPlane(int face) {
  if (face == 6) return vec4(0.58, 1.0, 0.18, 0.61);
  if (face == 7) return vec4(-0.63, 1.0, 0.19, 0.68);
  if (face == 8) return vec4(0.08, 1.0, -0.76, 0.63);
  if (face == 9) return vec4(-0.61, -1.0, -0.24, 0.56);
  if (face == 10) return vec4(0.58, -1.0, 0.25, 0.61);
  float a = float(face) * 1.04719755;
  return vec4(cos(a), -0.11, sin(a), 0.31);
}

vec3 glacierView(vec3 point, float angle) {
  float tilt = 0.23 + sin(angle * 0.73) * 0.14;
  float c = cos(tilt), s = sin(tilt);
  point.xy = mat2(c, s, -s, c) * point.xy;
  point.yz = mat2(0.97, 0.24, -0.24, 0.97) * point.yz;
  c = cos(angle);
  s = sin(angle);
  point.xz = mat2(c, s, -s, c) * point.xz;
  return point;
}

vec4 glacier(vec2 p) {
  float angle = spin * 0.20;
  vec3 eye = glacierView(vec3(p, 1.25), angle);
  vec3 ray = glacierView(vec3(0.0, 0.0, -1.0), angle);
  float entry = 0.0, secondEntry = -1.0, exit = 3.0;
  vec3 normal = vec3(0.0);
  // Clip the ray against the sides and angled cuts at the tip and base.
  for (int face = 0; face < 11; ++face) {
    vec4 plane = glacierPlane(face);
    float slope = dot(plane.xyz, ray);
    float gap = plane.w - dot(plane.xyz, eye);
    if (abs(slope) < 0.0001) {
      if (gap < 0.0) return vec4(0.0);
      continue;
    }
    float at = gap / slope;
    if (slope > 0.0) {
      exit = min(exit, at);
    } else if (at > entry) {
      secondEntry = entry;
      entry = at;
      normal = normalize(plane.xyz);
    } else {
      secondEntry = max(secondEntry, at);
    }
  }
  float thickness = exit - entry;
  if (thickness <= 0.0) return vec4(0.0);

  vec3 inside = eye + ray * mix(entry, exit, 0.58);
  float cloud = grainNoise(inside.xy * 15.0 + inside.z * vec2(9.0, -4.0));
  float strata = trace(sin(dot(inside, vec3(15.0, 28.0, -13.0)) + 2.3 * cloud), 0.22);
  float frost = smoothstep(0.44, 0.79, cloud) * (0.25 + 0.75 * strata)
    * smoothstep(0.04, 0.47, thickness);
  float rim = exp(-17.0 * thickness);
  float seam = exp(-65.0 * max(entry - secondEntry, 0.0));
  float fresnel = pow(1.0 - clamp(dot(normal, -ray), 0.0, 1.0), 3.0);
  float light = dot(normal, normalize(glacierView(vec3(-0.6, 0.9, 1.0), angle))) * 0.5 + 0.5;
  vec3 glass = mix(vec3(0.018, 0.13, 0.27), vec3(0.28, 0.67, 0.84), light);
  glass = mix(glass, vec3(0.81, 0.94, 1.0), clamp(frost + seam * 0.57 + fresnel * 0.48, 0.0, 1.0));
  return vec4(glass, 0.19 + (1.0 - light) * 0.13 + frost * 0.26 + max(rim, seam) * 0.32 + fresnel * 0.12);
}

void main() {
  vec2 p = local;
  float r = length(p);
  if (stillGlow > 0.0) {
    gl_FragColor = vec4(mix(fireTier(0.35), iceTier(0.5), ice), exp(-8.0 * r * r) * stillGlow * 0.48);
    #include <colorspace_fragment>
    return;
  }
  float alpha = 0.0;
  vec3 color = vec3(0.0);
  if (ice < 1.0) {
    float a = atan(p.y, p.x + 0.00001);
    float turn = a - spin + r * 9.4;
    vec2 flow = vec2(cos(turn), sin(turn));
    float gas = grainNoise(flow * (4.4 + r * 2.0) + vec2(clockTime * 1.20, -clockTime * 0.85));
    float cells = grainNoise(p * 21.0 + flow * 2.8 + vec2(clockTime * 0.4, 0.0));
    float limb = 0.48 + 0.025 * sin(turn * 6.0) + (gas - 0.5) * 0.08;
    float surface = 1.0 - smoothstep(limb - 0.075, limb + 0.017, r);
    float shade = sqrt(max(0.0, 1.0 - (r / limb) * (r / limb)));
    float flares = trace(gas + 0.12 * sin(turn * 9.0) - 0.52, 0.17);
    float corona = flares * smoothstep(0.31, 0.50, r) * (1.0 - smoothstep(0.52, 0.70 + gas * 0.21, r));
    float heat = clamp(0.17 + shade * (0.32 + gas * 0.57 + cells * 0.26) + corona * 0.29, 0.0, 1.0);
    vec3 fire = mix(vec3(0.70, 0.012, 0.006), vec3(1.0, 0.55, 0.085), smoothstep(0.12, 0.62, heat));
    fire = mix(fire, vec3(1.0, 0.96, 0.73), smoothstep(0.62, 1.0, heat));
    color = mix(fire, blueFlame(heat), smoothstep(0.48, 1.0, charge));
    alpha = surface * 0.96 + corona * 0.72 + exp(-5.2 * r * r) * 0.18;
  }
  if (ice > 0.0) {
    vec4 crystal = glacier(p);
    float crystalAlpha = crystal.a * ice;
    float fireAlpha = alpha * (1.0 - ice);
    alpha = fireAlpha + crystalAlpha;
    color = (color * fireAlpha + crystal.rgb * crystalAlpha) / max(alpha, 0.0001);
  }
  gl_FragColor = vec4(color, min(alpha, 0.98) * smoothstep(0.0, 0.20, charge));
  #include <colorspace_fragment>
}
`
