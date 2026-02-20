precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uBeatEnvelope;   // 0-1: sharp on beat, decays between beats
uniform float uZoom;           // BPM-driven zoom scale
uniform float uSteer;          // -1 to 1: left/right steer

// ─── Constants ───────────────────────────────────────────────
const int MAX_STEPS = 80;
const float MAX_DIST = 20.0;
const float SURF_DIST = 0.001;
const int FRACTAL_ITERS = 14;
const float FRACTAL_SCALE = 2.0;

// ─── Rotation matrix ─────────────────────────────────────────
mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// ─── Sierpinski tetrahedron distance estimator (IFS folds) ───
//  Vertices of the regular tetrahedron at (±1,±1,±1)
//  Three fold planes bisect opposite edges.
float sierpinskiDE(vec3 z) {
  for (int i = 0; i < FRACTAL_ITERS; i++) {
    if (z.x + z.y < 0.0) z.xy = -z.yx;
    if (z.x + z.z < 0.0) z.xz = -z.zx;
    if (z.y + z.z < 0.0) z.yz = -z.zy;
    z = z * FRACTAL_SCALE - (FRACTAL_SCALE - 1.0);
  }
  return length(z) * pow(FRACTAL_SCALE, -float(FRACTAL_ITERS));
}

// ─── Scene distance function (with zoom applied) ────────────
float map(vec3 p) {
  vec3 pz = p * uZoom;
  return sierpinskiDE(pz) / uZoom;
}

// ─── Normal via central differences ─────────────────────────
vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)
  ));
}

// ─── HSV → RGB ──────────────────────────────────────────────
vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

// ─── Main ───────────────────────────────────────────────────
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;

  // ── Camera ──
  // Slow auto-rotation + steer offset (immersive first-person)
  float autoAngle = uTime * 0.12;
  float steerAngle = uSteer * 0.6;

  // Camera origin at center of tetrahedron (inside the fractal)
  vec3 ro = vec3(0.0, 0.0, 0.0);
  // Small orbit to avoid exact symmetry center (gives more visual depth)
  ro.x = sin(uTime * 0.07) * 0.15;
  ro.y = cos(uTime * 0.09) * 0.1;

  // Ray direction: wide FOV for immersion
  vec3 rd = normalize(vec3(uv, 0.7));

  // Apply rotations to ray direction
  rd.xz = rot2(autoAngle + steerAngle) * rd.xz;
  rd.xy = rot2(sin(uTime * 0.05) * 0.15) * rd.xy;

  // ── Raymarching ──
  float t = 0.0;
  float minDist = 1e10;
  int hitSteps = 0;
  bool hit = false;

  for (int i = 0; i < MAX_STEPS; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);

    minDist = min(minDist, d);
    hitSteps = i;

    if (d < SURF_DIST) {
      hit = true;
      break;
    }
    if (t > MAX_DIST) break;

    t += d;
  }

  // ── Coloring ──
  vec3 col = vec3(0.0);

  // Slow hue rotation (PRD A-4: 色相はゆっくりシフトするグラデーション)
  float hueBase = uTime * 0.03;

  if (hit) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);

    // Directional light
    vec3 lightDir = normalize(vec3(0.5, 1.0, -0.7));
    float diff = max(dot(n, lightDir), 0.0);
    float spec = pow(max(dot(reflect(-lightDir, n), -rd), 0.0), 16.0);

    // Distance-based hue variation
    float hue = hueBase + t * 0.05;
    vec3 baseCol = hsv2rgb(vec3(fract(hue), 0.7, 1.0));

    col = baseCol * (0.1 + 0.7 * diff + 0.3 * spec);

    // Fog
    float fog = exp(-t * 0.2);
    col *= fog;
  }

  // Glow: near-miss rays produce edge glow
  float glow = exp(-minDist * 40.0);
  vec3 glowCol = hsv2rgb(vec3(fract(hueBase + 0.1), 0.6, 1.0));
  col += glowCol * glow * 0.6;

  // Step-based ambient (more steps = deeper in crevice = darker)
  float ao = 1.0 - float(hitSteps) / float(MAX_STEPS) * 0.6;
  col *= ao;

  // ── Beat pulse (brightness + slight zoom bloom) ──
  col *= 1.0 + uBeatEnvelope * 0.7;

  // Vignette
  vec2 vig = uv * 1.2;
  col *= 1.0 - dot(vig, vig) * 0.3;

  // Tone mapping (Reinhard)
  col = col / (1.0 + col);

  // Gamma
  col = pow(col, vec3(1.0 / 2.2));

  gl_FragColor = vec4(col, 1.0);
}
