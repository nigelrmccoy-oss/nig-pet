import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Btn } from '../game/device';

const BTN: Record<string, Btn> = { Button_A: 'A', Button_B: 'B', Button_C: 'C' };

/** The Blender-made egg handheld: clickable buttons, canvas-texture LCD, swinging key chain. */
export class Device3D {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  readonly renderer: THREE.WebGLRenderer;
  private root = new THREE.Group();
  private buttons = new Map<Btn, THREE.Object3D>();
  private baseZ = new Map<Btn, number>();
  private down = new Set<Btn>();
  private chain: THREE.Object3D | null = null;
  private shellMats: THREE.MeshStandardMaterial[] = [];
  private ray = new THREE.Raycaster();
  private yaw = 0; private pitch = 0; private tYaw = 0; private tPitch = 0;
  private drag: { x: number; y: number } | null = null;
  texture: THREE.CanvasTexture;

  constructor(private canvas: HTMLCanvasElement, lcd: HTMLCanvasElement, private onButton: (b: Btn) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene.add(this.root, new THREE.HemisphereLight('#fff1e8', '#4a3a6a', 1.5));
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(2, 4, 6); this.scene.add(key);
    const rim = new THREE.DirectionalLight('#ff9ec0', 1.6); rim.position.set(-4, 2, -3); this.scene.add(rim);
    this.texture = new THREE.CanvasTexture(lcd); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 4; this.texture.flipY = false; this.texture.needsUpdate = true;
    canvas.addEventListener('pointerdown', (e) => this.pointerDown(e));
    addEventListener('pointerup', () => this.pointerUp());
    canvas.addEventListener('pointermove', (e) => this.pointerMove(e));
    this.resize();
  }

  async load(url: string): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(url);
    gltf.scene.traverse((o) => {
      if (BTN[o.name]) { this.buttons.set(BTN[o.name]!, o); this.baseZ.set(BTN[o.name]!, o.position.z); }
      if (o.name === 'ChainPivot') this.chain = o;
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (o.name === 'LCD') m.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false });
      else if (mat.name === 'Shell') this.shellMats.push(mat);
    });
    this.root.add(gltf.scene);
  }

  setShell(hex: string): void { this.shellMats.forEach((m) => m.color.set(hex)); }
  pressButton(b: Btn, ms = 120): void { this.down.add(b); setTimeout(() => this.down.delete(b), ms); }

  resize(): void {
    const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    const dist = Math.max(5.8, 2.1 / Math.tan((this.camera.fov * Math.PI) / 360) / Math.min(1, this.camera.aspect * 1.25));
    this.camera.position.set(0, 0.7, dist); this.camera.lookAt(0, 0.65, 0); this.camera.updateProjectionMatrix();
  }

  private ndc(e: PointerEvent): THREE.Vector2 { const r = this.canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
  private hit(e: PointerEvent): Btn | null {
    this.ray.setFromCamera(this.ndc(e), this.camera);
    const hits = this.ray.intersectObjects(this.root.children, true);
    for (const h of hits) { let o: THREE.Object3D | null = h.object; while (o) { if (BTN[o.name]) return BTN[o.name]!; o = o.parent; } return null; }
    return null;
  }
  private pointerDown(e: PointerEvent): void {
    const b = this.hit(e);
    if (b) { this.down.add(b); this.onButton(b); } else this.drag = { x: e.clientX, y: e.clientY };
  }
  private pointerUp(): void { this.down.clear(); this.drag = null; this.tYaw = 0; this.tPitch = 0; }
  private pointerMove(e: PointerEvent): void {
    if (this.drag) { this.tYaw = Math.max(-0.8, Math.min(0.8, (e.clientX - this.drag.x) / 200)); this.tPitch = Math.max(-0.35, Math.min(0.35, (e.clientY - this.drag.y) / 300)); }
    else this.canvas.style.cursor = this.hit(e) ? 'pointer' : 'grab';
  }

  tick(t: number): void {
    this.yaw += (this.tYaw - this.yaw) * 0.12; this.pitch += (this.tPitch - this.pitch) * 0.12;
    this.root.rotation.set(this.pitch, this.yaw + Math.sin(t * 0.0006) * 0.08, 0);
    this.root.position.y = Math.sin(t * 0.0012) * 0.03;
    for (const [b, o] of this.buttons) o.position.z += ((this.baseZ.get(b)! - (this.down.has(b) ? 0.045 : 0)) - o.position.z) * 0.5;
    if (this.chain) this.chain.rotation.z = Math.sin(t * 0.0015) * 0.12 + Math.sin(t * 0.0037) * 0.04;
    this.texture.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }
}
