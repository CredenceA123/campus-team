/* ==========================================================================
   World upgrades: foliage wind, real pond reflection, grass, particles, lamps
   ========================================================================== */
const rtWindTime = { value: 0 }, rtWindAmp = { value: 1 };
const rtLeafSunDir = { value: new T.Vector3(0, 1, 0) }, rtLeafSunPower = { value: 1 };
const rtLeafAmbient = { value: 1 };

/* ----------------------- wind + translucent foliage ----------------------- */
function rtPatchFoliage(material, isDepth) {
  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = function (s, renderer) {
    // Keep the v55 winter wrapper (snow on leaves) and any other earlier hooks.
    if (previousCompile) previousCompile.call(this, s, renderer);
    s.uniforms.rtWindTime = rtWindTime; s.uniforms.rtWindAmp = rtWindAmp;
    let head = 'uniform float rtWindTime;uniform float rtWindAmp;\n';
    if (!isDepth) {
      s.uniforms.rtLeafSunDir = rtLeafSunDir; s.uniforms.rtLeafSunPower = rtLeafSunPower; s.uniforms.rtLeafAmbient = rtLeafAmbient;
      head += 'varying vec3 vRtLeafW;uniform vec3 rtLeafSunDir;uniform float rtLeafSunPower,rtLeafAmbient;\n';
    }
    const worldChunk = isDepth ? '' : `
      vec4 rtwp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      rtwp=instanceMatrix*rtwp;
      #endif
      vRtLeafW=(modelMatrix*rtwp).xyz;`;
    s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 rta=instanceMatrix[3].xyz;
      #else
      vec3 rta=vec3(0.);
      #endif
      float rtph=rta.x*.33+rta.z*.27+position.y*1.7;
      float rtgust=.35+.65*pow(.5+.5*sin(rtWindTime*.42+rta.x*.055+rta.z*.035),2.);
      float rtfl=sin(rtWindTime*1.75+rtph)*.6+sin(rtWindTime*4.1+rtph*1.6+position.x*7.)*.25;
      transformed.x+=rtWindAmp*rtgust*rtfl*.030;
      transformed.z+=rtWindAmp*rtgust*cos(rtWindTime*1.3+rtph*.8)*.020;
      transformed.y+=rtWindAmp*rtgust*sin(rtWindTime*2.7+rtph)*.011;
      ${worldChunk}`);
    if (!isDepth) {
      s.fragmentShader = head + s.fragmentShader.replace('#include <opaque_fragment>', `
        {
          vec3 lv=normalize(cameraPosition-vRtLeafW);
          vec3 ln=normalize(inverseTransformDirection(normal,viewMatrix));
          float back=pow(clamp(dot(lv,rtLeafSunDir)*.5+.5,0.,1.),1.5)*max(dot(-ln,rtLeafSunDir)*.6+.25,0.);
          outgoingLight+=diffuseColor.rgb*vec3(1.,.72,.36)*back*rtLeafSunPower*.42;
          outgoingLight+=diffuseColor.rgb*vec3(.50,.53,.44)*rtLeafAmbient;
        }
        #include <opaque_fragment>`);
    }
  };
  material.customProgramCacheKey = () => 'rt-leaf-' + (isDepth ? 'depth' : 'surface');
  material.needsUpdate = true;
}
const rtLeafDepthMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leaves, alphaTest: .31, side: T.DoubleSide, alphaToCoverage: true });
rtPatchFoliage(leafMat, false);
rtPatchFoliage(rtLeafDepthMat, true);
scene.traverse(o => {
  if (o.isMesh && o.material === leafMat) {
    o.customDepthMaterial = rtLeafDepthMat;
    o.frustumCulled = false;
  }
});

/* ---------------------------- planar reflection --------------------------- */
const rtWaterU = {
  tReflection: { value: null }, uTime: { value: 0 }, uReflect: { value: 0 }, uNight: { value: 0 },
  uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunColor: { value: new T.Color(1, 1, 1) }, uSkyColor: { value: new T.Color(.5, .7, .9) },
  uDeepColor: { value: new T.Color(.018, .08, .09) }, uShallowColor: { value: new T.Color(.06, .31, .3) },
  uPondCenter: { value: new T.Vector2(pondX, pondZ) }, uTextureMatrix: { value: new T.Matrix4() }
};
const RT_WATER_VERT = `uniform mat4 uTextureMatrix;varying vec3 vWorld;varying vec4 vRefl;varying vec2 vUv;
void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWorld=wp.xyz;vRefl=uTextureMatrix*wp;gl_Position=projectionMatrix*viewMatrix*wp;}`;
const RT_WATER_FRAG = `varying vec3 vWorld;varying vec4 vRefl;varying vec2 vUv;
uniform sampler2D tReflection;uniform float uTime,uReflect,uNight;uniform vec3 uSunDir,uSunColor,uSkyColor,uDeepColor,uShallowColor;uniform vec2 uPondCenter;
float wh(vec2 p){
 float t=uTime;
 float h=sin(p.x*2.15+p.y*1.32+t*1.15)*.058+sin(p.x*4.8-p.y*3.25-t*1.8)*.028+sin(p.y*8.4+p.x*1.65+t*2.65)*.015;
 vec2 c=p-uPondCenter;float r=length(c);
 h+=sin(r*11.5-t*2.6)*exp(-r*.42)*.022+sin(c.x*6.1+t*.7)*exp(-abs(c.y)*.55)*.008;
 return h;
}
void main(){
 vec2 p=vWorld.xz/${siteScale};float e=.055;
 float h0=wh(p);vec2 g=vec2(wh(p+vec2(e,0.))-h0,wh(p+vec2(0.,e))-h0)/e;
 vec3 N=normalize(vec3(-g.x,1.,-g.y));
 vec3 V=normalize(cameraPosition-vWorld);
 float ndv=max(dot(N,V),0.);
 float F=.024+.976*pow(1.-ndv,5.);
 vec2 uv=vRefl.xy/max(vRefl.w,.0001);
 uv=clamp(uv+N.xz*vec2(.023,.034)*(.62+.38*uReflect),.003,.997);
 vec3 refl=mix(uSkyColor*(.65+.3*uNight),texture2D(tReflection,uv).rgb,uReflect);
 refl*=.82;
 vec3 body=mix(uDeepColor,uShallowColor,clamp(ndv*.8+.08,0.,1.));
 vec3 sd=normalize(uSunDir);
 body*=.68+.42*max(dot(N,sd),0.);
 vec3 R=reflect(-V,N);float spec=pow(max(dot(R,sd),0.),320.);
 vec3 col=mix(body,refl,clamp(F*1.05+.19,0.,.96));
 col+=uSunColor*spec*.8;
 float edge=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));
 float foam=smoothstep(.03,.0,edge)*(.55+.45*sin(uTime*2.2+p.x*13.+p.y*9.));
 col+=vec3(.22,.33,.3)*foam*.11;
 gl_FragColor=vec4(col,1.);
}`;
const rtWater = new T.Mesh(new T.PlaneGeometry(12.55, 12.55), new T.ShaderMaterial({ uniforms: rtWaterU, vertexShader: RT_WATER_VERT, fragmentShader: RT_WATER_FRAG, depthTest: true, depthWrite: true }));
rtWater.rotation.x = -Math.PI / 2;
rtWater.position.set(pondX, .219, pondZ);
rtWater.renderOrder = 3;
rtWater.name = 'RT · 实时倒影池';
land.add(rtWater);
// 田径场可选积水淹没效果：水面高度 y = -0.02，刚好与四周观众台顶（y = 0）平齐
const rtFloodGeo = new T.PlaneGeometry(103.3, 179, 1, 1);
const rtFloodMat = new T.ShaderMaterial({
  transparent: true, depthTest: true, depthWrite: false, side: T.DoubleSide,
  uniforms: {
    uTime: rtWaterU.uTime, uSunDir: rtWaterU.uSunDir, uSunColor: rtWaterU.uSunColor,
    uSkyColor: rtWaterU.uSkyColor, uNight: rtWaterU.uNight
  },
  vertexShader: `varying vec3 vWorld;varying vec2 vUv;
void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWorld=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader: `varying vec3 vWorld;varying vec2 vUv;
uniform float uTime,uNight;uniform vec3 uSunDir,uSunColor,uSkyColor;
float fwh(vec2 p){
 float t=uTime;
 return sin(p.x*1.15+p.y*.82+t*1.05)*.042+sin(p.x*2.65-p.y*1.95-t*1.55)*.022+sin(p.y*4.3+p.x*.95+t*2.1)*.012;
}
void main(){
 vec2 p=vWorld.xz/${siteScale};float e=.08;
 float h0=fwh(p);vec2 g=vec2(fwh(p+vec2(e,0.))-h0,fwh(p+vec2(0.,e))-h0)/e;
 vec3 N=normalize(vec3(-g.x,1.,-g.y));
 vec3 V=normalize(cameraPosition-vWorld);
 float ndv=max(dot(N,V),0.);
 float F=.06+.94*pow(1.-ndv,4.2);
 vec3 sd=normalize(uSunDir);
 vec3 R=reflect(-V,N);
 float spec=pow(max(dot(R,sd),0.),180.);
 vec3 deep=vec3(.04,.13,.16)*(1.-.65*uNight);
 vec3 refl=uSkyColor*(.72+.22*uNight);
 vec3 col=mix(deep,refl,clamp(F*.92+.24,0.,.92));
 col+=uSunColor*spec*.75;
 float ex=min(vUv.x,1.-vUv.x),ey=min(vUv.y,1.-vUv.y),edge=min(ex,ey);
 float foam=smoothstep(.022,.0,edge)*(.5+.5*sin(uTime*2.+p.x*1.9+p.y*1.7));
 col+=vec3(.78,.86,.9)*foam*.26*(1.-.6*uNight);
 float alpha=clamp(.66+.26*F+foam*.12,.58,.92);
 gl_FragColor=vec4(col,alpha);
}`
});
const rtFloodWater = new T.Mesh(rtFloodGeo, rtFloodMat);
rtFloodWater.rotation.x = -Math.PI / 2;
rtFloodWater.position.set(fx, -0.02, fz);
rtFloodWater.renderOrder = 4;
rtFloodWater.visible = false;
rtFloodWater.name = 'RT · 田径场积水';
land.add(rtFloodWater);
window.__stadiumFlooded = false;
window.setStadiumFlood = function (on) {
  const flag = !!on;
  window.__stadiumFlooded = flag;
  rtFloodWater.visible = flag;
  const btn = document.getElementById('floodBtn');
  if (btn) btn.setAttribute('aria-pressed', String(flag));
  if (typeof dirty !== 'undefined') dirty = true;
  if (typeof rtToast === 'function') rtToast(flag ? '已开启田径场积水淹没（水面与四周观众台平齐）' : '已排空田径场积水');
};
const floodBtnEl = document.getElementById('floodBtn');
if (floodBtnEl) floodBtnEl.addEventListener('click', e => { e.currentTarget.blur(); window.setStadiumFlood(!window.__stadiumFlooded); });
const rtOldPond = [];
land.traverse(o => { if (o.isMesh && o.material === pondSurface) rtOldPond.push(o); });

const rtTextureMatrix = new T.Matrix4();
const rtMirrorWorldPos = new T.Vector3(0, .219 * siteScale, 0);
const rtMirrorUp = new T.Vector3(0, 1, 0);
const rtMirrorTmp = { cam: new T.Vector3(), view: new T.Vector3(), look: new T.Vector3(), target: new T.Vector3(), rot: new T.Matrix4(), plane: new T.Plane(), clip: new T.Vector4(), q4: new T.Vector4() };
function rtUpdateMirrorCamera(camera) {
  camera.updateMatrixWorld();
  const tp = rtMirrorTmp;
  tp.cam.setFromMatrixPosition(camera.matrixWorld);
  tp.view.subVectors(rtMirrorWorldPos, tp.cam);
  if (tp.view.dot(rtMirrorUp) > 0) return false;
  tp.view.reflect(rtMirrorUp).negate().add(rtMirrorWorldPos);
  tp.rot.extractRotation(camera.matrixWorld);
  tp.look.set(0, 0, -1).applyMatrix4(tp.rot).add(tp.cam);
  tp.target.subVectors(rtMirrorWorldPos, tp.look).reflect(rtMirrorUp).negate().add(rtMirrorWorldPos);
  rtMirrorCam.position.copy(tp.view);
  rtMirrorCam.up.set(0, 1, 0).applyMatrix4(tp.rot).reflect(rtMirrorUp);
  rtMirrorCam.lookAt(tp.target);
  rtMirrorCam.near = camera.near; rtMirrorCam.far = camera.far; rtMirrorCam.fov = camera.fov; rtMirrorCam.aspect = camera.aspect;
  rtMirrorCam.updateProjectionMatrix();
  rtMirrorCam.updateMatrixWorld();
  rtMirrorCam.matrixWorldInverse.copy(rtMirrorCam.matrixWorld).invert();
  // oblique near plane keeps geometry below the pond surface out of the reflection
  tp.plane.setFromNormalAndCoplanarPoint(rtMirrorUp, rtMirrorWorldPos);
  tp.plane.applyMatrix4(rtMirrorCam.matrixWorldInverse);
  tp.clip.set(tp.plane.normal.x, tp.plane.normal.y, tp.plane.normal.z, tp.plane.constant);
  const pm = rtMirrorCam.projectionMatrix.elements;
  tp.q4.set((Math.sign(tp.clip.x) + pm[8]) / pm[0], (Math.sign(tp.clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
  tp.clip.multiplyScalar(2 / tp.clip.dot(tp.q4));
  pm[2] = tp.clip.x; pm[6] = tp.clip.y; pm[10] = tp.clip.z + 1 - .003; pm[14] = tp.clip.w;
  rtTextureMatrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
    .multiply(rtMirrorCam.projectionMatrix).multiply(rtMirrorCam.matrixWorldInverse);
  return true;
}
const rtFrustum = new T.Frustum(), rtCamCombined = new T.Matrix4();
const rtPondSphere = new T.Sphere(new T.Vector3(pondX * siteScale, .2 * siteScale, pondZ * siteScale), 9.5 * siteScale);
const rtPondCenter = new T.Vector3(pondX * siteScale, .25 * siteScale, pondZ * siteScale), rtPondProj = new T.Vector3();
const rtPondCorner = new T.Vector3();
function rtPondInView() {
  cam.updateMatrixWorld();
  rtState.pondArea = 0;
  // Broad reject first: the planar pass re-renders the whole campus on the CPU.
  if (!rtWater || cam.position.distanceTo(rtPondCenter) > 210 * siteScale) return false;
  rtCamCombined.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  rtFrustum.setFromProjectionMatrix(rtCamCombined);
  if (!rtFrustum.intersectsSphere(rtPondSphere)) return false;
  // Precise screen coverage: project the four water corners. A pond that is partly on screen
  // (even off-centre) still gets its reflection; a big off-axis bounding sphere does not trigger it.
  let minx = 2, miny = 2, maxx = -2, maxy = -2, any = false;
  const half = 6.25 * siteScale, wy = .24 * siteScale;
  for (let i = 0; i < 4; i++) {
    rtPondCorner.set(pondX * siteScale + ((i & 1) ? half : -half), wy, pondZ * siteScale + ((i & 2) ? half : -half)).project(cam);
    if (!(rtPondCorner.z > -1 && rtPondCorner.z < 1)) continue;
    any = true;
    minx = Math.min(minx, rtPondCorner.x); maxx = Math.max(maxx, rtPondCorner.x);
    miny = Math.min(miny, rtPondCorner.y); maxy = Math.max(maxy, rtPondCorner.y);
  }
  if (!any) return false;
  const x0 = Math.max(minx, -1), x1 = Math.min(maxx, 1), y0 = Math.max(miny, -1), y1 = Math.min(maxy, 1);
  if (x1 <= x0 || y1 <= y0) return false;
  rtState.pondArea = (x1 - x0) * (y1 - y0) * .25; // fraction of screen
  return true;
}

/* ------------------------------ grass tufts ------------------------------ */
let rtGrass = null, rtGrassMax = 0;
function rtIsGrassAllowed(x, z) {
  if (x < -282 || x > 138 || z < -434 || z > 28) return false;
  if (hit(x, z, true)) return false;
  if (onRoad(x, z, .95) || nearGardenWay(x, z, .5)) return false;
  if (Math.abs(x) < 23 && z > -180 && z < 4) return false;
  if (isFieldGround(x, z)) return false;
  if (x > -270 && x < -136 && z > -181 && z < -15) return false;
  if (x > -138 && x < 70 && Math.abs(z + 205) < 11.5) return false;
  if (x > -118 && x < 55 && z > -331 && z < -269) return false;
  if (x > 82 && x < 136 && z > -61 && z < -2) return false;
  if (x > 24 && x < 68 && z > -53 && z < -33) return false;
  if (x > 32 && x < 115 && z > -145 && z < -110) return false;
  return true;
}
function rtCreateGrass() {
  const cvs = document.createElement('canvas'); cvs.width = 256; cvs.height = 256;
  const g = cvs.getContext('2d'); g.clearRect(0, 0, 256, 256); g.lineCap = 'round';
  const rnd = rtR(59137);
  for (let i = 0; i < 20; i++) {
    const bx = 128 + (rnd() - .5) * 84, tx = 128 + (rnd() - .5) * 205, hh = 85 + rnd() * 158, bw = 7 + rnd() * 8, bend = (rnd() - .5) * 92;
    const top = 256 - hh, gr = g.createLinearGradient(0, 256, 0, top);
    gr.addColorStop(0, 'rgb(112,132,82)'); gr.addColorStop(.55, 'rgb(190,204,158)'); gr.addColorStop(1, 'rgb(242,241,212)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(bx - bw * .5, 256);
    g.quadraticCurveTo(bx - bw * .5 + bend * .3, 256 - hh * .62, tx, top);
    g.quadraticCurveTo(bx + bw * .5 + bend * .6, 256 - hh * .55, bx + bw * .5, 256);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,235,.22)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(bx, 252); g.quadraticCurveTo(bx + bend * .15, 256 - hh * .5, tx, top + 3); g.stroke();
  }
  const tex = new T.CanvasTexture(cvs); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = Math.min(8, render.capabilities.getMaxAnisotropy()); tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  const geo = new T.BufferGeometry();
  const pos = [-.44, 0, 0, .44, 0, 0, .44, 1, 0, -.44, 1, 0, 0, 0, -.44, 0, 0, .44, 0, 1, .44, 0, 1, -.44];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  geo.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({ map: tex, alphaTest: .32, side: T.DoubleSide, color: 0xffffff });
  mat.onBeforeCompile = s => {
    s.uniforms.rtWindTime = rtWindTime; s.uniforms.rtWindAmp = rtWindAmp;
    s.vertexShader = 'uniform float rtWindTime;uniform float rtWindAmp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 rta=instanceMatrix[3].xyz;
      #else
      vec3 rta=vec3(0.);
      #endif
      float rtbend=uv.y*uv.y;
      float rtg=.45+.55*sin(rtWindTime*.55+rta.x*.08+rta.z*.06);
      float rts=sin(rtWindTime*2.3+rta.x*.73+rta.z*.49+uv.x*2.5);
      transformed.x+=rtWindAmp*rtbend*(rtg*rtg*.32+rts*.09);
      transformed.z+=rtWindAmp*rtbend*(cos(rtWindTime*1.7+rta.x*.4+rta.z*.31)*.12);
      transformed.y-=rtWindAmp*rtbend*abs(rts)*.035;`);
  };
  mat.customProgramCacheKey = () => 'rt-grass-wind-v3';
  const MAX = 26000, seedR = rtR(8675309);
  const mats = [], cols = [], palette = ['#5f843b', '#769743', '#4c7034', '#839847', '#456832', '#91a052', '#6d8e43', '#9b9a4e'].map(c => new T.Color(c));
  for (let ti = 0; ti < trees.length && mats.length < MAX; ti++) {
    const tr = trees[ti]; if (!tr) continue;
    for (let k = 0; k < 10 && mats.length < MAX; k++) {
      const a = seedR() * Math.PI * 2, rad = .8 + Math.sqrt(seedR()) * 4.3;
      const x = tr[0] + Math.cos(a) * rad, z = tr[1] + Math.sin(a) * rad;
      if (!rtIsGrassAllowed(x, z)) continue;
      const h = .22 + seedR() * .34, w = .34 + seedR() * .38;
      const m = new T.Matrix4().compose(new T.Vector3(x, walkY(x, z) + .012, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), seedR() * 6.283), new T.Vector3(w, h, w));
      mats.push(m); cols.push(palette[Math.floor(seedR() * palette.length)]);
    }
  }
  if (!mats.length) return;
  rtGrassMax = mats.length;
  const mesh = new T.InstancedMesh(geo, mat, rtGrassMax);
  for (let i = 0; i < rtGrassMax; i++) { mesh.setMatrixAt(i, mats[i]); mesh.setColorAt(i, cols[i]); }
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.count = rtGrassMax; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.name = 'RT · 风动草丛'; mesh.renderOrder = 1;
  land.add(mesh); rtGrass = mesh;
}

/* ------------------------------- particles -------------------------------- */
let rtLeafPts = null, rtMotePts = null, rtFlyPts = null;
const rtFxU = { uCenter: { value: new T.Vector3() }, uTime: { value: 0 }, uScale: { value: 800 }, uOpacity: { value: 1 }, uNight: { value: 0 }, uLight: { value: new T.Color(1, 1, 1) }, uPixelRatio: { value: 1 } };
function rtCreateParticles() {
  const rr = rtR(88231);
  // swirling ginkgo / autumn leaves
  {
    const N = 640, seed = new Float32Array(N * 3), col = new Float32Array(N * 3), geo = new T.BufferGeometry();
    const pal = [[.95, .64, .20], [.86, .48, .16], [.74, .57, .22], [.54, .58, .24], [.92, .73, .32], [.68, .33, .14]].map(c => new T.Color().setRGB(...c));
    for (let i = 0; i < N; i++) {
      seed[i * 3] = rr(); seed[i * 3 + 1] = rr(); seed[i * 3 + 2] = rr();
      const c = pal[Math.floor(rr() * pal.length)]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aSeed', new T.Float32BufferAttribute(seed, 3));
    geo.setAttribute('aColor', new T.Float32BufferAttribute(col, 3));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: T.NormalBlending, uniforms: rtFxU,
      vertexShader: `uniform float uTime,uScale;uniform vec3 uCenter;attribute vec3 aSeed,aColor;varying float vRot;varying vec3 vCol;varying float vShade;
        void main(){
          float t=uTime;vec3 p;
          p.x=mod(aSeed.x*46.+t*(.55+aSeed.y*.75)+sin(t*1.2+aSeed.z*25.)*.7,46.)-23.+uCenter.x;
          p.z=mod(aSeed.z*46.+t*(.35+aSeed.x*.55)+cos(t*.9+aSeed.y*22.)*.7,46.)-23.+uCenter.z;
          p.y=mod(aSeed.y*17.-t*(.55+aSeed.x*.55),17.)-8.5+uCenter.y;
          vec4 mv=viewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((.095+aSeed.x*.115)*uScale/max(1.,-mv.z),1.5,32.);
          vRot=t*(1.0+aSeed.x*2.2)+aSeed.z*6.283;
          vCol=aColor;vShade=.76+.3*aSeed.y;
        }`,
      fragmentShader: `uniform float uOpacity,uNight;uniform vec3 uLight;varying float vRot;varying vec3 vCol;varying float vShade;
        void main(){
          vec2 q=gl_PointCoord-.5;float cr=cos(vRot),sr=sin(vRot);q=mat2(cr,-sr,sr,cr)*q;q.x*=1.5;
          float yy=q.y*2.;float halfw=.27*sqrt(max(0.,1.-yy*yy));
          if(abs(q.x)>halfw)discard;
          vec3 c=vCol*vShade*uLight*(1.-uNight*.4);
          c*=1.-(1.-smoothstep(0.,.03,abs(q.x)))*.24;
          gl_FragColor=vec4(c,uOpacity*.92);
        }`
    });
    rtLeafPts = new T.Points(geo, mat); rtLeafPts.frustumCulled = false; rtLeafPts.renderOrder = 10; rtLeafPts.name = 'RT · 飘落银杏'; scene.add(rtLeafPts);
  }
  // sunlit pollen / dust motes
  {
    const N = 400, seed = new Float32Array(N * 3), geo = new T.BufferGeometry();
    for (let i = 0; i < N * 3; i++) seed[i] = rr();
    geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aSeed', new T.Float32BufferAttribute(seed, 3));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, uniforms: rtFxU,
      vertexShader: `uniform float uTime,uScale;uniform vec3 uCenter;attribute vec3 aSeed;varying float vA;
        void main(){
          float t=uTime;vec3 p;
          p.x=mod(aSeed.x*34.+t*(.16+aSeed.y*.14)+sin(t*.62+aSeed.z*18.)*.9,34.)-17.+uCenter.x;
          p.z=mod(aSeed.z*34.+t*(.10+aSeed.x*.13)+cos(t*.5+aSeed.y*17.)*.9,34.)-17.+uCenter.z;
          p.y=mod(aSeed.y*8.-t*.10,8.)-2.7+uCenter.y;
          vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((.032+aSeed.y*.03)*uScale/max(1.,-mv.z),1.,9.);
          vA=.32+.68*(.5+.5*sin(t*1.5+aSeed.x*42.));
        }`,
      fragmentShader: `uniform float uOpacity,uNight;varying float vA;
        void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=pow(max(0.,1.-d),2.2)*vA;gl_FragColor=vec4(vec3(1.,.82,.52)*a*uOpacity,a*uOpacity*(1.-uNight*.75));}`
    });
    rtMotePts = new T.Points(geo, mat); rtMotePts.frustumCulled = false; rtMotePts.renderOrder = 11; rtMotePts.name = 'RT · 日光微尘'; scene.add(rtMotePts);
  }
  // fireflies at night
  {
    const N = 170, seed = new Float32Array(N * 3), geo = new T.BufferGeometry();
    for (let i = 0; i < N * 3; i++) seed[i] = rr();
    geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aSeed', new T.Float32BufferAttribute(seed, 3));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, uniforms: rtFxU,
      vertexShader: `uniform float uTime,uScale;uniform vec3 uCenter;attribute vec3 aSeed;varying float vA;
        void main(){
          float t=uTime;vec3 p;
          p.x=mod(aSeed.x*30.+t*(.22+aSeed.y*.22)+sin(t*.71+aSeed.z*23.)*1.4,30.)-15.+uCenter.x;
          p.z=mod(aSeed.z*30.+t*(.17+aSeed.x*.15)+cos(t*.63+aSeed.y*19.)*1.4,30.)-15.+uCenter.z;
          p.y=1.0+mod(aSeed.y*5.6+sin(t*.6+aSeed.x*31.)*.65,5.6);
          vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((.075+aSeed.y*.045)*uScale/max(1.,-mv.z),2.,17.);
          vA=pow(.5+.5*sin(t*(1.2+aSeed.z*1.2)+aSeed.x*44.),2.3);
        }`,
      fragmentShader: `uniform float uOpacity;varying float vA;
        void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float halo=pow(max(0.,1.-d),2.8)*vA;vec3 c=mix(vec3(.62,1.,.46),vec3(1.,.81,.4),.35);gl_FragColor=vec4(c*halo*uOpacity,halo*uOpacity);}`
    });
    rtFlyPts = new T.Points(geo, mat); rtFlyPts.frustumCulled = false; rtFlyPts.renderOrder = 12; rtFlyPts.name = 'RT · 萤火'; scene.add(rtFlyPts);
  }
}
function hideParticles(hide) {
  for (const p of [rtLeafPts, rtMotePts, rtFlyPts]) if (p) p.visible = hide ? false : !!p.userData.wantVisible;
}

/* ------------------------- pooled lamp point lights ----------------------- */
const rtLampLights = [];
for (let i = 0; i < 8; i++) {
  const l = new T.PointLight(0xffb36a, 0, 26 * siteScale, 2);
  l.position.set(0, 4.2, 0); l.castShadow = false; project.add(l); rtLampLights.push(l);
}
lampPositions.push([-6, 10], [6, 10]);
let rtLampOffsets = [];
function rtUpdateLamps(now, focusLocal, active) {
  const moved = !rtState.lampFocus || rtState.lampFocus.distanceToSquared(focusLocal) > 100;
  if (!active) { for (const l of rtLampLights) l.intensity = 0; rtState.lampFocus = null; return; }
  if (moved || now - rtState.lampAt > 900) {
    rtState.lampAt = now; rtState.lampFocus = focusLocal.clone();
    const sorted = lampPositions.map(p => [p[0], p[1], (p[0] - focusLocal.x) ** 2 + (p[1] - focusLocal.z) ** 2]).sort((a, b) => a[2] - b[2]).slice(0, rtLampLights.length);
    rtLampOffsets = sorted;
    for (let i = 0; i < rtLampLights.length; i++) {
      if (sorted[i]) rtLampLights[i].position.set(sorted[i][0], 4.25, sorted[i][1]);
    }
  }
  const power = rtState.lampPower || 0;
  const nActive = rtState.q >= 3 ? 8 : rtState.q === 2 ? 6 : rtState.q === 1 ? 4 : 2;
  for (let i = 0; i < rtLampLights.length; i++) {
    const l = rtLampLights[i], p = rtLampOffsets[i];
    l.intensity = (i < nActive && p) ? power * (1 - Math.min(1, p[2] / (46 * 46)) * .45) : 0;
  }
}

rtCreateGrass();
rtCreateParticles();
