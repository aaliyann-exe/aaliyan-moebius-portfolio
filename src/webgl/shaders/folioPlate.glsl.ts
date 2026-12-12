export const folioPlateVertex = /* glsl */ `
  uniform float uTime;
  uniform float uScrollVelocity;
  uniform vec2 uPointer;
  uniform float uFocus;
  uniform float uIndex;
  varying vec2 vUv;
  varying vec3 vViewPosition;

  void main() {
    vUv = uv;
    vec3 sheet = position;
    vec2 p = uv * 2.0 - 1.0;
    float freeEdge = smoothstep(-1.0, 1.0, p.y);
    float wave = sin(3.4 * p.y - 1.6 * p.x + uTime * 0.55 + uIndex);
    sheet.z += freeEdge * (0.012 + 0.055 * uScrollVelocity) * wave;
    sheet.z += 0.018 * dot(p, uPointer) * freeEdge;
    // Flex the stock toward the lens around its centre, then lift the free corner.
    vec3 toEye = normalize(cameraPosition - modelMatrix[3].xyz);
    vec2 tilt = vec2(dot(toEye, modelMatrix[0].xyz), dot(toEye, modelMatrix[1].xyz));
    sheet.z -= uFocus * 0.04 * dot(position.xy, tilt);
    sheet.z += uFocus * 0.055 * freeEdge * uv.x;
    vec4 view = modelViewMatrix * vec4(sheet, 1.0);
    vViewPosition = view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

export const folioPlateFragment = /* glsl */ `
  uniform float uThemeMix;
  uniform bool uProof;
  uniform float uIndex;
  uniform vec3 uPaper, uRaised, uInkRoom, uInkRaised, uStamp, uEmber;
  varying vec2 vUv;
  varying vec3 vViewPosition;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float fibre(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = smoothstep(vec2(0.0), vec2(1.0), fract(p));
    return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
               mix(hash(cell + vec2(0, 1)), hash(cell + 1.0), f.x), f.y);
  }

  void main() {
    vec2 grainUV = vUv + uIndex * 0.37;
    vec2 warp = vec2(grainUV.x + grainUV.y * 0.19, grainUV.y);
    float thread = fibre(warp * vec2(90, 520)) - 0.5;
    float tooth = fibre(grainUV * vec2(360, 140)) - 0.5;
    float detail = 1.0 - smoothstep(0.001, 0.006, length(fwidth(vUv)));
    vec3 n = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    float key = max(dot(n, normalize(vec3(-0.45, 0.72, 0.65))), 0.0);
    float rim = pow(1.0 - abs(dot(n, normalize(-vViewPosition))), 2.0);
    vec3 stock = mix(uPaper, uInkRoom, uThemeMix);
    vec3 raised = mix(uRaised, uInkRaised, uThemeMix);
    vec3 paper = mix(stock, raised, 0.30 + 0.62 * key);
    paper *= 1.0 + (thread * 0.049 + tooth * 0.035) * detail;
    vec3 brass = mix(vec3(0.45, 0.32, 0.17), vec3(0.23, 0.15, 0.08), uThemeMix);
    paper = mix(paper, brass, rim * 0.12);

    // Inset registration rule with a short ink strike on the lower edge.
    vec2 inset = (min(vUv, 1.0 - vUv) - vec2(0.030, 0.023)) * vec2(0.78, 1.0);
    float rule = min(inset.x, inset.y);
    float aa = max(fwidth(rule), 0.0003);
    float line = 1.0 - smoothstep(0.0, aa + 0.0004, abs(rule));
    float strike = step(vUv.y, 0.1) * step(0.065, vUv.x) * step(vUv.x, 0.14);
    vec3 ink = mix(brass, mix(uStamp, uEmber, uThemeMix), strike);
    vec3 face = mix(paper, ink, line * (0.48 + 0.46 * strike));
    gl_FragColor = vec4(uProof ? mix(stock, brass, 0.65) : face, 1.0);
    #include <colorspace_fragment>
  }
`;
