// Huellas en el albero: se pintan en la propia gráfica, en lote, sobre una textura fija.
// Antes se dibujaban en un lienzo de 2048 px que se volvía a subir entero dos veces por segundo: un tirón cada vez.
import * as THREE from 'three';
const MAX = 96;
export class Huellas {
  constructor(n) {
    this.rt = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }); this.n = n; this.k = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.B = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.A); g.setAttribute('iB', this.B);
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, vertexShader: 'attribute vec4 iA; attribute vec3 iB; varying vec2 u; varying vec2 t; void main(){ u=position.xy; t=iB.yz; vec2 q=position.xy*iA.zw; float c=cos(iB.x), s=sin(iB.x); gl_Position=vec4(iA.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c),0.,1.); }', fragmentShader: 'varying vec2 u; varying vec2 t; void main(){ float r=length(u); if(t.y<1.&&r>1.) discard; gl_FragColor=vec4(vec3(t.x),t.y<1.?t.y*(1.-smoothstep(.78,1.,r)):1.); }' });
    const o = new THREE.Mesh(g, this.m); o.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(o); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.limpia();
  }
  // x, y de -1 a 1 sobre el ruedo; radios en la misma escala
  pon(x, y, rx, ry, ang, val, alfa) { if (this.k >= MAX) return; this.A.setXYZW(this.k, x, y, rx, ry); this.B.setXYZ(this.k, ang, val, alfa); this.k++; }
  limpia() { this.k = 0; this.pon(0, 0, 1, 1, 0, 0.502, 1); this.ya = true; }
  pinta(r, dt) {
    this.t = (this.t || 0) + dt; if (!this.k || (this.t < 0.1 && !this.ya)) return; this.t = 0; this.ya = false; this.g.instanceCount = this.k; this.A.needsUpdate = this.B.needsUpdate = true; this.k = 0;
    const a = r.autoClear, d = r.getRenderTarget(); r.autoClear = false; r.setRenderTarget(this.rt); r.render(this.s, this.c); r.setRenderTarget(d); r.autoClear = a;
  }
  dispose() { this.rt.dispose(); this.g.dispose(); this.m.dispose(); }
}
