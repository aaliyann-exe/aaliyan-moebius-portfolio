const waveMotion = /* glsl */ `
float waveSpeed(float energy, float span) {
  return 5.8 + span * 1.15 * energy;
}
`

const palette = /* glsl */ `
vec3 fireTier(float t) {
  vec3 hot = mix(vec3(0.73, 0.009, 0.038), vec3(1.0, 0.19, 0.018), smoothstep(0.0, 0.34, t));
  hot = mix(hot, vec3(1.0, 0.69, 0.16), smoothstep(0.30, 0.70, t));
  return mix(hot, vec3(0.68, 0.83, 1.0), smoothstep(0.69, 1.0, t));
}
vec3 iceTier(float t) {
  vec3 frost = mix(vec3(0.27, 0.59, 0.84), vec3(0.026, 0.55, 0.81), smoothstep(0.0, 0.58, t));
  return mix(frost, vec3(0.32, 0.38, 0.94), smoothstep(0.54, 1.0, t));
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
uniform float charge, spin, releaseSpin[3];
varying vec4 dust;
varying vec3 streak;
varying float tier;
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
  float pull = smoothstep(0.0, 0.65, strength) * (1.0 - smoothstep(2.2, 6.7, r));
  float theta = atan(delta.y, delta.x + 0.00001);
  float turn = theta + (angle + r * 0.8) * pull;
  float size = 0.23 + strength * 0.33;
  vec2 fire = vec2(cos(turn), sin(turn)) * size * (0.33 + grain.z * 1.2);
  fire.y = fire.y * 1.14 + 0.09 * sin(turn * 3.0);
  float sector = floor(theta / 1.047198 + 0.5) * 1.047198;
  vec2 axis = vec2(cos(sector), sin(sector));
  vec2 frost = axis * size * (0.2 + grain.z * 1.65);
  frost += vec2(-axis.y, axis.x) * size * (grain.w - 0.5) * 0.58;
  return mix(delta, mix(fire, frost, ice), pull);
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
  vec2 push = near * reach * (normal * 0.80 + tangent * (0.34 + vortex * 1.05));
  push += trail * (velocity * 0.038 + flow.xy * (0.22 + turbulence * 0.20));
  p.z += near * (0.13 + 0.16 * flow.z) + trail * flow.z * 0.16;

  float flash = 0.0;
  tier = 0.0;
  float span = cameraDistance * 0.364 * length(vec2(1.6 * aspectScale, 1.0));
  for (int i = 0; i < 3; ++i) {
    float age = waves[i].z;
    if (age >= 3.2) continue;
    vec2 radial = plane - waves[i].xy;
    float r = length(radial);
    float power = waves[i].w;
    float energy = clamp((power - 1.0) / 2.2, 0.0, 1.0);
    float speed = waveSpeed(energy, span);
    float front = (r - age * speed) / (0.18 + 0.68 * energy + age * 0.12);
    float pulse = power * exp(-front * front) * (1.0 - smoothstep(0.2, 2.2, age));
    float echo = (1.0 - smoothstep(0.0, 1.45, age)) * step(0.001, energy);
    vec2 start = focusGrain(radial, energy, releaseSpin[i]);
    float cluster = (1.0 - smoothstep(2.1, 5.7, r)) * fade;
    vec2 eject = normalize(start + vec2(0.0001)) * span * energy * (0.3 + grain.w * 0.75);
    float lift = (1.0 - exp(-age * 5.5)) * echo * cluster;
    push += (start - radial) * echo + eject * lift + flow.xy * lift * (0.4 + grain.z);
    push += radial / max(r, 0.001) * pulse * (0.48 + 0.55 * energy);
    flash += pulse + lift * energy;
    tier = max(tier, energy * max(clamp(pulse, 0.0, 1.0), echo * cluster));
  }
  if (charge > 0.0) {
    vec2 radial = plane - well;
    float gathered = 1.0 - smoothstep(2.2, 6.7, length(radial));
    push = push * (1.0 - charge * gathered) + focusGrain(radial, charge, spin) - radial;
    flash += charge * gathered * (0.65 + 0.55 * grain.w);
    tier = max(tier, charge * gathered);
  }
  p.xy = (plane + push) * ((cameraDistance - p.z) / cameraDistance);

  vec4 eye = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * eye;
  float glint = smoothstep(0.92, 1.0, grain.x);
  float focus = clamp(cameraDistance / -eye.z, 0.55, 1.55);
  float size = (2.6 + grain.z * 3.3 + glint * mix(3.9, 5.2, ice) + min(flash, 1.0) * 2.6) * focus;
  float elongation = mix(1.22 + grain.w * 0.85 + weights[1] * abs(scrollSpeed) * 1.8, 1.0, ice);
  vec2 direction = normalize(mix(vec2(0.28 + flow.x * 0.26, 1.0), vec2(cos(phase), sin(phase)), ice));
  streak = vec3(direction, elongation);
  gl_PointSize = clamp(size * pixelRatio * elongation * clamp(viewHeight / 850.0, 0.76, 1.25), 1.0, 56.0);
  float flicker = sin(clockTime * (3.0 + 6.0 * grain.w) + phase) * sin(clockTime * 2.6 - phase);
  float shine = pow(0.5 + 0.5 * sin(clockTime * 2.4 + phase), 4.0);
  float illuminated = mix(0.67 + 0.32 * flicker, 0.65 + 0.35 * shine, ice);
  dust = vec4(grain.y, (0.24 + 0.55 * grain.w + flash * 0.55) * focus * illuminated * fade,
    clamp(flash + near * 0.25 + trail * 0.20, 0.0, 1.0), glint);
}
`

export const fragmentShader = /* glsl */ `
uniform float ice, warmth;
varying vec4 dust;
varying vec3 streak;
varying float tier;
${palette}
void main() {
  vec2 uv = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
  vec2 q = vec2(dot(uv, streak.xy), dot(uv, vec2(-streak.y, streak.x)) * streak.z);
  float r2 = dot(q, q);
  float core = exp(-9.0 * r2);
  float ember = (core * 0.81 + exp(-3.5 * r2) * 0.29) * max(0.0, 1.0 - r2);
  float diamond = abs(q.x) * 0.8 + abs(q.y) * 1.4;
  float facet = 1.0 - smoothstep(0.44, 0.78, diamond);
  float flake = max(facet * 0.7, exp(-12.0 * abs(q.x * q.y) - 4.6 * r2) * dust.w);
  vec3 thermal = fireTier(clamp(dust.x * 0.69 - warmth * 0.18, 0.0, 0.7));
  thermal = mix(thermal, fireTier(tier), dust.z);
  thermal = mix(thermal, vec3(1.0, 0.86, 0.56), core * dust.w * (1.0 - tier) * 0.55);
  vec3 frozen = mix(vec3(0.12, 0.34, 0.57), vec3(0.51, 0.76, 0.93), dust.x);
  frozen = mix(frozen, iceTier(tier), dust.z);
  frozen = mix(frozen, vec3(0.95, 0.99, 1.0), facet * dust.w * 0.7);
  gl_FragColor = vec4(mix(thermal, frozen, ice), min(1.0, mix(ember, flake, ice) * (dust.y + dust.z * 0.56)));
  #include <colorspace_fragment>
}
`

export const ringVertex = /* glsl */ `
uniform vec4 waves[3];
uniform float cameraDistance, aspectScale, ice;
varying float band;
varying float gain;
varying float tier;
varying vec2 heading;
${waveMotion}
void main() {
  vec4 wave = waves[gl_InstanceID];
  float energy = clamp((wave.w - 1.0) / 2.2, 0.0, 1.0);
  tier = energy;
  float span = cameraDistance * 0.364 * length(vec2(1.6 * aspectScale, 1.0));
  float radius = wave.z * waveSpeed(energy, span);
  band = (length(position.xy) - 0.95) * 20.0;
  float spread = 0.095 + energy * 0.26 + wave.z * 0.08;
  heading = normalize(position.xy);
  float angle = atan(heading.y, heading.x);
  float fracture = cos(angle - floor(angle / 1.047198 + 0.5) * 1.047198);
  radius *= mix(1.0 + 0.012 * sin(angle * 17.0 - wave.z * 13.0), mix(1.0, fracture, 0.46 * energy), ice);
  vec2 xy = wave.xy + heading * max(0.0, radius + band * spread);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, 0.0, 1.0);
  gain = smoothstep(0.0, 0.035, wave.z) * (1.0 - smoothstep(0.08, mix(0.57, 1.2, energy), wave.z)) * wave.w;
}
`

export const ringFragment = /* glsl */ `
uniform float ice;
varying float band;
varying float gain;
varying float tier;
varying vec2 heading;
${palette}
void main() {
  float angle = atan(heading.y, heading.x);
  float core = exp(-23.0 * band * band);
  float shards = pow(0.5 + 0.5 * cos(angle * 60.0 + sin(angle * 19.0)), 4.0);
  float ash = 0.7 + 0.3 * sin(angle * 31.0 + sin(angle * 18.0) + band * 4.0);
  float wake = exp(-15.0 * (band + 0.60) * (band + 0.60));
  float alpha = (0.17 * (1.0 - abs(band)) + 0.40 * core + mix(0.16 * ash, 0.13 + shards * 0.36, ice) * wake) * gain;
  vec3 fire = mix(fireTier(tier), vec3(1.0, 0.91, 0.71), core * 0.28 * (1.0 - tier));
  vec3 frost = mix(iceTier(tier), vec3(0.91, 0.98, 1.0), 0.30 * shards);
  gl_FragColor = vec4(mix(fire, frost, ice), min(alpha, 0.85));
  #include <colorspace_fragment>
}
`

export const chargeVertex = /* glsl */ `
uniform vec2 well;
uniform float charge, stillGlow;
varying vec2 local;
void main() {
  local = position.xy;
  float size = mix(0.45, 1.45, charge) + stillGlow * 0.13;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(well + local * size, 0.0, 1.0);
}
`

export const chargeFragment = /* glsl */ `
uniform float clockTime, charge, ice, stillGlow;
varying vec2 local;
${palette}

float trace(float distanceToLine, float width) {
  return 1.0 - smoothstep(width * 0.34, width, abs(distanceToLine));
}

void main() {
  vec2 p = local;
  float r = length(p);
  if (stillGlow > 0.0) {
    gl_FragColor = vec4(mix(fireTier(0.35), iceTier(0.5), ice), exp(-8.0 * r * r) * stillGlow * 0.48);
    #include <colorspace_fragment>
    return;
  }
  float a = atan(p.y, p.x + 0.00001);
  float time = clockTime;
  float tongues = sin(a * 6.0 + time * 3.6 + sin(a * 3.0 - time * 2.1) - r * 9.0);
  float eddies = sin(a * 11.0 - time * 6.8 + r * 14.0) * sin(a * 4.0 + time * 5.0);
  float flameRadius = 0.32 + 0.067 * tongues + 0.045 * eddies + max(p.y, 0.0) * 0.21;
  float heat = 0.024 * sin(a * 18.0 - 13.0 * r + time * 8.0);
  float corona = trace(r - flameRadius - 0.1 - heat, 0.09) * (0.50 + 0.50 * tongues);
  float flame = 1.0 - smoothstep(flameRadius * 0.42, flameRadius, r);
  float hotCore = exp(-20.0 * r * r);
  float fireAlpha = flame * 0.83 + corona * (0.22 + charge * 0.26) + exp(-4.8 * r * r) * 0.27;
  vec3 fire = mix(fireTier(charge), mix(vec3(1.0, 0.85, 0.51), vec3(0.9, 0.97, 1.0), charge), hotCore * 0.82);

  float sector = a - floor(a / 1.047198 + 0.5) * 1.047198;
  vec2 wedge = vec2(r * cos(sector), r * abs(sin(sector)));
  float hex = r * cos(0.523599 - abs(sector));
  float body = 1.0 - smoothstep(0.14, 0.29, hex);
  float spokes = trace(wedge.y, 0.014) * (1.0 - smoothstep(0.58, 0.71, wedge.x));
  float branches = max(trace(wedge.y - (wedge.x - 0.22) * 0.63, 0.014) * step(0.22, wedge.x),
    trace(wedge.y - (wedge.x - 0.41) * 0.63, 0.012) * step(0.41, wedge.x));
  branches *= 1.0 - smoothstep(0.50, 0.64, r);
  float lattice = smoothstep(0.34, 0.9, charge) * trace(hex - 0.51, 0.017);
  float glimmer = pow(0.5 + 0.5 * cos(a * 6.0 - time * 3.0), 4.0);
  float facets = trace(hex - 0.25, 0.025) + trace(hex - 0.37, 0.015) * charge + lattice;
  float frostAlpha = 0.24 * body + 0.62 * spokes + 0.53 * branches + facets * (0.36 + 0.34 * glimmer);
  vec3 prism = mix(vec3(0.48, 0.88, 0.93), vec3(0.57, 0.38, 0.98), glimmer);
  vec3 frost = mix(iceTier(charge), prism, smoothstep(0.62, 1.0, charge) * 0.74);
  frost = mix(frost, vec3(0.96, 1.0, 1.0), body * (0.32 + glimmer * 0.53));
  float alpha = mix(fireAlpha, frostAlpha, ice) * smoothstep(0.0, 0.2, charge);
  gl_FragColor = vec4(mix(fire, frost, ice), min(alpha, 0.94));
  #include <colorspace_fragment>
}
`
