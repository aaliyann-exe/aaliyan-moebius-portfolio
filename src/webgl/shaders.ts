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
${waveMotion}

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
    vec2 outward = radial / max(r, 0.001);
    vec2 crosswind = vec2(-outward.y, outward.x);
    float initialRadius = waveStart(heldCharge, ice);
    float speed = waveSpeed(waves[i].xy, initialRadius, energy, ice);
    float front = (r - initialRadius - age * speed) / waveWidth(age, energy, ice);
    float pulse = exp(-6.0 * front * front) * waveFade(age, waveEdgeTime(energy)) * min(power, 1.0);
    float sweptTime = age - max(r - initialRadius, 0.0) / speed;
    float wakeGust = smoothstep(-0.035, 0.13, sweptTime) * (1.0 - smoothstep(0.13, 0.62, sweptTime));
    wakeGust *= (1.0 - smoothstep(0.93 + energy * 0.23, 1.62, age)) * min(power, 1.0);
    float squall = 0.55 + 0.45 * sin(phase * 2.0 + r * 1.2);
    vec2 blow = outward * (0.27 + squall * 0.87) + crosswind * (grain.w - 0.21) * 1.44;
    offset += outward * pulse * mix(0.3, 0.49, ice) * (1.0 + energy);
    offset += wakeGust * mix(0.24, 1.15, ice) * (1.0 + energy) * blow;
    float emberKick = (1.0 - ice) * wakeGust * smoothstep(0.72, 1.0, grain.x);
    offset += (outward * (1.0 + grain.z) + crosswind * (grain.w - 0.5)) * emberKick * 1.2;

    float scatter = 0.0;
    if (heldCharge > 0.0) {
      vec2 start = focusGrain(radial, heldCharge, releaseHold[i].x);
      float echo = 1.0 - smoothstep(0.03, 0.88, age);
      float cluster = 1.0 - smoothstep(1.8, 5.3, r);
      scatter = age * echo * cluster * heldCharge;
      vec2 launch = normalize(start + 0.01 * vec2(cos(phase), sin(phase)));
      offset += (start - radial) * echo + launch * scatter * speed * (0.55 + grain.w);
      freeze = max(freeze, smoothstep(0.52, 1.0, heldCharge) * echo * cluster);
    }
    gust += pulse + wakeGust * 0.65;
    gustDirection += blow * (pulse + wakeGust);
    flash += pulse + wakeGust * 0.4 + scatter * 3.0 + emberKick;
    tier = max(tier, 0.63 * pulse + scatter);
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
  vec3 frozen = iceTier(0.12 + dust.x * 0.48 + dust.z * 0.20);
  frozen = mix(frozen, vec3(0.69, 0.91, 1.0), core * dust.w * 0.48);
  float opacity = mix(ember * dust.y, flake * dust.y * 1.48, ice) + mix(ember, flake, ice) * dust.z * 0.56;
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
  // Fire draws its flame circle only for a held release; ordinary fire clicks use the heat-haze pass.
  fireGain = heldCharge > 0.0 ? 1.0 : 0.0;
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
    // Translucent cool breeze: pale palette, ~half the opacity, wide soft feathering.
    float crest = trace(offset - 0.06, mix(0.34, 0.18, energy));
    float stream = angle * 15.0 + offset * (3.9 + 1.2 * sin(angle * 5.0)) - age * 13.0;
    float ribbons = trace(sin(stream * 2.0), 0.48) * smoothstep(-1.0, -0.2, offset)
      * (1.0 - smoothstep(-0.30, 0.26, offset));
    float gusts = grainNoise(unit * (16.0 + offset * 2.2) + vec2(-age * 4.0, age * 2.0));
    float spray = trace(offset + 0.44 + 0.17 * sin(angle * 13.0 - age * 8.0), 0.26) * gusts;
    vec3 frost = mix(vec3(0.32, 0.62, 0.84), vec3(0.82, 0.94, 1.0), ribbons * 0.7 + spray * 0.3);
    float frostAlpha = crest * (0.19 + 0.17 * gusts) + ribbons * 0.24 + spray * 0.15;
    frostAlpha += 0.09 * trace(offset + 0.23, 0.90) * gusts;
    frostAlpha += 0.10 * trace(offset - 0.02, 0.80);
    color = mix(color, frost, fireGain > 0.0 ? ice : 1.0);
    alpha = mix(alpha, frostAlpha, ice);
  }
  float feather = 1.0 - smoothstep(mix(0.87, 0.52, ice), 1.0, abs(band));
  gl_FragColor = vec4(color, alpha * gain * feather);
  #include <colorspace_fragment>
}
`

export const heatHazeVertex = /* glsl */ `
varying vec2 screenUv;
void main() {
  screenUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const heatHazeFragment = /* glsl */ `
uniform sampler2D sceneColor;
uniform vec4 waves[3];
uniform vec2 releaseHold[3];
uniform float ice;
varying vec2 screenUv;
${waveMotion}
${turbulenceField}
vec2 heatFlow(vec2 radial, float age) {
  vec2 plume = radial * vec2(14.0, 7.0) - vec2(1.7, 16.0) * age;
  float billow = grainNoise(plume);
  float ripple = grainNoise(plume * 2.2 + vec2(age * 7.0, billow * 2.4));
  return vec2(billow * 0.72 + ripple * 0.28, ripple) * 2.0 - 1.0;
}

void main() {
  vec2 view = (screenUv * 2.0 - 1.0) * halfView;
  vec2 offset = vec2(0.0);
  vec2 dispersion = vec2(0.0);
  float edge = 0.0;
  float coverage = 0.0;
  for (int i = 0; i < 3; ++i) {
    vec4 wave = waves[i];
    float heldCharge = releaseHold[i].y;
    // Ordinary fire clicks only; held releases draw the flame circle instead.
    if (heldCharge > 0.0 || wave.w <= 0.0 || wave.z >= 1.65) continue;
    float energy = waveEnergy(wave.w);
    float gain = waveFade(wave.z, waveEdgeTime(energy)) * min(wave.w, 1.0) * (1.0 - ice);
    if (gain <= 0.0) continue;
    vec2 radial = view - wave.xy;
    float r = length(radial);
    float start = waveStart(heldCharge, 0.0);
    float radius = start + wave.z * waveSpeed(wave.xy, start, energy, 0.0);
    float front = (r - radius) / waveWidth(wave.z, energy, 0.0);
    if (abs(front) >= 1.0) continue;

    vec2 outward = radial / max(r, 0.001);
    vec2 tangent = vec2(-outward.y, outward.x);
    vec2 convection = heatFlow(radial, wave.z);
    float rim = front - convection.x * 0.28;
    float lens = rim * exp(-7.0 * rim * rim);
    float strength = gain * (1.0 - smoothstep(0.12, 1.0, abs(front))) * (1.0 + energy * 0.5);
    coverage += strength;
    offset += (outward * (lens * 0.48 + convection.x * 0.21) + tangent * convection.y * 0.13) * strength;
    dispersion += outward * lens * strength * 0.052;
    edge += lens * strength * 4.0;
  }

  if (coverage <= 0.0) discard;
  vec2 source = screenUv + offset / (2.0 * halfView);
  vec2 fringe = dispersion / (2.0 * halfView);
  vec3 color = vec3(texture2D(sceneColor, source + fringe).r,
    texture2D(sceneColor, source).g, texture2D(sceneColor, source - fringe).b);
  // The weak caustic keeps the mirage visible on the flat clear color between embers.
  color += clamp(edge, 0.0, 1.0) * vec3(0.024, 0.016, 0.008);
  color += clamp(-edge, 0.0, 1.0) * vec3(-0.013, -0.007, 0.012);
  // The framebuffer copy already contains display-encoded color.
  gl_FragColor = vec4(color, 1.0);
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

// 6-point crystalline snowflake (from 0bdc630) drawn over the ice pure-pull vortex.
vec4 snowflake(vec2 p) {
  float r = length(p);
  float a = atan(p.y, p.x + 0.00001);
  float sector = a - floor(a / 1.047198 + 0.5) * 1.047198;
  vec2 wedge = vec2(r * cos(sector), r * abs(sin(sector)));
  float hex = r * cos(0.523599 - abs(sector));
  float body = 1.0 - smoothstep(0.14, 0.29, hex);
  float spokes = trace(wedge.y, 0.014) * (1.0 - smoothstep(0.58, 0.71, wedge.x));
  float branches = max(trace(wedge.y - (wedge.x - 0.22) * 0.63, 0.014) * step(0.22, wedge.x),
    trace(wedge.y - (wedge.x - 0.41) * 0.63, 0.012) * step(0.41, wedge.x));
  branches *= 1.0 - smoothstep(0.50, 0.64, r);
  float lattice = smoothstep(0.34, 0.9, charge) * trace(hex - 0.51, 0.017);
  float glimmer = pow(0.5 + 0.5 * cos(a * 6.0 - clockTime * 3.0), 4.0);
  float facets = trace(hex - 0.25, 0.025) + trace(hex - 0.37, 0.015) * charge + lattice;
  float frostAlpha = 0.24 * body + 0.62 * spokes + 0.53 * branches + facets * (0.36 + 0.34 * glimmer);
  vec3 prism = mix(vec3(0.48, 0.88, 0.93), vec3(0.57, 0.38, 0.98), glimmer);
  vec3 frost = mix(iceTier(charge), prism, smoothstep(0.62, 1.0, charge) * 0.74);
  frost = mix(frost, vec3(0.96, 1.0, 1.0), body * (0.32 + glimmer * 0.53));
  return vec4(frost, frostAlpha);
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
    float spinAngle = clockTime * (0.65 + charge * 0.85);
    float sc = cos(spinAngle), sn = sin(spinAngle);
    vec2 sp = mat2(sc, -sn, sn, sc) * p * 1.43;
    vec4 crystal = snowflake(sp);
    float crystalAlpha = crystal.a * ice;
    float fireAlpha = alpha * (1.0 - ice);
    alpha = fireAlpha + crystalAlpha;
    color = (color * fireAlpha + crystal.rgb * crystalAlpha) / max(alpha, 0.0001);
  }
  gl_FragColor = vec4(color, min(alpha, 0.98) * smoothstep(0.0, 0.20, charge));
  #include <colorspace_fragment>
}
`
