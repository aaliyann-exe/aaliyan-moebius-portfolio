export const vertexShader = /* glsl */ `
attribute vec3 filaments;
attribute vec3 constellations;
attribute vec3 frequency;
attribute vec3 timeline;
attribute vec3 aperture;
attribute vec4 grain;
uniform float weights[6];
uniform float clockTime, aspectScale, pixelRatio, scrollSpeed;
uniform float cameraDistance, viewHeight, radius, turbulence, vortex, presence;
uniform vec2 cursor, wake, velocity;
uniform vec4 waves[3]; // Interaction plane xy, age, power.
uniform vec2 well;
uniform float charge, spin, releaseSpin[3];
varying vec4 dust;
varying vec3 streak;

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

vec2 orbit(vec2 delta, float strength, float angle, float seed) {
  float r = length(delta);
  float turn = angle + strength * (2.6 * r + seed);
  vec2 dir = delta / max(r, 0.0001);
  dir = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * dir;
  float inner = 0.15 + seed * 0.62 + 0.08 * sin(r * 2.0);
  vec2 disc = dir * inner * vec2(1.0, 0.35);
  disc.y += disc.x * 0.23;
  return mix(dir * r, disc, smoothstep(0.0, 1.0, strength));
}

void main() {
  vec3 p = position * weights[0] + filaments * weights[1] + constellations * weights[2]
    + frequency * weights[3] + timeline * weights[4] + aperture * weights[5];
  float phase = grain.y * 6.283185;
  vec3 flow = curl(p * 0.54 + vec3(0.13, -0.09, 0.11) * clockTime);
  p += flow * turbulence * (0.035 + weights[3] * 0.14);
  p.xy += (position.xy - vec2(1.7, 0.0)) * (0.013 * sin(clockTime * 0.48)) * weights[0];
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
  float span = cameraDistance * 0.364 * length(vec2(1.6 * aspectScale, 1.0));
  for (int i = 0; i < 3; ++i) {
    float age = waves[i].z;
    if (age >= 3.2) continue;
    vec2 radial = plane - waves[i].xy;
    float r = length(radial);
    float power = waves[i].w;
    float energy = clamp((power - 1.0) / 2.2, 0.0, 1.0);
    float speed = 6.6 + span * 2.8 * energy;
    float front = (r - age * speed) / (0.18 + 0.68 * energy + age * 0.12);
    float pulse = power * exp(-front * front) * (1.0 - smoothstep(0.2, 2.2, age));
    float echo = (1.0 - smoothstep(0.0, 2.15, age)) * step(0.001, energy);
    vec2 start = orbit(radial, energy, releaseSpin[i], grain.z);
    vec2 eject = normalize(start + vec2(0.0001)) * span * energy * (0.72 + grain.w);
    float lift = (1.0 - exp(-age * 9.0)) * echo;
    push = mix(push, vec2(0.0), echo * energy);
    push += (start - radial) * echo + eject * lift;
    push += flow.xy * lift * energy * (0.4 + grain.z);
    push += radial / max(r, 0.001) * pulse * (0.48 + 0.55 * energy);
    flash += pulse + lift * energy;
  }
  if (charge > 0.0) {
    vec2 radial = plane - well;
    push = push * (1.0 - charge) + orbit(radial, charge, spin, grain.z) - radial;
    flash += charge * (0.55 + 0.60 * grain.w);
  }
  p.xy = (plane + push) * ((cameraDistance - p.z) / cameraDistance);

  vec4 eye = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * eye;
  float star = smoothstep(0.955, 1.0, grain.x);
  float focus = clamp(cameraDistance / -eye.z, 0.55, 1.55);
  float size = (2.9 + grain.z * 2.6 + star * 6.7) * focus;
  float elongation = 1.0 + weights[1] * (0.72 + abs(scrollSpeed) * 3.6) + trail * 0.55;
  vec2 direction = normalize(vec2(1.0, weights[1] * (0.26 * cos(filaments.x * 0.68 + phase))));
  streak = vec3(direction, elongation);
  gl_PointSize = clamp(size * pixelRatio * elongation * clamp(viewHeight / 850.0, 0.76, 1.25), 1.0, 56.0);
  float illuminated = 0.91 + 0.09 * sin(clockTime * 0.82 + phase);
  float stratum = fract(0.32 * length(position.xy - vec2(1.7, 0.0)) + 0.07 * position.z);
  float tint = mix(grain.y, fract(stratum + grain.y * 0.39), weights[0] * 0.85);
  dust = vec4(tint, (0.41 + 0.50 * grain.w + star * 0.22 + flash * 0.50) * focus * illuminated,
    clamp(flash + near * 0.25 + trail * 0.20, 0.0, 1.0), star);
}
`

export const fragmentShader = /* glsl */ `
uniform vec3 alabaster, vermilion, gold;
varying vec4 dust;
varying vec3 streak;
void main() {
  vec2 uv = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
  vec2 q = vec2(dot(uv, streak.xy), dot(uv, vec2(-streak.y, streak.x)) * streak.z);
  float r2 = dot(q, q);
  if (r2 >= 1.0) discard;
  float halo = exp(-3.1 * r2);
  float core = exp(-8.8 * r2);
  float alpha = (core * 0.72 + halo * (0.28 + 0.24 * dust.w)) * (1.0 - r2);
  vec3 pigment = dust.x < 0.43 ? vermilion : (dust.x < 0.72 ? gold : alabaster);
  pigment = mix(pigment, mix(vermilion, gold, core), dust.z);
  gl_FragColor = vec4(pigment, min(1.0, alpha * (dust.y + dust.z * 0.65)));
  #include <colorspace_fragment>
}
`

export const ringVertex = /* glsl */ `
uniform vec4 waves[3];
uniform float cameraDistance, aspectScale;
varying float band;
varying float gain;
void main() {
  vec4 wave = waves[gl_InstanceID];
  float energy = clamp((wave.w - 1.0) / 2.2, 0.0, 1.0);
  float span = cameraDistance * 0.364 * length(vec2(1.6 * aspectScale, 1.0));
  float radius = wave.z * (6.6 + span * 2.8 * energy);
  band = (length(position.xy) - 0.95) * 20.0;
  float spread = 0.045 + energy * 0.17 + wave.z * 0.045;
  vec2 xy = wave.xy + normalize(position.xy) * max(0.0, radius + band * spread);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, 0.0, 1.0);
  gain = smoothstep(0.0, 0.04, wave.z) * (1.0 - smoothstep(0.12, 1.6, wave.z)) * wave.w;
}
`

export const ringFragment = /* glsl */ `
uniform vec3 vermilion, gold;
varying float band;
varying float gain;
void main() {
  float core = exp(-18.0 * band * band);
  float alpha = (0.14 * (1.0 - abs(band)) + 0.34 * core) * gain;
  gl_FragColor = vec4(mix(vermilion, gold, core), min(alpha, 0.88));
  #include <colorspace_fragment>
}
`
