import * as THREE from 'three';

const WORDS = ['RAMEN', 'CAFE', 'KARAOKE', 'ARCADE', 'PHARMACY', 'BOOKS', 'NOODLE', 'SALE', 'HOTEL', 'GAMES', '24H', 'BAR', 'SUSHI', 'TEA'];
const NEON = ['#ff3d81', '#38e8ff', '#ffe14a', '#7dff6a', '#b06bff', '#ff8a3d'];

function windows(seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = '#15121f'; x.fillRect(0, 0, 64, 128); let s = seed;
  const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) { x.fillStyle = r() < 0.55 ? (r() < 0.7 ? '#ffd88a' : '#9fd8ff') : '#241f33'; x.fillRect(i * 8 + 1, j * 8 + 1, 6, 5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function sign(word: string, colour: string, w: number, h: number): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round((256 * h) / w); const x = c.getContext('2d')!;
  x.fillStyle = '#0c0a14'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = colour; x.lineWidth = 6; x.strokeRect(5, 5, c.width - 10, c.height - 10);
  x.fillStyle = colour; x.font = `bold ${Math.round(c.height * 0.5)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, c.width / 2, c.height / 2 + 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
}

/** Low-poly scramble-crossing street at dusk. Generic made-up signage only. */
export class Shibuya {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
  readonly renderer: THREE.WebGLRenderer;
  private walkers: { m: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3; t: number; v: number }[] = [];
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: {}, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying float h; void main(){ vec3 lo=vec3(1.0,0.62,0.45); vec3 mid=vec3(0.85,0.32,0.5); vec3 hi=vec3(0.1,0.08,0.3); vec3 c = h<0.12 ? mix(lo,mid,smoothstep(-0.05,0.12,h)) : mix(mid,hi,smoothstep(0.12,0.6,h)); gl_FragColor=vec4(c,1.0); }' }));
    this.scene.add(sky); this.scene.fog = new THREE.Fog('#a8456a', 60, 230);
    this.scene.add(new THREE.HemisphereLight('#ffb3c8', '#1c1432', 1.6));
    const sun = new THREE.DirectionalLight('#ffb070', 1.5); sun.position.set(-30, 10, -40); this.scene.add(sun);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: '#1c1b26', roughness: 0.9 })); road.rotation.x = -Math.PI / 2; this.scene.add(road);
    const stripeM = new THREE.MeshBasicMaterial({ color: '#e8e6ee' });
    for (let i = -7; i <= 7; i++) for (const [px, pz, rx, rz] of [[i * 1.1, 11, 0.6, 5], [i * 1.1, -11, 0.6, 5], [11, i * 1.1, 5, 0.6], [-11, i * 1.1, 5, 0.6]] as const) { const s = new THREE.Mesh(new THREE.BoxGeometry(rx, 0.03, rz), stripeM); s.position.set(px, 0.02, pz); this.scene.add(s); }
    for (const sgn of [1, -1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 34), stripeM); d.position.set(0, 0.025, 0); d.rotation.y = sgn * Math.PI / 4; this.scene.add(d); }
    const wins = [1, 2, 3, 4, 5].map((n) => windows(n * 977));
    let seed = 7; const r = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      const near = sz > 0;
      for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < (near ? 1 : 4); iz++) {
        const w = 10 + r() * 8, d = 10 + r() * 8, h = 14 + r() * 40;
        const x = sx * (16 + ix * 17), z = sz * (16 + iz * 17);
        const t = wins[Math.floor(r() * 5)]!.clone(); t.needsUpdate = true; t.repeat.set(w / 6, h / 8);
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.5, roughness: 0.8 }));
        b.position.set(x, h / 2, z); this.scene.add(b);
        const word = WORDS[Math.floor(r() * WORDS.length)]!, sg = sign(word, NEON[Math.floor(r() * NEON.length)]!, Math.min(w - 1, 8), 2.4);
        const towardX = Math.abs(x) > Math.abs(z);
        if (towardX) { sg.position.set(x - sx * (w / 2 + 0.06), 4 + r() * 8, z); sg.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2; }
        else { sg.position.set(x, 4 + r() * 8, z - sz * (d / 2 + 0.06)); sg.rotation.y = sz > 0 ? Math.PI : 0; }
        this.scene.add(sg);
      }
    }
    for (const [x, z] of [[-9, 9], [9, 9], [-9, -9], [9, -9]] as const) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 7, 6), new THREE.MeshStandardMaterial({ color: '#2b2b36' })); pole.position.set(x, 3.5, z); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe9b0' })); lamp.position.set(x, 7.2, z); this.scene.add(pole, lamp); }
    const lines: [number, number, number, number][] = [[-11, -7, -11, 7], [11, -7, 11, 7], [-7, 11, 7, 11], [-7, -11, 7, -11], [-10, -10, 10, 10], [10, -10, -10, 10]];
    const shirts = ['#ff5a7a', '#5ac8ff', '#ffd45a', '#8aff7a', '#c28aff', '#ffffff', '#ff9a4a'];
    for (let i = 0; i < 46; i++) {
      const [ax, az, bx, bz] = lines[i % 6]!, g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.0, 6), new THREE.MeshStandardMaterial({ color: shirts[i % 7]! }));
      body.position.y = 1.0; const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshStandardMaterial({ color: '#f1c9a5' })); head.position.y = 1.78;
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.25), new THREE.MeshStandardMaterial({ color: '#232333' })); legs.position.y = 0.28; g.add(body, head, legs); this.scene.add(g);
      this.walkers.push({ m: g, a: new THREE.Vector3(ax, 0, az), b: new THREE.Vector3(bx, 0, bz), t: r(), v: 0.012 + r() * 0.01 });
    }
  }
  resize(): void { this.renderer.setSize(innerWidth, innerHeight, false); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  tick(ms: number): void {
    for (const w of this.walkers) { w.t += w.v * 0.016; if (w.t > 1) { w.t = 0; [w.a, w.b] = [w.b, w.a]; } w.m.position.lerpVectors(w.a, w.b, w.t); w.m.position.y = Math.abs(Math.sin(ms * 0.01 + w.v * 900)) * 0.06; w.m.lookAt(w.b.x, 0, w.b.z); }
    this.camera.position.set(Math.sin(ms * 0.00007) * 8, 13, 36); this.camera.lookAt(0, 9, -10);
    this.renderer.render(this.scene, this.camera);
  }
}
