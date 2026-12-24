// A plain room to look at people in: same lens as the game, a cool landing tube and a dim cabin tube.
import * as THREE from 'three'; import { PLAN } from '../../shared/plan.js'; import { createPeople } from '../../src/characters.js'; import { createRide } from '../../src/engine.js';
const canvas = document.querySelector('canvas'), r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
const s = new THREE.Scene(); s.background = new THREE.Color(0x4a5552); const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60);
const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), box = (x, y, z, w, h, d, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.receiveShadow = true; s.add(m); return m; };
const room = new THREE.Group(); box(0, -0.05, -3, 8, 0.1, 14, 0x9a968c); const wall = box(-1.75, 1.3, -1.4, 0.1, 2.6, 2.6, 0xb9b8a6), wall2 = box(-1.2, 1.3, -2.7, 0.6, 2.6, 0.1, 0xb9b8a6); void room;
for (let i = 0; i < PLAN.stairs.steps; i++) { const d = (PLAN.stairs.zFoot - PLAN.stairs.zTop) / 9, h = PLAN.stairs.rise / 9; box(-0.5, h * (i + 1) / 2, PLAN.stairs.zFoot - d * (i + 0.5), 0.9, h * (i + 1), d, 0x8d8a82); } box(-0.6, 0.75, -5.75, 1.8, 1.53, 1.1, 0x8d8a82); box(0, 1.5, -13, 8, 6, 0.1, 0x7d8b86);
const jamb = [box(-1.0, 1.05, -0.02, 0.86, 2.1, 0.05, 0x6f7a80), box(1.0, 1.05, -0.02, 0.86, 2.1, 0.05, 0x6f7a80), box(0, 2.4, -0.02, 3, 0.62, 0.05, 0x6f7a80)];
const hemi = new THREE.HemisphereLight(0xdfeeea, 0x6d6456, 1.15); s.add(hemi); const tube = new THREE.SpotLight(0xe9fff4, 42, 12, 1.1, 0.7, 2); tube.position.set(0.5, 3.4, -0.6); tube.target.position.set(0, 0.6, -1.6); tube.castShadow = true; tube.shadow.mapSize.set(1024, 1024); tube.shadow.bias = -0.0006; tube.shadow.normalBias = 0.02; s.add(tube, tube.target);
const lamp = new THREE.SpotLight(0xfff0d8, 20, 9, 1.15, 0.8, 2); lamp.position.set(-0.4, 2.9, 2.6); lamp.target.position.set(0, 0.7, 0.4); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.02; s.add(lamp, lamp.target); const rim = new THREE.DirectionalLight(0xcfe4ff, 0.8); rim.position.set(2, 2.5, -4); s.add(rim);
const mime = { webp: 1 }; const assets = async (n) => { const b = await (await fetch('./assets/' + n)).blob(), e = n.split('.').pop(); if (mime[e]) { const im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); return im; } return b.arrayBuffer(); };
const people = createPeople({ THREE, assets, parent: s });
const size = (w, h) => { r.setPixelRatio(devicePixelRatio); r.setSize(w, h, false); cam.aspect = w / h; };
window.V = {
  THREE, s, cam, people, wall, jamb, lamp, tube, hemi,
  look(pos, at, fov) { size(innerWidth, innerHeight); cam.position.set(...pos); cam.lookAt(...at); cam.fov = fov; cam.updateProjectionMatrix(); },
  game() { size(innerWidth, innerHeight); const C = PLAN.camera; cam.position.set(C.x, C.y, C.z); cam.lookAt(C.x, C.y - 0.35, 0); cam.fov = 2 * Math.atan(C.halfWidthAt / (C.z - C.atZ) / cam.aspect) * 57.2958; cam.updateProjectionMatrix(); },
  draw() { r.render(s, cam); }, info: () => r.info.render,
  bare(on = true) { [wall, wall2, ...jamb].forEach((m) => { m.visible = !on; }); },
  vm: null, ride: null,
  idle() { return { t: 0, people: [], loss: null, end: null }; },
  step(vm, sec, dt = 1 / 30) { for (let i = 0; i < sec / dt; i++) { vm.t += dt; for (const p of vm.people) { p.pT += dt; p.tIn += p.phase === 'crossing' || p.phase === 'aboard' ? dt : 0; if (p.gesture) p.gT += dt; } people.update(vm, dt, {}); } },
  person: (who, o) => ({ id: who, who, phase: 'aboard', path: 'corridor', d: 0, v: 0, lane: 0, hurry: 0, puffed: false, tIn: 20, pT: 0, gesture: null, gT: 0, look: null, ...o }),
  start(ride, seed) { V.ride = createRide({ ride, seed }); return V.ride; },
  run(sec, input, dt = 1 / 30) { for (let i = 0; i < Math.round(sec / dt); i++) { if (input === 'hold') V.ride.press(); if (input === 'release') V.ride.release(); V.ride.tick(dt); V.ride.drain(); people.update(V.ride.vm, dt, { shot: 'ride' }); const o = V.ride.vm.door.open; void o; } return JSON.parse(JSON.stringify(V.ride.vm)); },
};
people.ready.then(() => { document.documentElement.dataset.ready = '1'; }).catch((e) => { console.error('people', e.message, e.stack); document.documentElement.dataset.ready = '1'; });
// four of them in a row, each with what they carry
V.row = (gap = 0.92) => { V.bare(true); const vm = V.idle(); vm.people = ['goh', 'rajan', 'sim', 'nurul'].map((w, i) => { const x = (i - 1.5) * gap + (w === 'nurul' ? 0.12 : 0.16); return V.person(w, { look: 'you', at: { x, z: 0, face: 0, item: { x: x - (w === 'rajan' ? 0.30 : 0.35), z: w === 'rajan' ? 0.12 : 0.18, yaw: w === 'sim' ? 2.6 : w === 'goh' ? 2.5 : 0.2 } } }); }); V.step(vm, 1.2); return vm; };
