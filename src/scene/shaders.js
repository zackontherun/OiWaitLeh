// Every surface of the set is a path traced picture taken from the game camera and projected back on to light geometry.
// One picture per light, so tubes can sag, hum or die without new art. Everything here works in linear light.
export const VERT = /* glsl */`
uniform vec3 uSlide; varying vec3 vP; varying vec4 vC;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); w.xyz += uSlide; vP = w.xyz; vC = projectionMatrix * viewMatrix * w; gl_Position = vC; }`;
const COMMON = /* glsl */`
precision highp float;
varying vec3 vP; varying vec4 vC;
uniform vec3 uFr; uniform float uTime, uOpen, uReduced;
uniform vec4 uPeople[10]; uniform vec4 uBody[10]; uniform int uCount;      // xyz foot, w height; radius, shadow weight, side (-1 landing, 1 cabin), -
vec2 proj(vec3 p, vec3 fr){ vec2 t = vec2(p.x, p.y - 1.42) / (6.0 - p.z); return vec2(t.x / (2.0 * fr.x) + .5, (t.y - fr.y) / (fr.z - fr.y)); }
float cap(vec3 ro, vec3 rd, vec3 a, vec3 b, float r, float k){
  vec3 ba = b - a, oa = ro - a; float oad = dot(oa, rd), dba = dot(rd, ba), baba = dot(ba, ba), oaba = dot(oa, ba);
  vec2 th = vec2(-oad * baba + dba * oaba, oaba - oad * dba) / max(baba - dba * dba, 1e-4); th.x = max(th.x, 1e-3); th.y = clamp(th.y, 0.0, 1.0);
  float d = length(a + ba * th.y - ro - rd * th.x) - r, s = clamp(k * d / th.x + .5, 0.0, 1.0); return s * s * (3.0 - 2.0 * s); }
float shade(vec3 p, vec3 L, float k, float side){                          // soft shadows of people, worked out, not sampled
  float s = 1.0; vec3 d = normalize(L - p);
  for (int i = 0; i < 10; i++) { if (i >= uCount) break; if (uBody[i].z != side) continue; vec3 f = uPeople[i].xyz; float r = uBody[i].x; s *= mix(1.0, .36 + .64 * cap(p, d, f + vec3(0., r + .10, 0.), f + vec3(0., uPeople[i].w - r, 0.), r * .82, k), uBody[i].y); }
  return s; }
float contact(vec3 p){ float s = 1.0; for (int i = 0; i < 10; i++) { if (i >= uCount) break; vec3 q = p - uPeople[i].xyz; float h = max(q.y, 0.0); s *= 1.0 - .34 * uBody[i].y * exp(-dot(q.xz, q.xz) / (uBody[i].x * uBody[i].x * 1.5)) * exp(-h * 9.0); } return s; }
float aperture(vec3 p, vec3 L, float half_, float open){ float x = p.x + (L.x - p.x) * ((0.0 - p.z) / (L.z - p.z)), s = .03 + .10 * clamp(abs(p.z) / 3.0, 0., 1.); float m = smoothstep(half_ * open + s, half_ * open - s, abs(x)); return mix(m * smoothstep(0., .06, open), 1.0, smoothstep(.93, 1.0, open)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;
export const LANDING = COMMON + /* glsl */`
uniform sampler2D tT, tR, tW, tN, tS, tC, tWet, tRefl; uniform vec3 kT, kR, kW, kN, kS, kC; uniform vec4 uScale; uniform float uRefl; uniform vec4 uDrip; uniform vec4 uSwayA, uSwayB; uniform vec2 uRes; uniform vec3 LT, LR; uniform float uStair;
float box(vec2 q, vec4 b){ vec2 s = smoothstep(b.xy, b.xy + .006, q) * smoothstep(b.zw, b.zw - .006, q); return s.x * s.y; }
void main(){
  vec2 uv = proj(vP, uFr), t = vec2(vP.x, vP.y - 1.42) / (6.0 - vP.z); bool floor_ = vP.y < .006 && vP.z < -.08;
  if (uReduced < .5) {                                                    // washing on the pole, leaves on the ledge
    float m = box(t, uSwayA) * smoothstep(uSwayA.w, uSwayA.y, t.y) + box(t, uSwayB) * smoothstep(uSwayB.y, uSwayB.w, t.y); uv.x += m * (.0075 * sin(uTime * 1.25 + t.y * 70.) + .0045 * sin(uTime * 2.3 + t.x * 60.)); }
  float wet = 0.0; vec2 rip = vec2(0.);
  if (floor_) { wet = texture2D(tWet, uv).r; vec2 q = vP.xz - uDrip.xy; float d = length(q), a = uDrip.z; float ring = exp(-pow((d - a * .30) * 24.0, 2.0)) * exp(-a * 2.6) * step(0., a); rip = (d > .001 ? q / d : vec2(0.)) * ring; uv += vec2(rip.x, rip.y * .35) * .018; }
  vec3 T = texture2D(tT, uv).rgb * uScale.x, R = texture2D(tR, uv).rgb * uScale.y, W = texture2D(tW, uv).rgb * uScale.z, N = texture2D(tN, uv).rgb * uScale.w, S = texture2D(tS, uv).rgb * uScale.y, C = texture2D(tC, uv).rgb * .5;
  float sT = shade(vP, LT, 3.2, -1.), sR = shade(vP, LR, 5., -1.), sW = floor_ ? shade(vP, vec3(.62, 1.35, -9.6), 7., -1.) : 1., sC = shade(vP, vec3(0., 2.4, 1.2), 4., 1.) * shade(vP, vec3(0., 2.4, 1.2), 4., -1.);
  vec3 c = T * kT * sT + R * kR * sR + W * kW * mix(1., sW, .85) + N * kN + S * kS * mix(1., sT, .4) * uStair + C * kC * aperture(vP, vec3(0., 2.42, 1.35), .56, uOpen) * sC;
  c *= mix(1., contact(vP), .9);
  if (floor_ && uRefl > 0.) {                                             // the people, upside down in the rain water
    vec2 sc = vC.xy / vC.w * .5 + .5; vec4 acc = vec4(0.); float j = hash(gl_FragCoord.xy), w = 0.; sc += rip * .03 + (vec2(hash(vP.xz * 9.), hash(vP.zx * 7.)) - .5) * .0015;
    for (int i = 0; i < 7; i++) { float o = (float(i) + j) / 7. - .5; vec4 s = texture2D(tRefl, sc + vec2(o * .010, o * mix(.05, .016, wet))); acc += s; w += 1.; } acc /= w;
    float f = mix(.02, .95, smoothstep(.25, .8, wet)) * uRefl; c = mix(c, c * .30 + acc.rgb * .62 / max(acc.a, .05), clamp(acc.a, 0., 1.) * f); }
  c += rip.x * rip.x * vec3(.9, 1., .95) * .10 + abs(rip.y) * .05;
  gl_FragColor = vec4(c, 0.); }`;
export const CABIN = COMMON + /* glsl */`
uniform sampler2D tK, tS, tTitle, tRefl; uniform vec3 kK, kS, uTitleFr; uniform float uTitle, uRed, uDoor, uDoorRefl, uStrip, uStripY, uEdge; uniform vec3 uSlide; uniform vec3 uRing, uRedWide; uniform float uGlass;
void main(){
  vec3 rest = vP - uSlide; vec2 uv = proj(rest, uFr); vec2 t = vec2(vP.x, vP.y - 1.42) / (6.0 - vP.z);
  float in_ = smoothstep(-.16, .02, uv.y) * step(uv.y, 1.); uv.y = abs(uv.y);                                                                  // the painted floor ends under our feet: fold it over and let it go dark
  vec3 c = vec3(0.), k = texture2D(tK, uv).rgb * 1.2;
  float fl = step(vP.y, .02); float sh = shade(vP, vec3(0., 2.4, 1.15), 3.4, 1.); sh = mix(mix(1., sh, .55), sh, fl);
  c += k * kK * sh * mix(1., contact(vP), .95);
  if (uDoor < .5) c += texture2D(tS, uv).rgb * .15 * kS * aperture(vP, vec3(0., 2.5, -1.35), .56, uOpen) * mix(1., shade(vP, vec3(0., 2.5, -1.35), 4., -1.), fl) * mix(1., shade(vP, vec3(0., 2.5, -1.35), 4., 1.), fl);
  // passing storeys: a bar of landing light crawls over whatever faces the glass strips
  c += uStrip * vec3(.75, 1., .84) * k * .55 * exp(-pow((vP.y - uStripY) * 1.6, 2.)) * (uDoor > .5 ? .12 : fl * exp(-vP.z * 1.1) + .25);
  float d = length((vP - vec3(0., 2.30, .13)) * vec3(1., 1.25, 1.)); c += vec3(1., .055, .03) * uRed * exp(-d * d * 14.) * (k * .9 + .004);
  vec3 rq = vP - vec3(0., .80, 2.75); c += uRing * (k * .85 + .010) / (.45 + dot(rq, rq)); vec3 lq = vP - vec3(0., 2.28, .30); c += uRedWide * (k * .85 + .006) / (.30 + dot(lq, lq));
  if (uDoorRefl > 0. && uDoor > .5) { vec2 sc = vC.xy / vC.w * .5 + .5; vec4 a = vec4(0.); float j = hash(gl_FragCoord.xy); for (int i = 0; i < 9; i++) { float o = (float(i) + j) / 9. - .5; a += texture2D(tRefl, sc + vec2(o * .05, sin(float(i) * 2.4) * .012)); } a /= 9.; c = mix(c, c * .45 + a.rgb * .9 / max(a.a, .1), clamp(a.a, 0., 1.) * uDoorRefl); }
  c *= in_;
  if (uTitle > 0.) c = mix(c, texture2D(tTitle, proj(vP, uTitleFr)).rgb * 1.2, uTitle);
  c *= mix(1., smoothstep(.335, .16, abs(t.x)) * smoothstep(-.43, -.28 - .10 * uTitle, t.y), uEdge);
  gl_FragColor = vec4(c, uDoor > 1.5 ? mix(uGlass, 1., uTitle) : 0.); }`;
export const SHAFT = COMMON + /* glsl */`
uniform float uY, uLightK; uniform vec3 uTint;
void main(){
  float y = vP.y + uY, f = mod(y, 3.0); float n = hash(floor(vec2(vP.x * 60., y * 14.))) * .4 + hash(floor(vec2(vP.x * 9., y * 3.))) * .6;
  vec3 c = vec3(.020, .021, .019) * (.6 + .8 * n); float slab = smoothstep(2.62, 2.64, f) * smoothstep(2.99, 2.97, f); c = mix(c, vec3(.05, .049, .043) * (.7 + .5 * n), slab);
  float door = step(f, 2.12); float sx = smoothstep(.166, .176, abs(vP.x)) * smoothstep(.366, .356, abs(vP.x)), strip = sx * smoothstep(.84, .88, f) * smoothstep(1.82, 1.78, f);
  c = mix(c, vec3(.012, .013, .012), door); c += door * strip * uTint * .30 * (.55 + .45 * smoothstep(.84, 1.80, f)) * (.8 + .2 * n) * uLightK; c += uTint * uLightK * (.30 * exp(-abs(f - .005) * 90.) + .10 * exp(-abs(f - 2.12) * 70.)) ;
  c *= clamp(uLightK * 2.4, 0., 1.); gl_FragColor = vec4(c, 0.); }`;
export const FRONT = COMMON + /* glsl */`
uniform sampler2D tA, tB; uniform vec3 uK; uniform float uGo;
void main(){
  const float XA = -.70, HW = .50; vec2 uv = proj(vP, uFr); vec3 a = texture2D(tA, uv).rgb * 1.2, b = texture2D(tB, uv).rgb * 1.2;
  float o = uOpen * HW; vec3 L = vec3(XA, 2.45, -1.5); float x = vP.x + (L.x - vP.x) * ((0. - vP.z) / (L.z - vP.z)) - XA, s = .02 + .05 * vP.z; float m = vP.z > .05 ? mix(smoothstep(o + s, o - s, abs(x)) * smoothstep(0., .08, uOpen), 1., smoothstep(.95, 1., uOpen)) : 0.;
  vec3 c = mix(a, b, m); vec3 ray = normalize(vP - cameraPosition); vec3 q = cameraPosition + ray * ((-.04 - cameraPosition.z) / ray.z); float lx = q.x - XA;
  if (vP.z < .05 && abs(lx) < HW && q.y < 2.10 && q.y > .004) { if (abs(lx) > o) { vec3 r = q; r.x -= sign(lx) * o; c = texture2D(tA, proj(r, uFr)).rgb * 1.2 * (1. - .5 * exp(-(abs(lx) - o) * 60.)); } else c = b; }
  c *= smoothstep(.395, .27, abs(vP.x / (6. - vP.z))); gl_FragColor = vec4(c * uK * uGo, 0.); }`;
export const LED = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tBits; uniform float uOn;
void main(){ vec2 g = vUv * vec2(20., 9.); vec2 c = floor(g), f = fract(g) - .5; float b = texture2D(tBits, (c + .5) / vec2(20., 9.)).r; float w = max(fwidth(g.x), .02), d = length(f), dot_ = smoothstep(.40 + w * .5, .40 - w * .5, d);
  float soft = mix(dot_, .52, smoothstep(.35, .8, w)); vec3 col = vec3(1.0, .045, .02) * b * uOn * (soft * 3.4 + .16) + vec3(.05, .004, .003) * dot_ * (1. - b) * .55; gl_FragColor = vec4(col + vec3(.0016), 0.); }`;
export const PANEL = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tK, tL; uniform float uLit, uDown, uFade, uRed; uniform vec3 kK;
void main(){
  vec2 p = (vUv - .5) * vec2(1.04, .56) + vec2(0., -.08); float d = length(p); vec2 q = p; float in_ = smoothstep(.1045, .1030, d);
  q = mix(p, p * (1. + .045 * uDown) + vec2(0., .0022) * uDown, in_); vec2 uv = (q - vec2(0., -.08)) / vec2(1.04, .56) + .5;
  vec3 k = texture2D(tK, uv).rgb * 1.0, l = texture2D(tL, uv).rgb * 1.6; float sh = 1. - in_ * uDown * (.18 + .55 * smoothstep(.080, .104, d) * smoothstep(-.05, .1, p.y));
  float a = smoothstep(-.002, .001, .1715 - p.y); vec3 c = k * kK * sh + l * mix(vec3(1., .80, .58), vec3(1.5, .05, .03), uRed) * max(uLit, .55 * uRed) * mix(1., 1.25, uDown); gl_FragColor = vec4(c, a); }`;
export const SHADE = /* glsl */`precision highp float; varying vec2 vUv; uniform float uA; void main(){ float a = 1. - vUv.y; gl_FragColor = vec4(0., 0., 0., uA * a * a * a); }`;
export const FLAT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const FULL = /* glsl */`varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
export const BRIGHT = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 ok(vec3 c){ return (c.r + c.g + c.b < 1e4) ? clamp(c, 0., 6.) : vec3(0.); } void main(){ vec3 c = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) c += ok(texture2D(t, vUv + (vec2(float(x), float(y)) - .5) * px * 2.).rgb); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.42, 1.5, l), 1.); }`;
export const BLUR = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .1964; c += (texture2D(t, vUv + d * 1.41).rgb + texture2D(t, vUv - d * 1.41).rgb) * .2969; c += (texture2D(t, vUv + d * 3.29).rgb + texture2D(t, vUv - d * 3.29).rgb) * .0945; c += (texture2D(t, vUv + d * 5.6).rgb + texture2D(t, vUv - d * 5.6).rgb) * .0104; gl_FragColor = vec4(c, 1.); }`;
export const GRADE = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D t, tG, tG2, tBrush; uniform vec2 px, uRes, uBrush; uniform float uTime, uExp, uVig, uFade, uGrain, uPaint, uCold, uSick;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec4 ok(vec4 c){ return (c.r + c.g + c.b < 1e4) ? vec4(clamp(c.rgb, 0., 60.), clamp(c.a, 0., 1.)) : vec4(-1.); }
vec3 tone(vec3 x){ x *= uExp; return clamp((x * (2.38 * x + .035)) / (x * (2.32 * x + .60) + .125), 0., 1.); }
void main(){
  vec4 c4 = ok(texture2D(t, vUv)); if (c4.r < 0.) c4 = max(ok(texture2D(t, vUv + px * vec2(2., 0.))), max(ok(texture2D(t, vUv - px * vec2(2., 0.))), ok(texture2D(t, vUv + px * vec2(0., 2.))))); c4 = max(c4, 0.); vec3 c = c4.rgb; float who = c4.a;
  if (uPaint > .5) {                                                      // a small brush: calm neighbourhoods win, softly, so edges stay smooth. A little wider over people, who come out of the machine sharper than the set
    float wide = mix(1.15, 1.45, who), W = 0.; vec3 sum = vec3(0.); for (int k = 0; k < 4; k++) { vec2 s = vec2(k == 0 || k == 2 ? 1. : -1., k < 2 ? 1. : -1.) * px * wide; vec3 a = c, b = c * c; for (int i = 1; i < 4; i++) { vec4 q = ok(texture2D(t, vUv + s * vec2(i == 2 ? 0. : 1., i == 1 ? 0. : 1.))); if (q.r < 0.) q = c4; a += q.rgb; b += q.rgb * q.rgb; } a *= .25; b = b * .25 - a * a; float v = dot(b, vec3(1.)) / (dot(a, a) + 2e-4), w = 1. / (.004 + v); w *= w; W += w; sum += a * w; }
    c = mix(c, sum / W, .70); }
  float br = texture2D(tBrush, gl_FragCoord.xy * uBrush).r - .5, lum0 = dot(c, vec3(.33)); c *= 1. + br * mix(.07, .24, who) * smoothstep(.0, .05, lum0);      // the same bristles over figures and walls
  c += texture2D(tG, vUv).rgb * vec3(.30, .26, .20) + texture2D(tG2, vUv).rgb * vec3(.20, .13, .08);
  vec2 q = (vUv - .5) * vec2(min(1., uRes.x / uRes.y * 1.35), 1.); c *= 1. - min(.94, uVig + .10 * uSick) * smoothstep(.22, .78, length(q));
  c = tone(c); float l = dot(c, vec3(.25, .65, .10));
  c = mix(c, c * mix(vec3(.90, 1.0, 1.02), vec3(1.03, 1.0, .95), smoothstep(.05, .6, l)), .8); c = mix(vec3(l), c, mix(.92, .62, uCold) - .20 * uSick); c = mix(c, c * vec3(.86, 1.0, 1.08), uCold);
  c *= mix(vec3(1.), mix(vec3(.80, 1.0, .97), vec3(.95, 1.0, .86), smoothstep(.04, .5, l)), uSick);                                                       // lower and later: green in the shadows, sour in the light
  c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .30); float g = hash(gl_FragCoord.xy + fract(uTime * 7.13) * 91.) + hash(gl_FragCoord.yx * 1.7 + fract(uTime * 3.7) * 57.) - 1.; c += g * uGrain * (1. - .5 * l) * (1. + .5 * uSick);
  gl_FragColor = vec4(c * uFade, 1.); }`;
// something at the glass strips of the closed doors: a picture card seen only through the slots; for 'follow' also only through the slot of the landing door going by
export const PRESSED = /* glsl */`
precision highp float; varying vec3 vP; uniform sampler2D tG; uniform vec4 uGuv, uGpos; uniform float uGdark, uGoff, uGwin; uniform vec3 uGlow;
void main(){
  vec2 q = (vP.xy - vec2(uGpos.x, uGpos.y + uGoff)) / vec2(uGpos.w, uGpos.z) + .5; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) discard;
  vec4 c = texture2D(tG, mix(uGuv.xy, uGuv.zw, q)); float y = vP.y - uGoff, w = mix(1., smoothstep(.84, .88, y) * smoothstep(1.82, 1.78, y), uGwin);
  gl_FragColor = vec4(c.rgb * uGlow * (1. - uGdark), c.a * w); }`;
