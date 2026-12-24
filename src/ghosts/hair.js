// Her hair: wet, parted, and longer than anybody's. Ribbons in the space of the head, parted along the crown, laid down the skull and then straight down.
export function longHair(THREE, short, pane = { value: 0 }) {
  short.computeBoundingBox(); const b = short.boundingBox, cx = (b.min.x + b.max.x) / 2, top = b.max.y - .048, cz = (b.min.z + b.max.z) / 2 - .005, P = [], C = [], I = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const rx = .083, rz = .102, N = 2300, K = 9;
  for (let n = 0; n < N; n++) {
    const side = n % 2 ? 1 : -1, u = n / N, front = 1 - 2 * u, z0 = cz + front * .085, face = Math.max(0, front - .55) / .45, len = .58 + .22 * rnd() - .10 * face, w = .0006 + .0012 * rnd(), out = 1 + .10 * rnd(), tone = .0015 + .008 * rnd() * rnd(), curl = (rnd() - .5) * .03, base = P.length / 3;
    const a = side * (.30 + 1.25 * Math.pow(1 - face, .6) + .5 * Math.max(0, -front) * rnd()), hx = cx + Math.sin(a) * rx * out, hz = cz + Math.max(-1, front) * rz * out * (.55 + .45 * Math.cos(a * .5)) + .012 * face;      // where it leaves the skull
    for (let k = 0; k <= K; k++) {
      const t = k / K, d = t * len, on = Math.min(1, d / .15), q = Math.sin(on * Math.PI / 2), x = cx + (hx - cx) * q + (rnd() - .5) * .002 + curl * t * t, y = top + .012 * (1 - on) - (d < .15 ? .115 * (1 - Math.cos(on * Math.PI / 2)) : .115 + d - .15), z = z0 + (hz - z0) * q + (d > .16 ? (cz - .01 - hz) * .16 * (t - .2) : 0), taper = w * (1 - .75 * t * t);
      P.push(x - taper, y, z, x + taper, y, z + side * taper * .8); const c = tone * (1 + .9 * Math.sin(k * 1.7 + n)); C.push(c, c, c * 1.12, c, c, c * 1.12); if (k) { const i = base + k * 2; I.push(i - 2, i - 1, i, i - 1, i + 1, i); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (x) => {                                  // behind the doors like the rest of her: the glass strips (pane > 0) or the gap between the leaves (pane < 0)
    x.uniforms.uPane = pane; x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    x.fragmentShader = x.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uPane;').replace('#include <opaque_fragment>', 'if (uPane != 0.) { vec2 q = (cameraPosition + (vAt - cameraPosition) * (.03 - cameraPosition.z) / (vAt.z - cameraPosition.z)).xy; if (uPane < 0. ? abs(q.x) > -uPane : abs(abs(q.x) - .265) > .086 || abs(q.y - 1.33) > .478) discard; if (uPane > 0.) outgoingLight *= uPane; }\n#include <opaque_fragment>');
  };
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
}
