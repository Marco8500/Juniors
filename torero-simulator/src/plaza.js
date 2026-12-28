import * as THREE from 'three';
import { BURLADEROS, BSEP } from './salida.js';
import { noiseTex, sandTex, pisadasTex, rng, hash, canvasTex } from './textures.js';
import { LIG } from './materials.js';
import { MUROS, traeMuros, traeArena, cielo } from './foto.js';
import { materialGentio, sector } from './gentio.js';
const TAU = Math.PI * 2, { sin, cos, max, min, abs } = Math;
const col = (c) => (c.isColor ? c : new THREE.Color(c));
const shade = (c, k) => col(c).clone().multiplyScalar(k);

// Constructor de geometría arquitectónica en un solo buffer: posición, normal, color y tipo de material
// kind: 0 enfoscado, 1 ladrillo, 2 teja, 3 madera, 4 sillería, 5 hormigón, 6 luminoso
class Builder {
  constructor(ex) { this.p = []; this.n = []; this.c = []; this.k = []; this.ex = ex; }
  tri(a, b, c, n, cl, k) { for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(cl.r, cl.g, cl.b); this.k.push(k); } }
  quad(a, b, c, d, cl, k = 0) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; let l = Math.hypot(...n); if (l < 1e-9) { const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]]; l = Math.hypot(...n) || 1; } n = n.map((x) => x / l); this.tri(a, b, c, n, cl, k); this.tri(a, c, d, n, cl, k); }
  at(a, r, y) { return [sin(a) * r * this.ex, y, cos(a) * r]; }
  // banda de revolución de (r1,y1) a (r2,y2)
  band(r1, y1, r2, y2, cl, k = 0, seg = 160, a0 = 0, a1 = TAU, flip = false) { cl = col(cl); for (let i = 0; i < seg; i++) { const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg; flip ? this.quad(this.at(b, r1, y1), this.at(a, r1, y1), this.at(a, r2, y2), this.at(b, r2, y2), cl, k) : this.quad(this.at(a, r1, y1), this.at(b, r1, y1), this.at(b, r2, y2), this.at(a, r2, y2), cl, k); } }
  box(x, y, z, sx, sy, sz, rot, cl, k = 0) { cl = col(cl); const c = cos(rot), s = sin(rot), P = (i, j, l) => { const u = i * sx / 2, w = l * sz / 2; return [x + u * c + w * s, y + j * sy / 2, z - u * s + w * c]; }; const f = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]]; for (const q of f) this.quad(...q.map((v) => P(...v)), cl, k); }
  cyl(x, y0, y1, z, r0, r1, cl, k = 0, m = 8) { cl = col(cl); for (let i = 0; i < m; i++) { const a = i / m * TAU, b = (i + 1) / m * TAU; this.quad([x + sin(a) * r0, y0, z + cos(a) * r0], [x + sin(b) * r0, y0, z + cos(b) * r0], [x + sin(b) * r1, y1, z + cos(b) * r1], [x + sin(a) * r1, y1, z + cos(a) * r1], cl, k); } }
  dome(x, y, z, r, cl, k = 0, h = 1) { cl = col(cl); for (let j = 0; j < 5; j++) this.cylR(x, y + sin(j / 5 * 1.571) * r * h, y + sin((j + 1) / 5 * 1.571) * r * h, z, cos(j / 5 * 1.571) * r, cos((j + 1) / 5 * 1.571) * r, cl, k); }
  cylR(x, y0, y1, z, r0, r1, cl, k) { this.cyl(x, y0, y1, z, r0, max(r1, 0.01), cl, k, 12); }
  // galería de arcos vista desde el ruedo (normal hacia dentro) o desde fuera
  arcade(r, y0, y1, bays, style, cl, trim, k, depth = 0.6, open = 0.72, out = false) {
    cl = col(cl); trim = col(trim); const da = TAU / bays, sg = out ? 1 : -1, H = y1 - y0;
    for (let i = 0; i < bays; i++) {
      const a0 = i * da, w = da * open / 2, m = a0 + da / 2, pts = [], halfW = w * r, top = style === 'recto' ? y0 + H * 0.84 : y0 + H * 0.5, rise = style === 'recto' ? 0 : min(halfW * (style === 'herradura' ? 1.08 : 1), H * 0.42); const N = style === 'recto' ? 1 : 8;
      if (style === 'recto') pts.push([-w, top], [w, top]); else for (let q = 0; q <= N; q++) { const t = Math.PI * (1 - q / N); let u = cos(t) * w; const yy = top + sin(t) * rise; if (style === 'herradura' && (q === 0 || q === N)) u *= 0.86; pts.push([u, yy]); }
      const Q = (a, b, c, d, cc = cl, kk = k) => (out ? this.quad(a, b, c, d, cc, kk) : this.quad(b, a, d, c, cc, kk)), A = (a, y, rr = r) => this.at(m + a, rr, y);
      Q(A(-da / 2, y0), A(-w, y0), A(-w, y1), A(-da / 2, y1)); Q(A(w, y0), A(da / 2, y0), A(da / 2, y1), A(w, y1));
      for (let q = 0; q < pts.length - 1; q++) { Q(A(pts[q][0], pts[q][1]), A(pts[q + 1][0], pts[q + 1][1]), A(pts[q + 1][0], y1), A(pts[q][0], y1), cl, k); // enjuta
        const r2 = r - sg * depth; this.quad(...(out ? [A(pts[q + 1][0], pts[q + 1][1]), A(pts[q][0], pts[q][1]), A(pts[q][0], pts[q][1], r2), A(pts[q + 1][0], pts[q + 1][1], r2)] : [A(pts[q][0], pts[q][1]), A(pts[q + 1][0], pts[q + 1][1]), A(pts[q + 1][0], pts[q + 1][1], r2), A(pts[q][0], pts[q][1], r2)]), trim, 0); }
      if (pts[0][1] > y0) for (const s of [-1, 1]) { const r2 = r - sg * depth, u = s < 0 ? pts[0][0] : pts[pts.length - 1][0], y = pts[0][1]; const q = [A(u, y0), A(u, y0, r2), A(u, y, r2), A(u, y)]; (s < 0) === out ? this.quad(...q, shade(cl, 0.9), k) : this.quad(q[1], q[0], q[3], q[2], shade(cl, 0.9), k); }
    }
    this.band(r + sg * 0.05, y1 - 0.22, r + sg * 0.05, y1, trim, 0, 160, 0, TAU, !out); this.band(r + sg * 0.12, y1, r - sg * 0.1, y1, trim, 0, 160, 0, TAU, out);
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(this.k, 1)); return g; }
}
// En la versión ligera la plaza, la arena y el público usan sombreado difuso con la luz del cielo ya resumida en dos colores
export const AMBIENTE = { aCie: { value: new THREE.Color('#9fb4c8') }, aSue: { value: new THREE.Color('#8a7050') } };
const mate = (o) => { if (!LIG.on) return new THREE.MeshStandardMaterial(o); const { roughness, ...x } = o, m = new THREE.MeshLambertMaterial(x); m.defines = { LIGERO: 1 }; return m; };
const luzCielo = (s) => { if (!LIG.on) return; Object.assign(s.uniforms, AMBIENTE); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 aCie,aSue;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*mix(aSue,aCie,.5+.5*dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz));'); };
export function archMaterial() {
  const m = mate({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), U = { nt: { value: noiseTex() }, lamp: { value: 0 }, fc: MUROS.c, fn: MUROS.n }; m.userData.U = U;
  m.onBeforeCompile = (s) => { luzCielo(s);
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vK; varying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=kind; vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK; varying vec3 vW; varying vec3 vWN; uniform sampler2D nt; uniform float lamp; uniform mediump sampler2DArray fc,fn; vec3 fN;\n#define FOTO(q,l) textureGrad(q,vec3(fu,l),gx,gy)')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an=abs(vWN); float ang=atan(vW.x,vW.z); vec2 uvw=an.y>.6?vW.xz:vec2(ang*length(vW.xz),vW.y); vec4 n1=texture2D(nt,uvw*.045), n2=texture2D(nt,uvw*.4); float k=floor(vK+.5), rg=.88; float dist=length(vViewPosition), fade=smoothstep(70.,18.,dist); fN=vec3(0.);
        fN=vec3(0.); diffuseColor.rgb*=.8+.4*n1.g; diffuseColor.rgb*=1.-.2*smoothstep(.55,.8,texture2D(nt,vec2(uvw.x*.2,uvw.y*.02)).g)*step(an.y,.5); // chorretones
        if(k==3.) rg=.5+.2*n2.g;
        if(k<5.5){ // losa fotografiada: el color lo pone cada plaza y la foto, la materia
          float te=k==0.?3.:k==1.?1.15:k==2.?2.2:k==3.?1.5:k==4.?3.:2.5; vec2 fu=(k==2.?vec2(ang*30.,length(vW.xz)):uvw)/te; fu.y=-fu.y;
          vec2 gx=dFdx(fu), gy=dFdy(fu); float vu=(k==2.?30.:an.y>.6?0.:length(vW.xz))*6.28318/te; if(vu>0.){ gx.x-=vu*floor(gx.x/vu+.5); gy.x-=vu*floor(gy.x/vu+.5); }
          vec3 fo=FOTO(fc,k).rgb/.32; diffuseColor.rgb*=mix(vec3(dot(fo,vec3(.33))),fo,k==3.?.45:.8);
          #ifndef LIGERO
            vec2 fr=FOTO(fn,k).xy*2.-1.; vec3 ta=an.y>.6?vec3(1.,0.,0.):vec3(cos(ang),0.,-sin(ang)), bi=an.y>.6?vec3(0.,0.,1.):vec3(0.,1.,0.); fN=(ta*fr.x+bi*fr.y)*1.15;
          #endif
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rg;').replace('#include <normal_fragment_maps>', '#ifndef LIGERO\nnormal=normalize(normal+(viewMatrix*vec4(fN,0.)).xyz);\n#endif').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(k==6.) totalEmissiveRadiance+=vec3(1.,.86,.62)*lamp;');
  };
  return m;
}
function sandMaterial(albero, r, ex, hi) {
  const m = mate({ color: new THREE.Color(albero).lerp(new THREE.Color('#a8957a'), 0.62), roughness: 0.97 }), cv = document.createElement('canvas'); cv.width = cv.height = hi ? 2048 : 1024; const cx = cv.getContext('2d'); cx.fillStyle = '#808080'; cx.fillRect(0, 0, cv.width, cv.width);
  const tr = new THREE.CanvasTexture(cv); tr.anisotropy = 4; traeMuros(hi && !LIG.on); traeArena(sandTex(1024), LIG.on ? 512 : 1024); const U = { st: { value: sandTex(1024) }, hu: { value: pisadasTex() }, nt: { value: noiseTex() }, tr: { value: tr }, R: { value: r }, ex: { value: ex }, wet: { value: 0 } }; m.userData = { U, cx, cv, tr, r: r + 1 };
  m.onBeforeCompile = (s) => { luzCielo(s);
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D st,nt,tr,hu; uniform float R,ex; vec3 sN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p=vW.xz; float d=length(vViewPosition); vec4 a=texture2D(st,p*.42), n=texture2D(nt,p*.021);
        #ifdef LIGERO
          vec4 b=texture2D(st,p.yx*.117+.3), c=a, n2=n.gbra, H=texture2D(hu,p*.1667+(n.rg-.5)*.12);
        #else
          vec4 b=texture2D(st,p.yx*.117+.3), c=texture2D(st,p*1.7), n2=texture2D(nt,p*.09), H=mix(texture2D(hu,p*.1667),texture2D(hu,mat2(.45,.89,-.89,.45)*p*.139+.37),smoothstep(.42,.58,n.g));
        #endif
        vec2 tuv=vec2(p.x/ex,p.y)/(2.*(R+1.))+.5; float t0=texture2D(tr,tuv).r, e=1./1400.; vec2 tg=vec2(texture2D(tr,tuv+vec2(e,0.)).r-t0,texture2D(tr,tuv+vec2(0.,e)).r-t0);
        float h=a.a*.55+b.a*.25+c.a*.2; diffuseColor.rgb*=.62+.62*h; { float hum=smoothstep(.42,.72,n2.r*.6+n.g*.4); diffuseColor.rgb*=mix(vec3(1.1,1.08,1.06),vec3(.8,.76,.71),hum*.75); diffuseColor.rgb*=.9+.2*n.r+.12*(n2.g-.5); } float pisa=(.22+.55*smoothstep(.3,.6,n.b))*(1.-.75*smoothstep(R-2.2,R-.4,length(vec2(p.x/ex,p.y)))), hoyo=H.b*pisa; diffuseColor.rgb*=(1.-.5*hoyo)*(1.+.22*(H.a-.5)*pisa); diffuseColor.rgb*=mix(1.,clamp(t0*2.,.45,1.25),.85); { float q=length(vec2(p.x/ex,p.y)), l=min(abs(q-(R-7.)),abs(q-(R-10.))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.78,.73),smoothstep(.075,.05,l)*clamp(.35+h*.7,0.,.82)*(1.-.75*smoothstep(.1,.5,hoyo))); } // las dos rayas del tercio de varas

        float rr=length(vec2(p.x/ex,p.y)); float w=max(.055+.02*n2.b,fwidth(rr)*.9); float l=smoothstep(w,w*.55,abs(rr-(R-7.)))+smoothstep(w,w*.55,abs(rr-(R-10.))); l*=(1.-.8*smoothstep(.08,.4,hoyo))*smoothstep(.2,.45,a.a+n2.b*.4)*(t0>.55||t0<.45?.35:1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.83,.77),clamp(l,0.,1.)*.8);
        diffuseColor.rgb*=1.-.35*smoothstep(R-1.2,R,rr);
        vec3 na=a.xyz*2.-1., nb=b.xyz*2.-1., nc=c.xyz*2.-1.; vec2 g=na.xy*.75+nb.yx*.6+nc.xy*.45*smoothstep(14.,2.,d)-tg*3.5+(H.xy*2.-1.)*1.5*pisa; g*=mix(1.,.45,smoothstep(12.,60.,d)); sN=normalize(vec3(g.x,1.,g.y));`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(sN,0.)).xyz);');
  };
  return m;
}

// ---------- Público ----------
let GENTE = null; export const setPublico = (g) => { GENTE = g; };
// Una persona sentada (ocho tipos × dos niveles de detalle) con dos posturas más: palmas y brazo en alto con pañuelo
function personGeo(k) { const o = GENTE[k], g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'color', 'uv']) g.setAttribute(n, o.attributes[n]); g.setAttribute('palm', o.morphAttributes.position[0]); g.setAttribute('alto', o.morphAttributes.position[1]); g.setIndex(o.index); return g; }
const CROWD = { uT: { value: 0 }, uEx: { value: 0 }, uPan: { value: 0 }, uClap: { value: 0 }, uOle: { value: 0 } };
function crowdMaterial() {
  const m = mate({ roughness: 0.82, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { luzCielo(s); Object.assign(s.uniforms, CROWD);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 color; attribute vec3 palm,alto; attribute vec4 inf; attribute vec3 cl; uniform float uT,uEx,uPan,uClap,uOle; varying vec3 vC;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float part=color.a*8., ph=inf.x*6.283, lado=uv.x*2.-1., br=abs(lado); bool pano=part>4.5&&part<5.5; if(pano) br=0.;
      float cp=smoothstep(inf.y*.9,inf.y*.9+.1,uClap), pn=smoothstep(inf.y*.9,inf.y*.9+.1,uPan), up=smoothstep(inf.y*.8,inf.y*.8+.2,uOle); cp*=1.-pn;
      transformed+=palm*max(cp,up*.8*(1.-pn))+alto*max(pn,up*step(.62,inf.x)*(1.-cp));
      transformed.x+=sign(lado)*br*(cp*.085*abs(sin(uT*(8.5+inf.y*3.)+ph))+up*.1); transformed.y+=br*up*.22;
      float w=uT*(8.+inf.y*4.)+ph; if(pano){ transformed.x+=pn*(sin(w)*.11+sin(w-uv.y*2.2)*.07*uv.y); transformed.z+=pn*cos(w-uv.y*3.)*.05*uv.y; transformed.y+=pn*abs(cos(w))*.05; if(pn<.05) transformed=vec3(0.); } else { transformed.x+=pn*sin(w)*.11*smoothstep(.62,1.05,transformed.y)*step(.2,lado); }
      float alt=max(position.y,0.); transformed.x+=sin(uT*(.5+inf.y*.6)+ph)*.022*alt; transformed.z+=(sin(uT*.37+ph*2.)*.03+inf.x*.05*uEx+up*.07)*alt; transformed.y+=up*.13*step(-.02,position.y)*smoothstep(-.1,.5,position.y);
      if(position.y>.52&&br<.1&&!pano){ float g=sin(uT*.23+ph*3.)*.35*step(.4,inf.z), c=cos(g), n=sin(g); vec2 q=transformed.xz-vec2(0.,.06); transformed.xz=vec2(c*q.x+n*q.y,-n*q.x+c*q.y)+vec2(0.,.06); }
      vec3 bc=color.rgb*color.rgb; float lm=dot(bc,vec3(.3,.59,.11));
      vC=part<.5?mix(cl*clamp(lm*5.+.42,.5,1.15),bc,inf.w):part<1.5?bc*mix(vec3(.62,.55,.5),vec3(.95,.86,.8),inf.z):part<2.5?mix(bc,bc*vec3(2.,1.5,1.1),step(.75,inf.x)*inf.y):part<3.5?mix(bc,cl.zyx*lm*2.4+.02,step(.45,inf.x)*.8):part>4.5&&part<5.5?vec3(.9):bc; vC=(vC*.97+vec3(.01,.009,.008))*mix(.5,1.,smoothstep(-.25,.35,position.y));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=length(vNormal)<1e-3||!(dot(vNormal,vNormal)<9.)?normalize(vViewPosition):normalize(vNormal); if(dot(normal,vViewPosition)<0.) normal=normalize(normal+normalize(vViewPosition)*.3); vec3 nonPerturbedNormal=normal;'); };
  return m;
}
const PAL = { mixto: ['#e4e1da', '#d6dee8', '#9fb7cf', '#52749c', '#a34a48', '#c9b38a', '#6b8a70', '#d8b9bf', '#565b66', '#dccb84', '#c07a5e', '#b9c4cc', '#8fa9c4', '#39424f', '#6e3034'], sevilla: ['#e8e4dc', '#dcd6c6', '#bccbda', '#4a5f80', '#565861', '#d2bf9a', '#a85552', '#e2c8c4', '#94abc4', '#c8b48e', '#2f3a4c'], pamplona: ['#f4f3ef', '#f1efea', '#eeece6', '#f6f5f2', '#e8e5de', '#c4202a'] };

const PI_ = Math.PI;
export function buildPlaza(d, q, rend) {
  const root = new THREE.Group(), r = d.r, ex = d.ex, b = new Builder(ex), rnd = rng(hash(d.id)), F = (f) => d.feats.includes(f), wall = col(d.wall).clone().offsetHSL(0, d.wk === 1 ? -0.14 : -0.04, 0), trim = col(d.trim), bar = shade(col(d.barrera).clone().offsetHSL(0, -0.08, 0), 0.5), fr = col(d.franja), door = shade(d.puerta, 0.46), seat = col(d.seat), CA = 2.1, seg = 160;
  // Barrera con estribo y burladeros
  const doors = [[Math.PI, 3.4, 'toriles'], [0, 4, 'cuadrillas'], [Math.PI * 0.5, 3.6, 'arrastre']], isDoor = (a) => doors.find(([o, w]) => abs(Math.atan2(sin(a - o), cos(a - o))) * r < w / 2);
  for (let i = 0; i < seg; i++) { const a = i / seg * TAU, c = (i + 1) / seg * TAU, D = isDoor((a + c) / 2); if (D && D[2] !== 'cuadrillas') continue; const cl = D ? shade(door, 1.35) : bar; const Q = (r1, y1, r2, y2, cc, k) => b.quad(b.at(c, r1, y1), b.at(a, r1, y1), b.at(a, r2, y2), b.at(c, r2, y2), cc, k); Q(r, 0, r, 1.18, cl, 3); if (!D) { Q(r - 0.02, 0.98, r - 0.02, 1.1, fr, 0); Q(r - 0.2, 0.3, r - 0.2, 0.42, fr, 3); Q(r - 0.2, 0.42, r, 0.42, fr, 3); } Q(r, 1.18, r + 0.14, 1.18, D ? cl : fr, 3); b.quad(b.at(a, r + 0.14, 0), b.at(c, r + 0.14, 0), b.at(c, r + 0.14, 1.18), b.at(a, r + 0.14, 1.18), shade(cl, 0.7), 3); }
  // Toriles y arrastre: dos hojas que se abren de verdad y el hueco oscuro que hay detrás
  for (const [A, , nom] of doors) {
    if (nom === 'cuadrillas') continue; let w = 0; for (let i = 0; i < seg; i++) { const m = (i + 0.5) / seg * TAU; if (isDoor(m)?.[2] === nom) for (const q of [i, i + 1]) w = Math.max(w, abs(Math.sin(q / seg * TAU - A)) * r); }
    const tor = nom === 'toriles', anc = tor ? w * ex : w, hz = -Math.sqrt(Math.max(0, r * r - w * w)) * (tor ? 1 : ex), P = new THREE.Group(); P.rotation.y = A - PI_; root.add(P);
    const T = root.userData[tor ? 'toril' : 'arrastre'] = [1, -1].map((s) => { const g = new THREE.Group(), c = new Builder(1); c.box(-s * anc / 2, 0.6, 0, anc - 0.03, 1.16, 0.09, 0, shade(door, 1.35), 3); for (const y of [0.25, 0.95]) c.box(-s * anc / 2, y, 0.055, anc - 0.12, 0.1, 0.03, 0, shade(door, 0.8), 3); const m = new THREE.Mesh(c.geo(), archMaterial()); m.castShadow = true; g.add(m); g.position.set(s * anc, 0, hz); P.add(g); return g; }); T.gira = (k) => { T[0].rotation.y = k * 1.75; T[1].rotation.y = -k * 1.75; }; T.x = -hz; T.w = anc;
    const f = (r + CA - 0.03) * (tor ? 1 : ex), W = tor ? 2.7 : 3.5, H = tor ? 2.1 : 2.5, X = (o, d) => [sin(A) * (f - d) - cos(A) * o, cos(A) * (f - d) + sin(A) * o], bx = (o, y, d, sx, sy, sz, c) => { const [x, z] = X(o, d); b.box(x, y, z, sx, sy, sz, A, c, 0); }; bx(0, H / 2, 0, W, H, 0.05, '#0b0706'); for (const s of [1, -1]) bx(s * (W / 2 + 0.1), H / 2 + 0.05, 0.03, 0.2, H + 0.1, 0.14, trim); bx(0, H + 0.1, 0.03, W + 0.4, 0.2, 0.14, trim);
  }
  for (const a of BURLADEROS) { const [x, , z] = b.at(a, r - BSEP, 0), rot = Math.atan2(x, z); b.box(x, 0.68, z, 2.1, 1.36, 0.1, rot, bar, 3); b.box(x - sin(rot) * 0.06, 1.12, z - cos(rot) * 0.06, 2.1, 0.12, 0.02, rot, fr, 0); }
  b.band(r + CA, 0, r + CA, 1.75, shade(wall, 0.92), d.wk, seg, 0, TAU, true); b.band(r + CA, 1.75, r + CA + 0.25, 1.75, trim, 0, seg, 0, TAU, true);
  // Barandilla de contrabarrera
  b.band(r + CA + 0.02, 1.75, r + CA + 0.02, 1.92, bar, 3, seg, 0, TAU, true);
  // Tendidos
  const steep = F('embudo') ? 0.52 : 0.44, dp = 0.72, seats = []; let R = r + CA + 0.25, y = 1.35; const aisles = 16, isAisle = (a) => { const u = a / TAU * aisles; return abs(u - Math.round(u)) * TAU / aisles * R < 0.55; }, palco = Math.PI * 0.5;
  for (let j = 0; j < d.rows; j++) { const cl = j % 2 ? seat : shade(seat, 0.93); b.band(R, y, R, y + steep, shade(cl, 0.8), 5, seg, 0, TAU, true); b.band(R, y + steep, R + dp, y + steep, cl, 5, seg, 0, TAU, true); y += steep; const n = Math.floor(TAU * (R + 0.35) * ((1 + ex) / 2) / 0.56); for (let i = 0; i < n; i++) { const a = i / n * TAU; if (!isAisle(a)) seats.push([a, R + 0.42, y, j]); } R += dp; if (j === (d.rows >> 1) && d.rows > 15) { b.band(R, y, R + 1.1, y, shade(seat, 0.7), 5, seg, 0, TAU, true); b.band(R + 1.1, y, R + 1.1, y + 0.9, trim, 0, seg, 0, TAU, true); R += 1.1; y += 0.5; } }
  for (let i = 0; i < aisles; i++) { const a = i / aisles * TAU; let RR = r + CA + 0.25, yy = 1.35; for (let j = 0; j < Math.min(d.rows, 12); j++) { yy += steep; const [x, , z] = b.at(a, RR + 0.2, 0); b.box(x, yy + 0.06, z, 0.9, 0.12, 0.34, a, shade(trim, 0.85), 5); RR += dp; } if (d.rows > 8) { const [x, , z] = b.at(a + 0.1, r + CA + 0.25 + dp * 7.4, 0); b.box(x, 1.35 + steep * 8 + 0.35, z, 1.5, 1.7, 1, a + 0.1, shade(wall, 0.8), d.wk); b.box(x - sin(a + 0.1) * 0.52, 1.35 + steep * 8 + 0.25, z - cos(a + 0.1) * 0.52, 1.1, 1.5, 0.05, a + 0.1, '#17110d', 0); } }
  // Galerías cubiertas
  let top = y;
  for (let g = 0; g < d.gradas; g++) {
    const H = 3.5, back = R + 3.4; b.band(R, top, R, top + 1.0, wall, d.wk, seg, 0, TAU, true); b.band(R, top + 1, back, top + 1.9, shade(wall, 0.6), 5, seg, 0, TAU, true); b.band(back, top + 1, back, top + H + 0.6, shade(wall, 0.72), d.wk, seg, 0, TAU, true); b.band(R, top + H + 0.6, back, top + H + 0.6, shade(wall, 0.5), 3, seg);
    if (F('columnas-marmol')) { for (let i = 0; i < d.bays; i++) { const [x, , z] = b.at(i / d.bays * TAU, R + 0.12, 0); b.cyl(x, top + 1, top + 2.55, z, 0.13, 0.11, '#e9e4da', 0, 8); } }
    b.arcade(R, top + 1, top + H + 0.6, d.bays, d.arco, wall, trim, d.wk, 0.5, F('columnas-marmol') ? 0.9 : 0.76); const n = Math.floor(TAU * (R + 1.2) / 0.62); for (const row of [0, 1]) for (let i = 0; i < n; i++) seats.push([i / n * TAU, R + 0.9 + row * 0.9, top + 1.25 + row * 0.35, 40 + g]);
    top += H + 0.6; }
  const outer = R + (d.gradas ? 3.5 : 0.6);
  if (d.gradas) { b.band(R - 0.55, top + 0.12, outer + 0.5, top + 1.9, d.roof, 2, seg, 0, TAU, true); b.band(R - 0.55, top - 0.02, R - 0.55, top + 0.12, trim, 0, seg, 0, TAU, true); b.band(outer + 0.5, top + 1.9, outer + 1.6, top + 0.6, d.roof, 2, seg, 0, TAU, true); }
  else if (!F('romano')) { b.band(outer, y, outer, y + 1.2, wall, d.wk, seg, 0, TAU, true); b.band(outer, y + 1.2, outer + 0.4, y + 1.2, trim, 0, seg, 0, TAU, true); top = y + 1.2; }
  if (F('romano')) { b.arcade(outer, y - 0.5, y + 4.6, 60, 'medio', wall, trim, 4, 1.8, 0.5); b.band(outer, y + 4.6, outer + 2, y + 4.6, shade(wall, 0.95), 4, seg, 0, TAU, true); for (let i = 0; i < 60; i++) if (rnd() < 0.8) { const [x, , z] = b.at((i + 0.5) / 60 * TAU, outer + 0.8, 0); b.box(x, y + 5.0, z, 2.2, 0.5 + rnd() * 1.1, 1.3, (i + 0.5) / 60 * TAU, shade(wall, 0.85 + rnd() * 0.2), 4); } top = y + 5; }
  // Fachada exterior
  const fh = top; for (let l = 0; l < 2; l++) b.arcade(outer + 1.6, fh * l / 2, fh * (l + 1) / 2, Math.max(24, d.bays >> 1), d.arco, wall, trim, d.wk, 0.5, 0.55, true); b.band(outer + 1.0, 0, outer + 1.0, fh, shade(wall, 0.35), 0, 80);
  // Palco presidencial
  { const [x, , z] = b.at(palco, R - 0.1, 0), rot = Math.atan2(x, z), bx = (o) => [x + cos(rot) * o, z - sin(rot) * o], yb = y, w = F('palco-principe') ? 8 : 6; b.box(x, yb + 0.6, z, w, 1.2, 1.4, rot, trim, 0); b.box(x - sin(rot) * 0.72, yb + 0.55, z - cos(rot) * 0.72, w - 0.4, 0.9, 0.05, rot, '#8d1420', 0); for (const o of [-w / 2 + 0.3, -w / 6, w / 6, w / 2 - 0.3]) { const [px, pz] = bx(o); b.cyl(px - sin(rot) * 0.4, yb + 1.2, yb + 3.9, pz - cos(rot) * 0.4, 0.14, 0.12, '#ece7dc', 0); } b.box(x, yb + 4.15, z, w + 0.5, 0.5, 1.7, rot, trim, 0);
    root.userData.presi = { x, z, rot, y: yb, w };
    if (F('palco-principe')) { for (let i = 0; i < 6; i++) b.box(x, yb + 4.5 + i * 0.28, z, (w - 1) * (1 - i / 6.5), 0.3, 1.2, rot, i % 2 ? '#e0a63a' : '#f3ede0', 0); b.dome(x, yb + 6.1, z, 0.6, '#d9a441'); } else b.box(x, yb + 4.7, z, w * 0.5, 0.7, 1, rot, wall, d.wk); }
  // Rasgos propios
  if (F('torres-mudejar')) for (const a of [palco - 0.42, palco + 0.42, palco + Math.PI - 0.35, palco + Math.PI + 0.35, 0.3, -0.3]) { const [x, , z] = b.at(a, outer + 0.6, 0); b.box(x, top / 2 + 2.6, z, 4.2, top + 5.2, 4.2, a, wall, 1); for (let i = 0; i < 3; i++) b.box(x, top + 1.2 + i * 1.5, z, 4.35, 0.22, 4.35, a, trim, 0); b.box(x, top + 5.35, z, 4.9, 0.3, 4.9, a, trim, 0); b.cyl(x, top + 5.5, top + 8.4, z, 3.1, 0.05, d.roof, 2, 4); }
  if (F('reloj')) { const [x, , z] = b.at(palco, R + 0.2, 0); const t = canvasTex(256, 256, (c) => { c.fillStyle = '#efe7d2'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = '#1a1512'; c.lineWidth = 8; c.stroke(); for (let i = 0; i < 12; i++) { c.save(); c.translate(128, 128); c.rotate(i / 12 * TAU); c.fillStyle = '#1a1512'; c.fillRect(-4, -112, 8, 20); c.restore(); } c.lineWidth = 9; c.beginPath(); c.moveTo(128, 128); c.lineTo(182, 160); c.moveTo(128, 128); c.lineTo(128, 40); c.stroke(); }); const m = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); m.position.set(x - 1.2, top + 1.6, z); m.lookAt(0, top, 0); root.add(m); }
  if (F('torres-medievales')) for (const a of [0.9, 2.6, 5.2]) { const [x, , z] = b.at(a, outer + 1, 0); b.box(x, top / 2 + 3.5, z, 5, top + 7, 5, a, shade(wall, 0.95), 4); for (let i = -1; i <= 1; i++) b.box(x + cos(a) * i * 1.8, top + 7.4, z - sin(a) * i * 1.8, 0.9, 0.9, 5, a, wall, 4); }
  if (F('giralda')) { const x = 95 * sin(2.45), z = 95 * cos(2.45); b.box(x, 26, z, 10, 52, 10, 0.4, '#c78f5c', 1); for (const h of [14, 26, 38]) b.box(x, h, z, 10.4, 0.8, 10.4, 0.4, '#ecd9b4', 0); b.box(x, 55, z, 8, 7, 8, 0.4, '#e2c48d', 0); b.box(x, 61, z, 6, 6, 6, 0.4, '#d8b57c', 0); b.cyl(x, 64, 69, z, 2.6, 1.8, '#e2c48d', 0); b.dome(x, 69, z, 1.9, '#9a7a4c'); b.cyl(x, 71, 75, z, 0.4, 0.1, '#7d8f78', 0); }
  const flags = []; if (F('banderas') || F('penas')) for (let i = 0; i < 24; i++) { const [x, , z] = b.at((i + 0.5) / 24 * TAU, R - 0.3, 0); b.cyl(x, top, top + 4.4, z, 0.04, 0.03, '#d8d4ca', 0, 5); flags.push([x, top + 3.7, z]); }
  // Ciudad y entorno
  const H = (a, d0, sx, h, sz, c, k = 0) => b.box(sin(a) * d0, h / 2, cos(a) * d0, sx, h, sz, a, c, k); const urban = F('dehesa') ? 26 : 90; for (let i = 0; i < urban; i++) { const a = rnd() * TAU, D = outer + 26 + rnd() * 70; if (F('giralda') && abs(a - 2.45) < 0.2) continue; if (F('mar') && a > 3.6 && a < 5.4) continue; H(a, D, 9 + rnd() * 16, 8 + rnd() * (['ventas', 'mexico', 'bilbao', 'valencia'].includes(d.id) ? 24 : 11), 10, new THREE.Color(d.pais === 'Perú' ? '#c9b094' : '#d9cbb4').offsetHSL((rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.15, (rnd() - 0.5) * 0.18), 0); }
  const arch = archMaterial(), am = new THREE.Mesh(b.geo(), arch); am.castShadow = am.receiveShadow = true; root.add(am);
  const hill = (a0, D, w, h, c, snow) => { const g = new THREE.PlaneGeometry(w, h, 90, 10), p = g.attributes.position, rr = rng(hash(d.id + h)), f = Array.from({ length: 8 }, () => [rr() * 6, rr() * 6.28]), C = [], c1 = col(c), c2 = col(snow || c); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, t = p.getY(i) / h + 0.5; let e = Math.pow(cos(x * Math.PI), 0.8); let n = 0; f.forEach(([k, o], q) => { n += sin(x * (4 + k * (q + 1)) + o) / (q + 2); }); const hh = h * e * (0.72 + n * 0.16); p.setY(i, t * hh - 2); p.setZ(i, -t * 30); const m = snow ? THREE.MathUtils.smoothstep(t * hh / h, 0.38, 0.5) : t * 0.2; const cc = c1.clone().lerp(c2, m); C.push(cc.r, cc.g, cc.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.set(sin(a0) * D, 0, cos(a0) * D); m.lookAt(0, 0, 0); root.add(m); };
  if (F('monte')) hill(2.7, 260, 460, 74, '#4a5d3c'); if (F('sierra')) hill(2.9, 380, 900, 118, '#6b7488', '#f1f4f8'); if (F('cerro-sancristobal')) { hill(2.8, 230, 340, 96, '#a58c70'); } if (F('dehesa')) hill(3, 420, 1200, 34, '#7d8450');
  if (F('mar')) { const s = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshStandardMaterial({ color: '#1f5f7d', roughness: 0.22, metalness: 0.1 })); s.rotation.x = -Math.PI / 2; s.position.set(sin(4.5) * 780, -1, cos(4.5) * 780); root.add(s); }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshLambertMaterial({ color: F('dehesa') ? '#8c8a55' : '#a89c88' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1.5; root.add(ground);
  if (F('palmeras')) { const lg = new THREE.PlaneGeometry(0.7, 4.2, 1, 6); lg.translate(0, 2.1, 0); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 4.2; p.setZ(i, t * 2.9); p.setY(i, sin(t * 2.4) * 1.5 - t * 0.6); p.setX(i, p.getX(i) * sin(t * 2.9 + 0.2)); } lg.computeVertexNormals(); } const N = 14, lf = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ color: '#4e6b2f', side: 2, roughness: 0.8 }), N * 14), tk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 1, 7), new THREE.MeshStandardMaterial({ color: '#7d6448', roughness: 1 }), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); for (let i = 0; i < N; i++) { const a = (i + 0.3) / N * TAU, h = top + 5 + rnd() * 4, x = sin(a) * (outer + 8) * ex, z = cos(a) * (outer + 8); M.compose(new THREE.Vector3(x, h / 2, z), Q.identity(), new THREE.Vector3(1, h, 1)); tk.setMatrixAt(i, M); for (let j = 0; j < 14; j++) { Q.setFromEuler(new THREE.Euler(-0.5 + (j % 3) * 0.35, j / 14 * TAU, 0, 'YXZ')); M.compose(new THREE.Vector3(x, h - 0.2, z), Q, new THREE.Vector3(1, 1, 1)); lf.setMatrixAt(i * 14 + j, M); } } root.add(lf, tk); }
  // Cubierta
  if (F('cubierta')) { const g = new THREE.LatheGeometry([[r * 0.35, top + 11], [r * 0.8, top + 9.3], [R, top + 6.2], [outer + 1.5, top + 3.4]].map(([a, h]) => new THREE.Vector2(a, h)), 96); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#f3efe4', side: 2, roughness: 0.8, transparent: true, opacity: 0.94, emissive: '#e9e2d0', emissiveIntensity: 0.28 })); m.scale.x = ex; root.add(m); root.userData.roof = m; const cp = new THREE.Mesh(new THREE.CircleGeometry(r * 0.36, 48), new THREE.MeshBasicMaterial({ color: '#fffaf0', side: 2 })); cp.rotation.x = Math.PI / 2; cp.position.y = top + 11; root.add(cp); const tb = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), new THREE.MeshStandardMaterial({ color: '#7d8288', metalness: 0.7, roughness: 0.4 }), 36), M = new THREE.Matrix4(); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, A = new THREE.Vector3(...b.at(a, r * 0.36, top + 10.8)), B = new THREE.Vector3(...b.at(a, outer + 1, top + 3.2)), D = B.clone().sub(A), L = D.length(); M.compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, L, 1)); tb.setMatrixAt(i, M); } root.add(tb); }
  // Focos
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.5, 0.25), new THREE.MeshBasicMaterial({ color: '#fff3d6' }), 48); { const M = new THREE.Object3D(); for (let i = 0; i < 48; i++) { const g = Math.floor(i / 6), a = (g + 0.5) / 8 * TAU + (i % 6 - 2.5) * 0.024; const p = b.at(a, R - 0.8, top + 2.4 + (i % 2) * 0.6); M.position.set(...p); M.lookAt(0, 0, 0); M.updateMatrix(); lamps.setMatrixAt(i, M.matrix); } } root.add(lamps); root.userData.lamps = lamps;
  if (flags.length) { const g = new THREE.PlaneGeometry(1.7, 1.05, 10, 4); g.translate(0.85, 0, 0); const cols = { Francia: ['#1f3f8f', '#f2f0ea', '#c4202a'], México: ['#0f6b45', '#f2f0ea', '#c4202a'], Perú: ['#c4202a', '#f2f0ea', '#c4202a'] }[d.pais] || ['#b3151f', '#f0b91d', '#b3151f']; const t = canvasTex(64, 64, (c) => { if (d.pais === 'España') { c.fillStyle = cols[0]; c.fillRect(0, 0, 64, 64); c.fillStyle = cols[1]; c.fillRect(0, 16, 64, 32); } else cols.forEach((q2, i) => { c.fillStyle = q2; c.fillRect(i * 21.4, 0, 22, 64); }); }); const m = new THREE.MeshStandardMaterial({ map: t, side: 2, roughness: 0.8 }); m.onBeforeCompile = (s) => { s.uniforms.uT = CROWD.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat q=uT*4.+instanceMatrix[3].x; transformed.z+=sin(position.x*3.2-q)*.16*position.x; transformed.y+=sin(position.x*2.-q*.7)*.05*position.x;'); }; const im = new THREE.InstancedMesh(g, m, flags.length), M = new THREE.Matrix4(); flags.forEach((f, i) => { M.makeRotationY(0.6 + rnd() * 0.2); M.setPosition(...f); im.setMatrixAt(i, M); }); im.castShadow = true; root.add(im); }
  // Arena
  const sand = sandMaterial(d.albero, r, ex, q.level >= 2), sg = new THREE.CircleGeometry(r + CA, 96); const sm = new THREE.Mesh(sg, sand); sm.rotation.x = -Math.PI / 2; sm.scale.set(ex, 1, 1); sm.receiveShadow = true; root.add(sm);
  // Público
  const pal = PAL[d.publico] || PAL.mixto, fill = q.crowd, S = [], Nr = [], Lj = []; for (const s of seats) { if (rnd() > (s[3] >= 40 ? 0.7 : 0.95) * fill) continue; (s[3] < q.near ? Nr : s[3] < q.medio ? S : Lj).push(s); }
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU; if (!isDoor(a)) Nr.push([a, r + 1.55, 0.62, -1]); }
  const cm = crowdMaterial(), mk = (list, k) => {
    if (!list.length) return; const g = personGeo(k), im = new THREE.InstancedMesh(g, cm, list.length), inf = new Float32Array(list.length * 4), cl = new Float32Array(list.length * 3), M = new THREE.Object3D(), c = new THREE.Color(), traje = /[057]$/.test(k), pam = d.publico === 'pamplona';
    list.forEach(([a, rr, yy], i) => { M.position.set(...b.at(a + (rnd() - 0.5) * 0.004, rr - 0.1, yy + 0.01)); M.rotation.set(0, Math.atan2(-M.position.x, -M.position.z) + (rnd() - 0.5) * 0.45, 0); M.scale.setScalar(0.9 + rnd() * 0.12); M.updateMatrix(); im.setMatrixAt(i, M.matrix); inf.set([rnd(), rnd(), rnd(), traje && !pam && rnd() < 0.5 ? 1 : 0], i * 4); c.set(pal[(rnd() * pal.length) | 0]).offsetHSL((rnd() - 0.5) * 0.03, -0.12, (rnd() - 0.5) * 0.12); c.multiplyScalar(0.8); cl.set([c.r, c.g, c.b], i * 3); });
    g.setAttribute('inf', new THREE.InstancedBufferAttribute(inf, 4)); g.setAttribute('cl', new THREE.InstancedBufferAttribute(cl, 3)); im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere.radius += 1.2; im.userData.publico = 1; root.add(im); };
  const NS = 8, sect = (L, niv) => { const c = Array.from({ length: NS * 8 }, () => []); for (const x of L) c[(Math.floor((((x[0] % TAU) + TAU) % TAU) / TAU * NS) % NS) * 8 + ((rnd() * 8) | 0)].push(x); c.forEach((l, i) => mk(l, niv + (i % 8))); }; // por sectores, para no dibujar lo que queda fuera de cámara
  sect(Nr, 'c'); sect(S, 'l');
  if (Lj.length) { const gm = materialGentio(rend, Array.from({ length: 8 }, (_, i) => personGeo('c' + i)), CROWD, luzCielo, mate), c = Array.from({ length: 12 }, () => []), t = new THREE.Color(), pam = d.publico === 'pamplona'; for (const x of Lj) c[Math.floor((((x[0] % TAU) + TAU) % TAU) / TAU * 12) % 12].push(x);
    for (const l of c) if (l.length) root.add(sector(l.map(([a, rr, yy]) => b.at(a + (rnd() - 0.5) * 0.004, rr - 0.1, yy + 0.01)), gm, () => { t.set(pal[(rnd() * pal.length) | 0]).offsetHSL((rnd() - 0.5) * 0.03, -0.12, (rnd() - 0.5) * 0.12).multiplyScalar(0.8); return { v: (rnd() * 8) | 0, inf: [rnd(), rnd(), rnd(), 0], cl: [t.r, t.g, t.b] }; })); }
  { // la presidencia: tres personas en el palco y los pañuelos blancos que se asoman a la barandilla al conceder
    const p = root.userData.presi, c = new THREE.Color(), g = personGeo('c0'), im = new THREE.InstancedMesh(g, cm, 3), inf = new Float32Array(12), cl = new Float32Array(9), M = new THREE.Object3D(); for (let i = 0; i < 3; i++) { const o = (i - 1) * p.w * 0.31; M.position.set(p.x + cos(p.rot) * o + sin(p.rot) * 0.1, p.y + 1.12, p.z - sin(p.rot) * o + cos(p.rot) * 0.1); M.rotation.y = p.rot + Math.PI; M.updateMatrix(); im.setMatrixAt(i, M.matrix); inf.set([0.2 + i * 0.3, 1.2, 0.3, 0], i * 4); c.set(['#23262e', '#1b1c22', '#3a3f4a'][i]); cl.set([c.r, c.g, c.b], i * 3); } g.setAttribute('inf', new THREE.InstancedBufferAttribute(inf, 4)); g.setAttribute('cl', new THREE.InstancedBufferAttribute(cl, 3)); im.frustumCulled = false; root.add(im);
    const tela = new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.9, side: 2, emissive: '#8a8a88', emissiveIntensity: 0.6 }); p.pan = [0, 1, 2].map((i) => { const h = new THREE.PlaneGeometry(0.62, 0.6, 14, 10), P = h.attributes.position; for (let k = 0; k < P.count; k++) { const u = P.getX(k), v = 0.3 - P.getY(k); P.setXYZ(k, u * (1 - 0.12 * v), -v, -(0.03 + 0.03 * sin(u * 21 + i) * v * 1.6)); } h.computeVertexNormals(); const m = new THREE.Mesh(h, tela), o = [0, -1.15, 1.15][i]; m.position.set(p.x - sin(p.rot) * 0.77 + cos(p.rot) * o, p.y + 1.24, p.z - cos(p.rot) * 0.77 - sin(p.rot) * o); m.rotation.y = p.rot; m.scale.y = 0.001; m.visible = false; root.add(m); return m; }); }
  root.userData = { ...root.userData, sand, arch, r, ex, R, outer, top, palco, count: Nr.length + S.length + Lj.length, crowd: CROWD };
  return root;
}
// Huellas y surcos sobre la arena
export function stamp(root, x, z, size, dark, ang = 0, len = 1) { const { cx, cv, tr, r } = root.userData.sand.userData, k = cv.width / (2 * r); cx.save(); cx.translate((x / root.userData.ex) * k + cv.width / 2, cv.height / 2 - z * k); cx.rotate(ang); cx.fillStyle = dark ? 'rgba(70,70,70,.42)' : 'rgba(170,170,170,.35)'; cx.beginPath(); cx.ellipse(0, 0, Math.max(0.8, size * k), Math.max(0.8, size * k * len), 0, 0, 7); cx.fill(); cx.restore(); tr.userData.dirty = true; }
export function clearSand(root) { const { cx, cv, tr } = root.userData.sand.userData; cx.fillStyle = '#808080'; cx.fillRect(0, 0, cv.width, cv.width); tr.needsUpdate = true; }

// ---------- Cielo ----------
export const HORAS = {
  manana: { fa: 'manana', sun: [0.9, 0.62], sc: '#fff1da', si: 3.6, top: '#2f6fb8', hor: '#bcd6ea', cloud: 0.35, amb: 0.75, exp: 0.86, fog: '#cfdde6' },
  tarde: { fa: 'tarde', sun: [2.35, 0.72], sc: '#fff0db', si: 4.0, top: '#2867b0', hor: '#c6d8e4', cloud: 0.28, amb: 0.7, exp: 0.84, fog: '#d5dde0' },
  ocaso: { fa: 'ocaso', sun: [2.2, 0.42], sc: '#ffd2a0', si: 3.8, top: '#3f6399', hor: '#efc398', cloud: 0.5, amb: 0.7, exp: 0.95, fog: '#e6bd96' },
  nublado: { fa: 'nublado', sun: [2.3, 0.85], sc: '#eef0f2', si: 1.7, top: '#8796a5', hor: '#c3cbd1', cloud: 1, amb: 1.15, exp: 0.95, fog: '#bfc7cc' },
  noche: { sun: [2.5, 1.05], sc: '#fff0d4', si: 3.0, top: '#050912', hor: '#1a2234', cloud: 0.1, amb: 0.42, exp: 1.0, fog: '#0c111c', night: 1 },
  cubierta: { sun: [2.5, 1.2], sc: '#fff4e2', si: 2.5, top: '#6f8296', hor: '#c9d1d6', cloud: 0.7, amb: 1.0, exp: 0.95, fog: '#c9cfd2' },
};
// Hora del día según avanza la corrida: la tarde baja hacia el ocaso, la mañana sube y la noche no cambia
export function horaEn(hora, k = 0) {
  const a = HORAS[hora] || HORAS.tarde; if (!k || a.night || hora === 'cubierta') return a; const pf = a === HORAS.tarde, b = pf ? HORAS.ocaso : { ...a, sun: hora === 'manana' ? [1.5, 1.0] : [a.sun[0] - 0.12, a.sun[1] - 0.12] }, m = (x, y) => x + (y - x) * k, c = (x, y) => '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
  return { fa: a.fa, fb: pf ? 'ocaso' : null, fk: pf ? k : 0, sun: [m(a.sun[0], b.sun[0]), m(a.sun[1], b.sun[1])], sc: c(a.sc, b.sc), si: m(a.si, b.si), top: c(a.top, b.top), hor: c(a.hor, b.hor), cloud: m(a.cloud, b.cloud), amb: m(a.amb, b.amb), exp: m(a.exp, b.exp), fog: c(a.fog, b.fog) };
}
// Dos fotos de cielo (la de la hora y la de la siguiente) giradas y ajustadas para que su sol coincida con el de la plaza; sin foto, cielo calculado
export function skyDome(h, fino = false, foto = true) {
  const s = new THREE.Vector3(sin(h.sun[0]) * cos(h.sun[1]), sin(h.sun[1]), cos(h.sun[0]) * cos(h.sun[1])); const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: col(h.top) }, hor: { value: col(h.hor) }, sun: { value: s }, sc: { value: col(h.sc) }, cl: { value: h.cloud }, ng: { value: h.night || 0 }, nt: { value: noiseTex() }, uT: CROWD.uT, fa: { value: null }, fb: { value: null }, sa: { value: new THREE.Vector4() }, sb: { value: new THREE.Vector4() }, fk: { value: h.fk || 0 }, fh: { value: 0 }, fg: { value: h.fg || 1 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 top,hor,sun,sc; uniform float cl,ng,uT,fk,fh,fg; uniform sampler2D nt,fa,fb; uniform vec4 sa,sb;
      vec3 foto(sampler2D t,vec3 v,vec4 s){ float e=asin(clamp(v.y,0.,1.)), q=e<s.w?e*s.y/s.w:s.y+(e-s.w)*(1.5708-s.y)/(1.5708-s.w); float a=(atan(v.x,v.z)-s.z)/6.28318; vec3 c=textureLod(t,vec2(s.x-a,clamp(1.-q/1.5708,.002,.998)),0.).rgb; return c/(1.12-.72*c); }
      void main(){ vec3 v=normalize(d);
      if(fh>.999){ vec3 c=foto(fa,v,sa); if(fk>.01) c=mix(c,foto(fb,v,sb),fk); gl_FragColor=vec4(c*fg,1.); } else { float y=max(v.y,0.); vec3 c=mix(hor,top,pow(y,.48)); float a=max(dot(v,sun),0.); c+=sc*(pow(a,700.)*8.+pow(a,24.)*.22+pow(a,5.)*.12)*(1.-ng);
      if(v.y>.01){ vec2 p=v.xz/(v.y+.18)*.13+uT*.0006; float n=texture2D(nt,p).r*.55+texture2D(nt,p*2.7+.2).g*.3+texture2D(nt,p*7.).b*.15; float k=smoothstep(.62-cl*.3,.86-cl*.24,n)*smoothstep(.0,.16,v.y); float lit=texture2D(nt,p+sun.xz*.012).r-texture2D(nt,p).r; vec3 cc=mix(hor*1.05,vec3(1.)*mix(vec3(1.),sc,.5),clamp(.62-lit*4.,0.,1.))*(1.-ng*.93); c=mix(c,cc,k*.88); vec2 g0=v.xz/(v.y+.3)*260., g=floor(g0); float sr=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5), st=smoothstep(.9985,1.,sr)*.45*smoothstep(.32,.05,length(fract(g0)-.5)); c+=st*ng*(1.-k)*.8; }
      gl_FragColor=vec4(c,1.); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`.replace(/; #include/g, ';\n#include') });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = 60; /* tras lo opaco: solo se calcula el cielo que se ve */ mesh.userData.sun = s;
  if (foto && h.fa) { const U = m.uniforms, A = cielo(h.fa, fino), B = h.fk > 0.01 && cielo(h.fb, fino); Promise.all([A.lista, B && B.lista]).then(() => { if (!A.hay || (B && !B.hay)) return; U.fa.value = A.t; U.sa.value.set(...A.sol, h.sun[0], h.sun[1]); U.fb.value = (B || A).t; U.sb.value.set(...(B || A).sol, h.sun[0], h.sun[1]); U.fh.value = 1; }); }
  return mesh;
}
