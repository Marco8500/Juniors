// Dos sombras por el precio de media: la de la plaza se calcula UNA vez en un mapa de profundidad fijo y la de
// toros y toreros en un mapa pequeño que sigue la acción. Ambas comparten dirección, así que las coordenadas de una salen de la otra.
import * as THREE from 'three';
const prof = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); prof.compareFunction = THREE.LessEqualCompare; prof.minFilter = prof.magFilter = THREE.LinearFilter; prof.clone = () => prof; // todos los materiales leen la misma textura
const esc = new Float32Array([1, 1, 1]), des = new Float32Array(3);
for (const k of ['standard', 'physical', 'lambert', 'phong']) Object.assign(THREE.ShaderLib[k].uniforms, { uEst: { value: prof }, uEk: { value: esc }, uEo: { value: des } });
const C = THREE.ShaderChunk;
// 4 lecturas con reparto bilineal en lugar de 17
const PCF = C.shadowmap_pars_fragment.match(/#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)/)[0];
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(PCF, `#if defined( SHADOWMAP_TYPE_PCF )
      vec2 pp=shadowCoord.xy*shadowMapSize-.5, ff=fract(pp), oo=(floor(pp)+.5)/shadowMapSize, tt=1./shadowMapSize;
      shadow=mix(mix(texture2DCompare(shadowMap,oo,shadowCoord.z),texture2DCompare(shadowMap,oo+vec2(tt.x,0.),shadowCoord.z),ff.x),mix(texture2DCompare(shadowMap,oo+vec2(0.,tt.y),shadowCoord.z),texture2DCompare(shadowMap,oo+tt,shadowCoord.z),ff.x),ff.y);
    #elif defined( SHADOWMAP_TYPE_PCF_SOFT )`) + `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform highp sampler2DShadow uEst; uniform vec3 uEk,uEo;
  float estatica(vec4 c){ vec3 q=c.xyz/c.w*uEk+uEo; if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.) return 1.;
    #ifdef SHADOWMAP_TYPE_PCF_SOFT
      vec2 e=.75/vec2(textureSize(uEst,0)); return .25*(texture(uEst,q+vec3(e.x,e.y,0.))+texture(uEst,q+vec3(-e.x,e.y,0.))+texture(uEst,q+vec3(e.x,-e.y,0.))+texture(uEst,q+vec3(-e.x,-e.y,0.)));
    #else
      return texture(uEst,q);
    #endif
  }
#endif`;
C.lights_fragment_begin = C.lights_fragment_begin.replace('directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;', 'directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) * estatica( vDirectionalShadowCoord[ i ] ) : 1.0;');
if (!C.lights_fragment_begin.includes('estatica(')) throw new Error('El sombreado de three.js ha cambiado');

const DIST = 150, _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
export class Sombras {
  constructor(r, sol) { this.r = r; this.sol = sol; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthTexture: prof }); this.cam = new THREE.OrthographicCamera(); this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); this.H = 0; }
  // Horneado de la plaza
  fija(plaza, dir, E, tam) {
    const padre = plaza.parent, S = new THREE.Scene(), r = this.r, ocultos = []; this.dir = dir.clone(); this.E = E; if (this.rt.width !== tam) this.rt.setSize(tam, tam);
    plaza.traverse((o) => { if (!o.isMesh && !o.isPoints) return; if (o.castShadow) { o.userData.proyecta = true; o.castShadow = false; } if (!o.userData.proyecta && o.visible) { o.visible = false; ocultos.push(o); } });
    const c = this.cam; c.left = c.bottom = -E; c.right = c.top = E; c.near = 40; c.far = 260; c.position.copy(dir).multiplyScalar(DIST); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); c.updateMatrixWorld();
    S.add(plaza); S.overrideMaterial = this.mat; const sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.setRenderTarget(this.rt); r.clear(); r.render(S, c); r.setRenderTarget(null); r.shadowMap.enabled = sh; padre?.add(plaza); for (const o of ocultos) o.visible = true;
    c.matrixWorld.extractBasis(_x, _y, _z); this.sigue(0, 0, 8, true);
  }
  // Encuadre móvil: centro en el suelo y radio, ajustado a la rejilla del mapa para que el borde no tiemble
  sigue(x, z, radio, ya) {
    if (!this.dir) return; const s = this.sol, c = s.shadow.camera; let H = Math.ceil(radio / 1.5) * 1.5; if (!ya && H < this.H && radio > this.H - 2.2) H = this.H; // histéresis
    const t = 2 * H / s.shadow.mapSize.x, u = Math.round((_x.x * x + _x.z * z) / t) * t, w = Math.round((_y.x * x + _y.z * z) / t) * t, D = this.dir; // centro cuantizado en los ejes de la luz
    const cx = _x.x * u + _y.x * w, cy = _x.y * u + _y.y * w, cz = _x.z * u + _y.z * w; s.target.position.set(cx, cy, cz); s.position.set(cx + D.x * DIST, cy + D.y * DIST, cz + D.z * DIST);
    if (H !== this.H) { this.H = H; c.left = c.bottom = -H; c.right = c.top = H; c.near = DIST - H - 14; c.far = DIST + H + 14; c.updateProjectionMatrix(); s.shadow.bias = -0.03 / (c.far - c.near); s.shadow.normalBias = Math.max(0.012, t * 1.1); }
    s.updateMatrixWorld(); s.target.updateMatrixWorld();
    const E = this.E, L = c.far - c.near, F = this.cam.far - this.cam.near; esc[0] = esc[1] = H / E; esc[2] = L / F; des[0] = 0.5 - 0.5 * H / E + u / (2 * E); des[1] = 0.5 - 0.5 * H / E + w / (2 * E); des[2] = (c.near - this.cam.near - 0.1) / F;
  }
}
