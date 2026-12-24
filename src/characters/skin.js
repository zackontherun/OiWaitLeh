// How the neighbours take the light. Skin with a soft red terminator, one steady range for every face so nobody bleaches or vanishes,
// wet eyes drawn in the shader (so an iris can swell), hair cards, and cloth that does not speckle in its own shadow.
export const uniformsFor = () => ({ uWrong: { value: 0 }, uFill: { value: 1 }, uAim: { value: null }, uWet: { value: 1 }, uIris: { value: null }, uFace: { value: 1 }, uWear: { value: 1 }, uHalo: { value: null }, uPane: { value: 0 } });
const RANGE = /* glsl */`
uniform float uWrong, uFill, uWet, uFace, uWear; uniform vec2 uAim; uniform vec3 uIris; uniform vec4 uHalo; uniform float uPane;
vec3 htlRange(vec3 diffuseLit, vec3 albedo, float floorAt, float top, float ao, float facing) {
  vec3 E = diffuseLit / max(albedo, vec3(.012)); float e = dot(E, vec3(.30, .55, .15)); vec3 tint = mix(vec3(1.), E / max(e, 1e-4), .62 * smoothstep(0., .06, e));
  float lit = top * (1. - exp(-e / top)); float fill = floorAt * uFill * (.55 + .45 * ao) * (.62 + .38 * facing); return albedo * (tint * lit + vec3(.92, 1., .97) * fill * exp(-lit / max(floorAt * 2.2, 1e-3)));
}`;
const EYE = /* glsl */`
varying vec4 vEye;
float htlN(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
float htlNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(htlN(i), htlN(i + vec2(1., 0.)), f.x), mix(htlN(i + vec2(0., 1.)), htlN(i + 1.), f.x), f.y); }
// p: angle from the axis of the eye. The ball turns, the lids and the light do not.
vec3 htlEye(vec2 p, out float gloss, out float spark) {
  float r = length(p), a = atan(p.y, p.x), w = uWrong, px = max(fwidth(r), .004), R = mix(.53, 1.28, w * w * (1.6 - .6 * w)), P = mix(.25, 1.1, smoothstep(.05, .75, w)); vec2 q = p + uAim;
  float veins = smoothstep(.52, .78, htlNoise(vec2(a * 5.5, r * 5.)) * .6 + htlNoise(vec2(a * 17. + 3.2 * r, r * 11.)) * .5) * smoothstep(.40, .95, r);
  vec3 white = mix(vec3(.47, .43, .38), vec3(.42, .20, .16), clamp(veins * .55 + .30 * smoothstep(.62, 1.05, abs(q.x)), 0., 1.)); white = mix(white, white * vec3(.62, .60, .58), w);
  float fib = htlNoise(vec2(a * 14., r * 6.)) * .6 + htlNoise(vec2(a * 37., r * 9.)) * .4; vec3 iris = uIris * .55 * (.42 + 1.05 * fib) * mix(1.25, .45, smoothstep(R * .55, R, r)); iris *= 1. + .9 * smoothstep(.15, -.35, p.y) * smoothstep(P, P + .1, r) * (1. - w);
  iris = mix(iris, vec3(.004, .003, .003), 1. - smoothstep(P - px, P + px + .015, r)); iris = mix(iris, vec3(.004, .0035, .004), smoothstep(.15, .7, w)); vec3 c = mix(iris, white, smoothstep(R - .028 - px, R + .022 + px, r));
  float lid = 1. - .74 * smoothstep(-.02, .40, q.y) - .42 * smoothstep(.10, .42, -q.y) * .8 - .35 * smoothstep(.45, .95, abs(q.x)); c *= clamp(lid, .16, 1.);
  float px2 = max(fwidth(q.x), .004); spark = (1. - smoothstep(.052, .070 + px2, length((q - vec2(-.135, .165)) * vec2(1., 1.25)))) + .30 * (1. - smoothstep(.02, .04 + px2, length(q - vec2(.16, -.17)))) + .10 * smoothstep(.055, .0, abs(q.y + .255 - .28 * q.x * q.x)) * smoothstep(.75, .3, abs(q.x));
  gloss = .09; return c;
}`;
const WRAP = 'reflectedLight.directDiffuse += ';
function patch(m, THREE, u, kind) {
  m.defines = { ...(m.defines || {}), ['HTL_' + kind.toUpperCase()]: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    if (kind === 'face') { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 eye; varying vec4 vEye;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvEye = eye / 127.;'); }
    s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('spotLightShadows[ i ].shadowNormalBias', '( spotLightShadows[ i ].shadowNormalBias + 0.018 )'));
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + RANGE + (kind === 'face' ? EYE : ''));
    // light bleeds a little way round the edge of a face, red first
    const phys = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
      #if defined( HTL_FACE ) || defined( HTL_HAIR )
        vec3 htlW = ${kind === 'hair' ? 'vec3(.45)' : 'vec3(.21, .13, .11)'}; vec3 htlD = clamp((vec3(dot(geometryNormal, directLight.direction)) + htlW) / (1. + htlW), 0., 1.); htlSoft += (htlD * htlD * .35 + htlD * .65) * directLight.color - irradiance;
      #endif`);
    f = f.replace('#include <lights_physical_pars_fragment>', 'vec3 htlSoft = vec3(0.);\n' + phys);
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('spotLightShadow.shadowBias', '( spotLightShadow.shadowBias - 0.0022 )'));
    if (kind === 'face') {
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        float htlGloss = 1., htlSpark = 0., htlAO = 1.; bool htlBall = vEye.z > .5; vec4 htlM = texture2D(roughnessMap, vRoughnessMapUv); htlAO = htlM.r;
        if (htlBall) { diffuseColor.rgb = htlEye(vEye.xy * 1.5, htlGloss, htlSpark); htlAO = 1.; }
        else { if (vEye.w > .5) diffuseColor.rgb *= uWear; float skin = 1. - step(.1, vEye.w), alive = skin * (1. - smoothstep(.0, .3, uWrong)); vec3 even = texture2D(map, vMapUv, 3.).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, even, .42 * alive); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.0, .88), alive); if (vEye.w > .1 && vEye.w < .25) diffuseColor.rgb *= 1. - .93 * smoothstep(.3, .8, uWrong); float g = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, g * vec3(.90, 1.01, 1.0) * .92, uWrong * .80 * skin); diffuseColor.rgb *= 1. - .72 * smoothstep(.05, .85, htlM.b) * uWrong * skin; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(1.), vec3(.30, .27, .28), smoothstep(.55, 1., htlM.b)), uWrong * skin); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = htlBall ? htlGloss : clamp(roughness * htlM.g - .16 * uWrong * (1. - step(.1, vEye.w)), .2, 1.);');
    } else if (kind === 'hair') f = f.replace('#include <color_fragment>', 'diffuseColor.rgb *= pow(vColor.rgb, vec3(2.2));').replace('#include <map_fragment>', `vec4 htlT = texture2D(map, vMapUv); vec2 htlS = vMapUv * vec2(1024., 512.); float htlL = max(0., .5 * log2(max(dot(dFdx(htlS), dFdx(htlS)), dot(dFdy(htlS), dFdy(htlS))))); diffuseColor.rgb *= htlT.rgb * htlT.rgb * 1.7 + .02; diffuseColor.a *= min(1., htlT.a * (1. + .55 * htlL)); float htlAO = 1.;`).replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    else f = f.replace('#include <map_fragment>', '#include <map_fragment>\nfloat htlAO = 1.;');
    const lim = kind === 'face' ? ['htlBall ? .036 * uFace : (vEye.w > .5 ? .062 : .098 * uFace)', 'htlBall ? .50 : (vEye.w > .1 ? .50 : .84)'] : kind === 'hair' ? ['.034', '.60'] : ['.022', '.55'];
    f = f.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `
      ${kind === 'body' ? '' : 'totalDiffuse += htlSoft * BRDF_Lambert(diffuseColor.rgb) * htlAO;'} float htlFace = saturate(dot(normal, normalize(vViewPosition)));
      vec3 outgoingLight = htlRange(totalDiffuse, diffuseColor.rgb, ${lim[0]}, ${lim[1]}, htlAO, htlFace); vec3 htlSp = totalSpecular * mix(1., htlAO, .8); float htlP = dot(htlSp, vec3(.333)); outgoingLight += htlSp / (1. + htlP * ${kind === 'face' ? '5.' : '7.'}) * (uHalo.w > 0. ? .35 : 1.);
      ${kind === 'face' ? 'if (htlBall) { float amb = dot(totalDiffuse / max(diffuseColor.rgb, vec3(.01)), vec3(.333)); outgoingLight += htlSpark * uWet * (vec3(.80, .92, .88) * (.10 * uFill + .55 * (1. - exp(-amb * 2.2)))); }' : ''}
      if (uPane < 0.) { float htlX = cameraPosition.x + ((inverse(viewMatrix) * vec4(-vViewPosition, 1.)).x - cameraPosition.x) * (.03 - cameraPosition.z) / ((inverse(viewMatrix) * vec4(-vViewPosition, 1.)).z - cameraPosition.z); if (abs(htlX) > -uPane) discard; }      // seen through the gap between the leaves
      if (uPane > 0.) { vec3 htlQ = (inverse(viewMatrix) * vec4(-vViewPosition, 1.)).xyz; htlQ = cameraPosition + (htlQ - cameraPosition) * (.03 - cameraPosition.z) / (htlQ.z - cameraPosition.z); if (abs(abs(htlQ.x) - .265) > .086 || abs(htlQ.y - 1.33) > .478) discard; outgoingLight *= uPane; }      // seen through the two strips of glass in the doors, and nowhere else
      if (uHalo.w > 0.) outgoingLight *= 1. - smoothstep(uHalo.w * .42, uHalo.w, distance(-vViewPosition, (viewMatrix * vec4(uHalo.xyz, 1.)).xyz));`);      // up close, only what the little light reaches: the rest of it stays in the dark
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'htl2-' + kind; m.userData.u = u; return m;
}
// one set of materials per body, all sharing the same pictures and programs
export function materialsFor(THREE, kit) {
  const u = uniformsFor(); u.uAim.value = new THREE.Vector2(); u.uHalo.value = new THREE.Vector4(0, 0, 0, 0); u.uIris.value = new THREE.Color(...kit.iris); u.uFace.value = kit.fill || 1; u.uWear.value = /nurul|yati/.test(kit.who) ? 1.22 : 1; const base = { metalness: 0, roughness: 1 };
  return { u,
    body: patch(new THREE.MeshStandardMaterial({ ...base, map: kit.tex.map, normalMap: kit.tex.normalMap, roughnessMap: kit.tex.roughnessMap }), THREE, u, 'body'),
    face: patch(new THREE.MeshStandardMaterial({ ...base, map: kit.tex.face, normalMap: kit.tex.faceN, roughnessMap: kit.tex.faceR }), THREE, u, 'face'),
    hair: patch(new THREE.MeshStandardMaterial({ ...base, roughness: 0.62, map: kit.tex.hair, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.30, alphaToCoverage: true }), THREE, u, 'hair') };
}
// the shape comes late, the eyes come first: at 0.3 nobody is sure
export const wrongCurve = (w) => w * w * (1.4 - 0.4 * w);
export function clothFor(THREE, from, u) { return patch(new THREE.MeshStandardMaterial({ map: from.map, normalMap: from.normalMap, roughnessMap: from.roughnessMap, roughness: 1, metalness: 0, side: from.side }), THREE, u, 'body'); }
