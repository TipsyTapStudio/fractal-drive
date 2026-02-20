import * as THREE from 'three';
import vertexShader from './shaders/fractal.vert?raw';
import fragmentShader from './shaders/fractal.frag?raw';

/**
 * FractalRenderer – Three.js fullscreen shader quad
 *
 * Renders the Sierpinski raymarching shader and exposes
 * uniform update methods for the animation loop.
 */
export class FractalRenderer {
  constructor() {
    // ── Renderer ──
    this.renderer = new THREE.WebGLRenderer({ antialias: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(this.renderer.domElement);

    // ── Scene + camera (orthographic for fullscreen quad) ──
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // ── Fullscreen quad ──
    this.uniforms = {
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uTime: { value: 0.0 },
      uBeatEnvelope: { value: 0.0 },
      uZoom: { value: 2.0 },
      uSteer: { value: 0.0 },
    };

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      depthWrite: false,
      depthTest: false,
    });

    this.quad = new THREE.Mesh(geometry, material);
    this.scene.add(this.quad);

    // ── Resize handler ──
    window.addEventListener('resize', () => this._onResize());
  }

  /**
   * Update uniforms and render one frame.
   * @param {number} time     – elapsed seconds
   * @param {number} envelope – beat envelope 0–1
   * @param {number} steer    – steer value -1 to 1
   */
  update(time, envelope, steer) {
    this.uniforms.uTime.value = time;
    this.uniforms.uBeatEnvelope.value = envelope;
    this.uniforms.uSteer.value = steer;

    // Zoom: base scale + beat-driven pulse
    // Higher zoom = deeper into the fractal
    const baseZoom = 2.0;
    const zoomRange = 1.5;
    this.uniforms.uZoom.value = baseZoom + envelope * zoomRange;

    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.uniforms.uResolution.value.set(w, h);
  }

  dispose() {
    this.renderer.dispose();
  }
}
