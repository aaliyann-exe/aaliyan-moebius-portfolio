export const paperReliefVertex = /* glsl */ `
  uniform sampler2D uDepth;
  uniform float uHasDepth, uTime;
  uniform vec2 uPointer;
  varying vec2 vUv;
  varying float vHeight;

  void main() {
    vUv = uv;
    float depth = texture2D(uDepth, uv).r * uHasDepth;
    float swell = sin(uv.x * 4.0 + uv.y * 2.0 + uTime * 0.28);
    vHeight = depth;
    vec3 paper = position;
    paper.z += depth * 0.16 + swell * 0.014;
    paper.xy += uPointer * depth * 0.022;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(paper, 1.0);
  }
`;

export const paperReliefFragment = /* glsl */ `
  uniform float uThemeMix;
  uniform bool uProof;
  uniform vec3 uPaper, uRaised, uInkRoom, uInkRaised;
  varying vec2 vUv;
  varying float vHeight;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float feather = 1.0 - smoothstep(0.55, 1.0, max(abs(p.x), abs(p.y)));
    float rake = clamp((dFdx(vHeight) - dFdy(vHeight)) * 34.0, -1.0, 1.0);
    float tone = clamp(0.36 + 0.48 * vHeight + 0.30 * rake, 0.0, 1.0);
    vec3 stock = mix(uPaper, uInkRoom, uThemeMix);
    vec3 raised = mix(uRaised, uInkRaised, uThemeMix);
    vec3 face = uProof ? mix(stock, vec3(0.38, 0.25, 0.14), 0.7) : mix(stock, raised, tone);
    gl_FragColor = vec4(face, feather * (0.15 + 0.44 * vHeight));
    #include <colorspace_fragment>
  }
`;
