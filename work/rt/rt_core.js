/* ==========================================================================
   介休一中 · 光启 — Realtime renderer core
   Written for the RTX / D3D11 Chromium WebGL2 target. Keeps the v11 world
   simulation intact and replaces rendering with a modern HDR/PBR pipeline.
   ========================================================================== */
const RT_RENDER0 = render.render.bind(render);
const RT_GL = render.getContext();
const RT_DBG = RT_GL.getExtension('WEBGL_debug_renderer_info');
const RT_GPU = RT_DBG ? RT_GL.getParameter(RT_DBG.UNMASKED_RENDERER_WEBGL) : RT_GL.getParameter(RT_GL.RENDERER);
const RT_SOFT = /SwiftShader|llvmpipe|Basic Render|Software/i.test(RT_GPU);
const RT_FAST = /RTX\s*(40|50)\d\d|RTX\s*50|RTX\s*40|RX\s*7[89]\d\d/i.test(RT_GPU);
const RT_GPU_SHORT = RT_SOFT ? '软件渲染（未检测到硬件加速）' :
  (RT_GPU.match(/NVIDIA\s+GeForce\s+RTX\s+\d+(?:\s+Laptop)?\s+GPU/i) || RT_GPU.match(/NVIDIA\s+RTX\s+\w+(?:\s+Laptop)?\s+GPU/i) || RT_GPU.match(/AMD\s+Radeon[^,()]*/i) || [RT_GPU.slice(0, 70)])[0].trim();
const RT_FINE = matchMedia('(pointer:fine)').matches;
const rt$ = id => document.getElementById(id);
const rtClamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rtSstep = (a, b, x) => { const t = rtClamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rtMix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rtV3 = v => [v.x, v.y, v.z];
const rtR = (seed) => { let s = seed >>> 0; return () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296); };

const rtPresets = [
  { name: '流畅', note: '低负载省电档：基础阴影、简化水面与少量植被，适合核显、远程桌面或省电模式。', scale: .70, msaa: 0, shadow: 2048, ao: 0, bloom: 0, water: .34, grass: .30, leaves: .30, motes: .35, reflectEvery: 4, shadowEvery: 5, upLimit: 1.0, ssr: 0, rays: 0 },
  { name: '高清', note: '平衡画质与帧率：2× 多重采样、环境光遮蔽、动态水面倒影与完整植被。', scale: 1, msaa: 2, shadow: 3072, ao: 1, bloom: .82, water: .48, grass: .72, leaves: .68, motes: .72, reflectEvery: 2, shadowEvery: 2, upLimit: 1.06, ssr: 0, rays: 0 },
  { name: '极致', note: '4× 多重采样、4096 阴影、真实水面倒影、湿地面屏幕空间反射与日光轴散射，适合高性能独显。', scale: 1.04, msaa: 4, shadow: 4096, ao: 1.15, bloom: 1, water: .62, grass: 1.05, leaves: 1.05, motes: 1.05, reflectEvery: 1, shadowEvery: 1, upLimit: 1.1, ssr: .55, rays: .50 },
  { name: '满载', note: '光启 MAX 流畅满血档：4× MSAA + FXAA、4096 阴影、隔帧水面倒影、半分辨率 32 步屏幕空间反射、柔和 AO、PBR 材质与光轴散射。已为稳定 60 FPS 调校；渲染精度可在设置中手动调整。', scale: 1.10, msaa: 4, shadow: 4096, ao: 1.25, bloom: 1.14, water: .82, grass: 1.65, leaves: 1.65, motes: 1.65, reflectEvery: 2, shadowEvery: 1, upLimit: 1.16, ssr: 1, rays: 1 }
];
const rtAOModes = [
  { name: '关闭', intensity: 0, blend: 0 },
  { name: '轻柔', intensity: .50, blend: .45 },
  { name: '标准', intensity: .72, blend: .75 },
  { name: '强', intensity: .90, blend: 1.0 },
  { name: '极致', intensity: 1.05, blend: 1.0 }
];

const rtState = {
  q: RT_SOFT ? 0 : RT_FAST ? 3 : 1,
  scaleMul: 1, scaleOverride: null, dynTimer: 0, dynUp: 0, dynDown: 0,
  fps: 60, fpsSmooth: 60, frameCount: 0, gpu: RT_GPU,
  locked: false, intro: true, introShown: false, started: false, panel: false, hudless: false, autoScale: false, warmed: false,
  cfg: { bloom: true, water: true, wind: true, flow: true, ssr: true, rays: true, tyndall: true },
  aoMode: 3, // 0 关 / 1 轻柔 / 2 标准 / 3 强（原版强度）/ 4 极致
  mirrorWasFast: false, prevYaw: null, prevPitch: null,
  time: 16.33, sec: 0, envKey: '', envForce: true, atm: null,
  shadowDirty: true, shadowNow: true, shadowAt: -1e9, shadowSize: 0,
  mirrorFrame: 0, mirrorHasData: false, mirrorDirty: true, pondArea: 0,
  targetDirty: true, targetSig: '', statsAt: 0, uiAt: 0, compassAt: 0, keysSig: '',
  toastTimer: 0, lampAt: 0, lampFocus: null, lastNow: 0, fovOffset: 0, blockFlag: '',
  triangles: 0, calls: 0, selectedQuality: 3
};

render.toneMapping = T.NoToneMapping;
render.outputColorSpace = T.SRGBColorSpace;
render.shadowMap.enabled = true;
render.shadowMap.type = T.PCFSoftShadowMap;
render.shadowMap.autoUpdate = false;
render.info.autoReset = false;
render.autoClear = true;

/* ---------------------------- shared GLSL -------------------------------- */
const RT_QUAD_VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const RT_FS_UV = 'varying vec2 vUv;';
const RT_SCREEN_VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

/* ------------------------------ atmosphere -------------------------------- */
const rtSkyU = {
  uSunDir: { value: new T.Vector3(0, 1, 0) }, uMoonDir: { value: new T.Vector3(0, 0.5, -0.5) },
  uZenith: { value: new T.Color(0.05, 0.2, 0.55) }, uHorizon: { value: new T.Color(0.5, 0.7, 0.9) },
  uGround: { value: new T.Color(0.12, 0.13, 0.13) }, uSunColor: { value: new T.Color(1, 0.95, 0.85) },
  uCloudLight: { value: new T.Color(1, 0.97, 0.92) }, uCloudShadow: { value: new T.Color(0.35, 0.47, 0.65) },
  uTime: { value: 0 }, uNight: { value: 0 }, uStars: { value: 0 }, uMoonAmount: { value: 0 }
};
// v55 winter mode: pale overcast sky, same formula as the original v55 sky hook.
rtSkyU.winter = winter;
rtSkyU.dusk = dusk;
const RT_SKY_FRAG = `
varying vec3 vSkyDir;
uniform vec3 uSunDir,uMoonDir,uZenith,uHorizon,uGround,uSunColor,uCloudLight,uCloudShadow;
uniform float uTime,uNight,uStars,uMoonAmount,winter,dusk;
float rth(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float rtn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rth(i),rth(i+vec2(1.,0.)),f.x),mix(rth(i+vec2(0.,1.)),rth(i+vec2(1.,1.)),f.x),f.y);}
float rtf(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){s+=a*rtn(p);p=m*p+vec2(3.1,1.7);a*=.5;}return s;}
void main(){
 vec3 r=normalize(vSkyDir);
 float y=r.y;
 float t=pow(1.-clamp(y,0.,1.),4.5);
 vec3 col=mix(uZenith,uHorizon,t);
 float below=smoothstep(0.,-.14,y);
 col=mix(col,uGround,below);
 float sd=max(dot(r,uSunDir),0.);
 float sunVis=smoothstep(-.16,.08,uSunDir.y);
 // broad golden scattering around the sun, strongest near the horizon
 col+=uSunColor*(pow(sd,900.)*18.+pow(sd,64.)*.46+pow(sd,8.)*.10)*sunVis*(1.-below);
 vec2 rz=normalize(r.xz+vec2(1e-5)),sz=normalize(uSunDir.xz+vec2(1e-5));
 float band=exp(-abs(y)*10.)*pow(max(dot(rz,sz),0.),5.)*smoothstep(-.22,.12,uSunDir.y);
 col+=uSunColor*band*.26*(1.-uNight*.55);
 // stars & a faint galactic band
 float star=0.;
 if(uStars>.01&&y>.01){
  for(int i=0;i<2;i++){
   float sc=i==0?160.:310.;
   vec2 st=r.xz/(y+.28)*sc;
   vec2 id=floor(st),f=fract(st)-.5;
   float hh=rth(id+float(i)*7.3);
   vec2 off=(vec2(rth(id+3.1),rth(id+9.7))-.5)*.55;
   float ds=length(f-off);
   float tw=.72+.28*sin(uTime*(1.6+hh*2.2)+hh*60.);
   star+=smoothstep(.12,0.,ds)*step(.964,hh)*tw*(i==0?.8:.45);
  }
  star*=smoothstep(.01,.12,y)*uStars;
  col+=vec3(.78,.86,1.)*star*1.35;
  float mw=rtf(vec2(atan(r.x,r.z)*2.5+y*4.,y*7.))*rtf(vec2(r.x*4.-y*3.,r.z*5.+2.));
  col+=vec3(.07,.10,.19)*smoothstep(.34,.68,mw)*uStars*.42*smoothstep(.02,.22,y);
 }
 // moon disc, halo and soft maria
 float md=max(dot(r,uMoonDir),0.);
 float moon=smoothstep(.99976,.99988,md);
 float crater=.72+.28*rtn(r.xz*180.+r.y*50.);
 col+=vec3(.82,.89,1.)*(moon*crater*1.45+pow(md,180.)*.15+pow(md,20.)*.035)*uMoonAmount*step(0.,uMoonDir.y);
 // Soft layered daylight cumulus clouds inspired by architectural flythrough sky
 float clPlane=0.;
 vec2 clUv=r.xz/(max(y,.045)+.12)*1.65+vec2(uTime*.0045,uTime*.0018);
 float cBase=rtf(clUv+.35*rtf(clUv*1.9-uTime*.002));
 float cDetail=rtf(clUv*3.8+vec2(uTime*.002,-uTime*.003));
 float cov=smoothstep(.47,.79,cBase*.82+cDetail*.24)*smoothstep(.02,.24,y)*(1.-below);
 float cLit=smoothstep(.35,.85,cBase*.6+dot(normalize(r.xz+1e-4),normalize(uSunDir.xz+1e-4))*.28+.2);
 vec3 cCol=mix(uCloudShadow,uCloudLight,clamp(cLit,0.,1.));
 cCol+=uSunColor*pow(sd,10.)*.22*sunVis;
 col=mix(col,cCol,cov*(.78-.38*uNight));
 // sun disc on top of thin clouds
 col+=uSunColor*smoothstep(.99986,.99995,sd)*24.*sunVis*(1.-cov*.75)*(1.-below);
 col=mix(col,uHorizon,exp(-abs(y)*18.)*.24);
 col+=(rth(gl_FragCoord.xy)-.5)/255.;
 col=mix(col,mix(vec3(.74,.79,.83),vec3(.34,.46,.57),smoothstep(0.,.85,r.y)),winter*(1.-uNight)*(.82-.54*dusk));
 gl_FragColor=vec4(max(col,0.),1.);
}`;
const RT_SKY_VERT = 'varying vec3 vSkyDir;void main(){vSkyDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const rtSkyMat = new T.ShaderMaterial({ uniforms: rtSkyU, vertexShader: RT_SKY_VERT, fragmentShader: RT_SKY_FRAG, side: T.BackSide, depthTest: false, depthWrite: false, fog: false });
sky.material.dispose();
sky.material = rtSkyMat;
sky.renderOrder = -1000;
sky.frustumCulled = false;

/* ------------------------- render targets & passes ------------------------ */
const rtPostScene = new T.Scene();
const rtPostCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const rtPostQuad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
rtPostQuad.frustumCulled = false;
rtPostScene.add(rtPostQuad);
let rtTargets = null;
let rtMirrorCam = new T.PerspectiveCamera();
let rtMirrorDataReady = false;

const rtWhiteTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, T.RGBAFormat);
rtWhiteTex.needsUpdate = true;

function rtMakeRT(w, h, opt = {}) {
  return new T.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), Object.assign({
    type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false
  }, opt));
}
function rtDisposeTarget(t) {
  if (!t) return;
  if (t.depthTexture) t.depthTexture.dispose();
  t.dispose();
}
function rtBuildTargets() {
  const bw = RT_GL.drawingBufferWidth || innerWidth, bh = RT_GL.drawingBufferHeight || innerHeight;
  const p = rtPresets[rtState.q];
  const scale = (rtState.scaleOverride ?? p.scale) * rtState.scaleMul;
  const rw = Math.min(4608, Math.max(480, Math.round(bw * scale)));
  const rh = Math.min(2880, Math.max(270, Math.round(rw * bh / Math.max(1, bw))));
  const sig = [rw, rh, p.msaa, p.reflectEvery, p.water, p.ssr].join(':');
  if (rtTargets && rtState.targetSig === sig) return;
  if (rtTargets) {
    for (const k of ['scene', 'ldr', 'aoA', 'aoB', 'ssr', 'mirror']) rtDisposeTarget(rtTargets[k]);
    for (const t of rtTargets.down) rtDisposeTarget(t);
    for (const t of rtTargets.up) rtDisposeTarget(t);
  }
  const depthTexture = new T.DepthTexture(rw, rh, T.UnsignedIntType);
  depthTexture.minFilter = T.NearestFilter; depthTexture.magFilter = T.NearestFilter;
  const sceneRT = new T.WebGLRenderTarget(rw, rh, {
    type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter,
    depthBuffer: true, stencilBuffer: false, generateMipmaps: false, samples: Math.min(p.msaa, render.capabilities.maxSamples || 4), depthTexture
  });
  const ldr = rtMakeRT(rw, rh, { type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  ldr.texture.colorSpace = T.NoColorSpace;
  const aw = Math.max(1, Math.round(rw / 2)), ah = Math.max(1, Math.round(rh / 2));
  const aoA = rtMakeRT(aw, ah, { type: T.UnsignedByteType });
  const aoB = rtMakeRT(aw, ah, { type: T.UnsignedByteType });
  const down = [], up = [];
  let w = Math.max(2, Math.round(rw / 2)), h = Math.max(2, Math.round(rh / 2));
  for (let i = 0; i < 5; i++) {
    down.push(rtMakeRT(w, h));
    if (i < 4) up.push(rtMakeRT(w, h));
    w = Math.max(2, Math.round(w / 2)); h = Math.max(2, Math.round(h / 2));
  }
  const mw = Math.min(2560, Math.max(256, Math.round(rw * p.water))), mh = Math.max(144, Math.round(mw * rh / rw));
  const mirror = rtMakeRT(mw, mh, { depthBuffer: true });
  const ssrW = Math.max(1, Math.round(rw / 2)), ssrH = Math.max(1, Math.round(rh / 2));
  const ssr = rtMakeRT(ssrW, ssrH, { type: T.HalfFloatType });
  rtTargets = { rw, rh, aw, ah, scene: sceneRT, ldr, aoA, aoB, ssr, down, up, mirror, quality: rtState.q };
  rtState.targetSig = sig;
  rtMirrorDataReady = false;
  rtState.mirrorHasData = false;
  rtState.mirrorDirty = true;
}
function rtDrawQuad(mat, target) {
  rtPostQuad.material = mat;
  render.setRenderTarget(target || null);
  RT_RENDER0(rtPostScene, rtPostCam);
}

/* AO: depth-reconstructed normals + 16-tap rotated hemisphere + depth-aware blur */
const rtNoiseU = { value: 0 };
const rtMatAo = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false,
  uniforms: { tDepth: { value: null }, uProjInv: { value: new T.Matrix4() }, uProj: { value: new T.Matrix4() }, uTexel: { value: new T.Vector2() }, uRadius: { value: 2.5 }, uBias: { value: .03 }, uIntensity: { value: 1.0 } },
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tDepth;uniform mat4 uProjInv,uProj;uniform vec2 uTexel;uniform float uRadius,uBias,uIntensity;
// The AO pass runs at half resolution. Unproject the actual depth texel centre.
vec3 rtv(vec2 uv){
 uv=(floor(uv/uTexel)+.5)*uTexel;
 float d=texture2D(tDepth,uv).x;
 vec4 v=uProjInv*vec4(uv*2.-1.,d*2.-1.,1.);return v.xyz/v.w;
}
vec3 rtnm(vec2 uv,vec3 p){
 vec3 pr=rtv(uv+vec2(uTexel.x,0.)),pl=rtv(uv-vec2(uTexel.x,0.)),pu=rtv(uv+vec2(0.,uTexel.y)),pd=rtv(uv-vec2(0.,uTexel.y));
 // Use the nearer neighbour at door edges instead of spanning a depth jump.
 vec3 dx=abs(pr.z-p.z)<abs(p.z-pl.z)?pr-p:p-pl;
 vec3 dy=abs(pu.z-p.z)<abs(p.z-pd.z)?pu-p:p-pd;
 vec3 n=normalize(cross(dx,dy));return dot(n,p)>0.?-n:n;
}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 float d=texture2D(tDepth,vUv).x;
 if(d>=.999999){gl_FragColor=vec4(1.);return;}
 vec2 centre=(floor(vUv/uTexel)+.5)*uTexel;
 vec3 p=rtv(centre);vec3 n=rtnm(centre,p);
 float rot=ign(gl_FragCoord.xy)*6.2831853;
 vec3 t=normalize(cross(abs(n.z)<.92?vec3(0.,0.,1.):vec3(1.,0.,0.),n)),b=cross(n,t);
 float occ=0.;
 for(int i=0;i<16;i++){
  float fi=float(i),a=fi*2.39996323+rot,q=(fi+.5)/16.;
  float zz=sqrt(1.-q*.9),ss=sqrt(max(0.,1.-zz*zz));
  vec3 dir=t*cos(a)*ss+b*sin(a)*ss+n*zz;
  vec3 sp=p+dir*(uRadius*sqrt(q));
  vec4 cp=uProj*vec4(sp,1.);if(cp.w<=0.)continue;vec2 uv=cp.xy/cp.w*.5+.5;
  if(uv.x<=.001||uv.x>=.999||uv.y<=.001||uv.y>=.999)continue;
  float sd=texture2D(tDepth,uv).x;if(sd>=.999999)continue;
  vec3 sv=rtv(uv);float dist=length(sv-p);
  float ww=1.-smoothstep(uRadius*.12,uRadius*1.25,dist);
  // A sloping flat wall can be closer in Z without occluding itself.
  float height=dot(sv-p,n);
  float horizon=smoothstep(uBias,uBias+.10*dist,height);
  occ+=clamp((sv.z-sp.z-uBias)*6.,0.,1.)*ww*horizon;
 }
 float ao=1.-clamp(occ/16.*uIntensity,0.,.90);
 gl_FragColor=vec4(ao,ao,ao,1.);
}`
});
const rtMatAoBlur = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false,
  uniforms: { tAO: { value: null }, tDepth: { value: null }, uTexel: { value: new T.Vector2() }, uNear: { value: 1 }, uFar: { value: 1000 } },
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tAO,tDepth;uniform vec2 uTexel;uniform float uNear,uFar;
float lin(float d){float z=d*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
void main(){
 float dc=lin(texture2D(tDepth,vUv).x);vec3 sum=vec3(0.);float sw=0.;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
  vec2 uv=vUv+vec2(float(x),float(y))*uTexel;
  float z=lin(texture2D(tDepth,uv).x);
  float w=exp(-abs(z-dc)*.35)*exp(-float(x*x+y*y)*.22);
  sum+=texture2D(tAO,uv).rrr*w;sw+=w;
 }
 gl_FragColor=vec4(sum/max(sw,.0001),1.);
}`
});

/* Bloom: soft-knee prefilter, 13-tap downsample chain, tent-filter upsample */
const rtMatPre = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false,
  uniforms: { tScene: { value: null }, uTexel: { value: new T.Vector2() }, uExposure: { value: 1 }, uThreshold: { value: 1.15 }, uKnee: { value: .58 } },
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tScene;uniform vec2 uTexel;uniform float uExposure,uThreshold,uKnee;
void main(){
 vec2 t=uTexel*.5;
 vec3 c=(texture2D(tScene,vUv+vec2(-t.x,-t.y)).rgb+texture2D(tScene,vUv+vec2(t.x,-t.y)).rgb+texture2D(tScene,vUv+vec2(-t.x,t.y)).rgb+texture2D(tScene,vUv+vec2(t.x,t.y)).rgb)*.25*uExposure;
 float l=max(c.r,max(c.g,c.b));
 float soft=clamp(l-uThreshold+uKnee,0.,2.*uKnee);soft=soft*soft/(4.*uKnee+1e-5);
 float w=max(soft,l-uThreshold)/max(l,1e-5);
 gl_FragColor=vec4(c*w,1.);
}`
});
const rtMatDown = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false,
  uniforms: { tSrc: { value: null }, uTexel: { value: new T.Vector2() } },
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tSrc;uniform vec2 uTexel;
void main(){
 vec2 t=uTexel;
 vec3 A=texture2D(tSrc,vUv+t*vec2(-2.,-2.)).rgb,C=texture2D(tSrc,vUv+t*vec2(2.,-2.)).rgb,G=texture2D(tSrc,vUv+t*vec2(-2.,2.)).rgb,I=texture2D(tSrc,vUv+t*vec2(2.,2.)).rgb;
 vec3 B=texture2D(tSrc,vUv+t*vec2(0.,-2.)).rgb,D=texture2D(tSrc,vUv+t*vec2(-2.,0.)).rgb,F=texture2D(tSrc,vUv+t*vec2(2.,0.)).rgb,H=texture2D(tSrc,vUv+t*vec2(0.,2.)).rgb;
 vec3 E=texture2D(tSrc,vUv).rgb;
 vec3 J=texture2D(tSrc,vUv+t*vec2(-1.,-1.)).rgb,K=texture2D(tSrc,vUv+t*vec2(1.,-1.)).rgb,L=texture2D(tSrc,vUv+t*vec2(-1.,1.)).rgb,M=texture2D(tSrc,vUv+t*vec2(1.,1.)).rgb;
 vec3 o=E*.125+(A+C+G+I)*.03125+(B+D+F+H)*.0625+(J+K+L+M)*.125;
 gl_FragColor=vec4(o,1.);
}`
});
const rtMatUp = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false,
  uniforms: { tLow: { value: null }, tHigh: { value: null }, uTexel: { value: new T.Vector2() } },
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tLow,tHigh;uniform vec2 uTexel;
void main(){
 vec2 t=uTexel;
 vec3 A=texture2D(tLow,vUv+t*vec2(-1.,-1.)).rgb,C=texture2D(tLow,vUv+t*vec2(1.,-1.)).rgb,G=texture2D(tLow,vUv+t*vec2(-1.,1.)).rgb,I=texture2D(tLow,vUv+t*vec2(1.,1.)).rgb;
 vec3 B=texture2D(tLow,vUv+t*vec2(0.,-1.)).rgb,D=texture2D(tLow,vUv+t*vec2(-1.,0.)).rgb,F=texture2D(tLow,vUv+t*vec2(1.,0.)).rgb,H=texture2D(tLow,vUv+t*vec2(0.,1.)).rgb;
 vec3 E=texture2D(tLow,vUv).rgb;
 vec3 lo=(A+C+G+I)*.0625+(B+D+F+H)*.125+E*.25;
 gl_FragColor=vec4(lo+texture2D(tHigh,vUv).rgb*.92,1.);
}`
});

/* MAX · screen-space reflections on drizzle-wet ground. Depth + scene colour, reflected-projection ray march. */
const rtSsrU = {
  tScene: { value: null }, tDepth: { value: null }, uProj: { value: new T.Matrix4() }, uProjInv: { value: new T.Matrix4() },
  uCamWorld: { value: new T.Matrix4() }, uTexel: { value: new T.Vector2() }, uScale: { value: siteScale },
  uStrength: { value: 1 }, uTime: { value: 0 }, uSkyTop: { value: new T.Color(.3, .5, .8) }, uSkyHor: { value: new T.Color(.7, .8, .9) }
};
const rtMatSsr = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false, uniforms: rtSsrU,
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tScene,tDepth;uniform mat4 uProj,uProjInv,uCamWorld;uniform vec3 uSkyTop,uSkyHor;uniform vec2 uTexel;uniform float uScale,uStrength,uTime;
float rsh(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.2);return fract(p.x*p.y);}
float rsn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rsh(i),rsh(i+vec2(1.,0.)),f.x),mix(rsh(i+vec2(0.,1.)),rsh(i+vec2(1.,1.)),f.x),f.y);}
float rsf(vec2 p){return .54*rsn(p)+.27*rsn(p*2.13+3.1)+.12*rsn(p*4.7+7.7)+.07*rsn(p*9.4+1.3);}
vec3 rv(vec2 uv){float d=texture2D(tDepth,uv).x;vec4 c=vec4(uv*2.-1.,d*2.-1.,1.);vec4 q=uProjInv*c;return q.xyz/q.w;}
void main(){
 float d0=texture2D(tDepth,vUv).x;if(d0>=.99999){gl_FragColor=vec4(0.);return;}
 vec3 p0=rv(vUv);
 vec3 pr=rv(vUv+vec2(uTexel.x,0.)),pl=rv(vUv-vec2(uTexel.x,0.)),pu=rv(vUv+vec2(0.,uTexel.y)),pd=rv(vUv-vec2(0.,uTexel.y));
 vec3 n=normalize(cross(pr-pl,pu-pd));if(dot(n,p0)>0.)n=-n;
 vec4 w4=uCamWorld*vec4(p0,1.);vec3 wn=normalize(mat3(uCamWorld)*n);float wh=w4.y/uScale;
 vec2 wx=w4.xz/uScale;
 // The sunken track is below campus grade. Fade rain reflections before the first terrace.
 vec2 offset=abs(wx-vec2(-198.,-330.));
 float fieldRadius=length(vec2(offset.x,max(0.,offset.y-42.18)));
 float aboveDeck=wh-(-2.-1./uScale+.04);
 bool stadium=fieldRadius<51.62 && aboveDeck>=-.05 && aboveDeck<.56;
 if(wn.y<.60||(!stadium&&(wh>.92||wh<-.7))){gl_FragColor=vec4(0.);return;}
 float p1=rsf(wx*vec2(.047,.063)+vec2(7.2,1.8));
 float p2=rsf(wx*vec2(.131,.107)+vec2(1.3,5.4));
 float wet=clamp(smoothstep(.47,.67,p1)*.86+smoothstep(.57,.74,p2)*.32,0.,1.);
 if(wet<.025){gl_FragColor=vec4(0.);return;}
 vec3 baseC=texture2D(tScene,vUv).rgb;float bmx=max(baseC.r,max(baseC.g,baseC.b)),bmn=min(baseC.r,min(baseC.g,baseC.b));float bsat=(bmx-bmn)/max(bmx,.001);
 wet*=stadium ? (.75-.42*smoothstep(.4,.85,bsat))*(1.-smoothstep(.44,.56,aboveDeck)) : 1.-smoothstep(.30,.56,bsat);if(wet<.025){gl_FragColor=vec4(0.);return;}
 vec3 R=reflect(normalize(p0),n);vec3 org=p0+n*(.05*uScale);vec3 pos=org;float tt=0.;bool hit=false;vec2 huv=vUv;
 for(int i=0;i<32;i++){
  tt+=uScale*(.17+float(i)*.19);pos=org+R*tt;
  vec4 cp=uProj*vec4(pos,1.);if(cp.w<=.001)break;
  vec2 uv=cp.xy/cp.w*.5+.5;if(uv.x<.002||uv.x>.998||uv.y<.002||uv.y>.998)break;
  float sd=texture2D(tDepth,uv).x;if(sd>.99998)continue;
  vec3 hp=rv(uv);float df=hp.z-pos.z;
  if(df>.032*uScale&&df<1.05*uScale){huv=uv;hit=true;break;}
 }
 vec3 refl;
 if(hit){float edge=min(min(huv.x,1.-huv.x),min(huv.y,1.-huv.y));refl=texture2D(tScene,huv).rgb*smoothstep(.0,.035,edge);}
 else{vec3 wr=normalize(mat3(uCamWorld)*R);refl=mix(uSkyHor,uSkyTop,clamp(wr.y*1.15,0.,1.))*(.32+.26*uStrength);}
 float ndv=max(dot(-normalize(p0),n),0.),fres=.075+.925*pow(1.-ndv,4.);
 float dfade=1.-smoothstep(46.*uScale,132.*uScale,length(p0));
 float ef=1.-smoothstep(.72,.97,length(vUv-.5));
 gl_FragColor=vec4(refl*wet*fres*(1.1+uStrength*.8)*dfade*ef,1.);
}`
});
/* Final HDR composite: exposure, AO, bloom, ACES, split tone, grain, sRGB */
const rtCompU = {
  tScene: { value: null }, tAO: { value: null }, tBloom: { value: null }, tSsr: { value: null }, tDepth: { value: null },
  uExposure: { value: 1 }, uBloom: { value: .06 }, uAOOn: { value: 1 }, uTime: { value: 0 },
  uAspect: { value: 1.777 }, uVignette: { value: .055 }, uSaturation: { value: 1.075 }, uContrast: { value: .995 },
  uWarm: { value: 0 }, uNight: { value: 0 }, uSsrOn: { value: 0 }, uRaysOn: { value: 0 }, uAOStrength: { value: .58 },
  uRaysStrength: { value: 0 }, uRaysColor: { value: new T.Color(1, .9, .8) }, uSunScreen: { value: new T.Vector2(.5, .5) }, uTyndall: { value: 0 }
};
const rtMatComp = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false, uniforms: rtCompU,
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tScene,tAO,tBloom,tSsr,tDepth;uniform float uExposure,uBloom,uAOOn,uAOStrength,uTime,uAspect,uVignette,uSaturation,uContrast,uWarm,uNight,uSsrOn,uRaysOn,uRaysStrength,uTyndall;uniform vec3 uRaysColor;uniform vec2 uSunScreen;
float hsh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec2 d=vUv-.5,ca=d*vec2(uAspect,1.);float cl=dot(ca,ca);
 vec3 c;c.r=texture2D(tScene,vUv+ca*.0016*cl).r;c.g=texture2D(tScene,vUv).g;c.b=texture2D(tScene,vUv-ca*.0016*cl).b;
 float aoRaw=texture2D(tAO,vUv).r;
 float ao=mix(1.,aoRaw,uAOOn*uAOStrength);
 c*=uExposure*ao;
 if(uSsrOn>.5)c+=texture2D(tSsr,vUv).rgb;
 vec3 bloom=texture2D(tBloom,vUv).rgb;
 c+=bloom*uBloom;
 if(uRaysOn>.5){
  float strong = step(.5,uTyndall);
  float steps = mix(12.,26.,strong);
  float reach = mix(.76,.86,strong);
  vec2 delta=(uSunScreen-vUv)*reach/steps;vec2 suv=vUv;float acc=0.;
  for(int i=0;i<26;i++){if(float(i)>=steps)break;suv+=delta;if(suv.x<=0.||suv.x>=1.||suv.y<=0.||suv.y>=1.)break;float dd=texture2D(tDepth,suv).x;vec3 ss=texture2D(tScene,suv).rgb;float sk=step(.9992,dd);float br=max(ss.r,max(ss.g,ss.b));float lo=mix(.8,.52,strong),hi=mix(3.2,2.4,strong);acc+=sk*smoothstep(lo,hi,br)*(1.-float(i)*mix(.035,.018,strong));}
  if(strong>.5){
   float ang=atan((vUv.y-uSunScreen.y)*uAspect,vUv.x-uSunScreen.x);
   float band=.78+.22*sin(ang*19.+uTime*.12)*(.55+.45*sin(ang*7.-uTime*.06));
   acc*=band;
   float sunD=length((vUv-uSunScreen)*vec2(uAspect,1.));
   acc+=exp(-sunD*4.2)*3.2;
  }
  c+=uRaysColor*acc*uRaysStrength*mix(.017,.052,strong);
 }
 c*=1.-uVignette*smoothstep(.2,.86,length(ca));
 c=max(c,0.);
 c=aces(c);
 float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(l),c,uSaturation);
 c=(c-.5)*uContrast+.5;
 c+=vec3(-.004,-.001,.005)*(1.-smoothstep(.0,.48,l));
 c+=vec3(.010,.005,-.006)*smoothstep(.48,.96,l)*(.55+uWarm*.45);
 c=clamp(c,0.,1.);
 c=mix(c*12.92,pow(c,vec3(1./2.4))*1.055-.055,step(vec3(.0031308),c));
 float grain=(hsh(gl_FragCoord.xy+vec2(19.3,7.1))-.5)*.004;
 c+=grain*(1.-.4*l);
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`
});
const rtMatFxaa = new T.ShaderMaterial({
  vertexShader: RT_SCREEN_VERT, depthTest: false, depthWrite: false,
  uniforms: { tImage: { value: null }, uTexel: { value: new T.Vector2() } },
  fragmentShader: `${RT_FS_UV}
uniform sampler2D tImage;uniform vec2 uTexel;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec3 M=texture2D(tImage,vUv).rgb;
 float lM=lum(M),lNW=lum(texture2D(tImage,vUv+vec2(-1.,-1.)*uTexel).rgb),lNE=lum(texture2D(tImage,vUv+vec2(1.,-1.)*uTexel).rgb),lSW=lum(texture2D(tImage,vUv+vec2(-1.,1.)*uTexel).rgb),lSE=lum(texture2D(tImage,vUv+vec2(1.,1.)*uTexel).rgb);
 float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))),lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
 vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE)));
 float red=max(((lNW+lNE+lSW+lSE)*.25)*.25,1./128.);
 dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+red),-8.,8.)*uTexel;
 vec3 a=.5*(texture2D(tImage,vUv+dir*(1./3.-.5)).rgb+texture2D(tImage,vUv+dir*(2./3.-.5)).rgb);
 vec3 b=a*.5+.25*(texture2D(tImage,vUv+dir*-.5).rgb+texture2D(tImage,vUv+dir*.5).rgb);
 float lb=lum(b);
 // Opposite slopes cancel the FXAA direction on subpixel mullions.
 vec3 filtered=(lb<lMin||lb>lMax)?a:b;
 float repeated=abs(lM-.25*(lNW+lNE+lSW+lSE));
 float flatDir=1.-smoothstep(.12,.58,length(dir/uTexel));
 float strength=.46*flatDir*smoothstep(.05,.26,repeated);
 if(strength>.001){
   vec2 h=uTexel*.5;
   vec3 box=.25*(texture2D(tImage,vUv+h).rgb+texture2D(tImage,vUv-h).rgb+
     texture2D(tImage,vUv+vec2(h.x,-h.y)).rgb+texture2D(tImage,vUv+vec2(-h.x,h.y)).rgb);
   filtered=mix(filtered,box,strength);
 }
 gl_FragColor=vec4(filtered,1.);
}`
});

/* sky / PMREM environment */
// Fast gradient sky shader for PMREM (no 5-octave procedural clouds or stars)
const RT_ENV_SKY_FRAG = `
varying vec3 vSkyDir;
uniform vec3 uSunDir,uZenith,uHorizon,uGround,uSunColor;
uniform float uNight,winter,dusk;
void main(){
 vec3 r=normalize(vSkyDir);
 float y=r.y;
 float t=pow(1.-clamp(y,0.,1.),4.2);
 vec3 col=mix(uZenith,uHorizon,t);
 float below=smoothstep(0.,-.14,y);
 col=mix(col,uGround,below);
 float sd=max(dot(r,uSunDir),0.);
 float sunVis=smoothstep(-.16,.08,uSunDir.y);
 col+=uSunColor*(pow(sd,24.)*.35+pow(sd,6.)*.10)*sunVis*(1.-below);
 col=mix(col,mix(vec3(.74,.79,.83),vec3(.34,.46,.57),smoothstep(0.,.85,r.y)),winter*(1.-uNight)*(.82-.54*dusk));
 gl_FragColor=vec4(max(col,0.),1.);
}`;
const rtEnvSkyMat = new T.ShaderMaterial({ uniforms: rtSkyU, vertexShader: RT_SKY_VERT, fragmentShader: RT_ENV_SKY_FRAG, side: T.BackSide, depthTest: false, depthWrite: false, fog: false });
const rtEnvScene = new T.Scene();
const rtEnvSky = new T.Mesh(new T.SphereGeometry(40, 16, 8), rtEnvSkyMat);
rtEnvSky.frustumCulled = false;
rtEnvScene.add(rtEnvSky);
let rtPmrem = null, rtEnvRT = null;
function rtRefreshEnv(force = false) {
  const key = Math.floor(rtState.time * 0.5 + 0.0001);
  if (!force && !rtState.envForce && key === rtState.envKey) return;
  rtState.envKey = key; rtState.envForce = false;
  if (!rtPmrem) rtPmrem = new T.PMREMGenerator(render);
  let next = null;
  try { next = rtPmrem.fromScene(rtEnvScene, .035, .1, 120); } catch (e) { console.warn('PMREM', e); return; }
  if (rtEnvRT) rtEnvRT.dispose();
  rtEnvRT = next;
  scene.environment = rtEnvRT.texture;
  rtState.mirrorDirty = true;
}

/* shallow helpers used by the world + UI layers */
function rtDrawFrame() {
  const R = rtTargets;
  if (!R) return;
  const qp = rtPresets[rtState.q];
  const atm = rtState.atm;
  cam.updateMatrixWorld();
  const fastTurn = rtState.prevYaw != null && (Math.abs(yaw - rtState.prevYaw) + Math.abs(pitch - rtState.prevPitch) > 0.035);
  rtState.prevYaw = yaw; rtState.prevPitch = pitch;
  const rw = R.rw, rh = R.rh;
  render.info.reset();
  // update AO matrices and camera-dependent uniforms
  rtMatAo.uniforms.tDepth.value = R.scene.depthTexture;
  rtMatAo.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
  rtMatAo.uniforms.uProj.value.copy(cam.projectionMatrix);
  rtMatAo.uniforms.uTexel.value.set(1 / rw, 1 / rh);
  rtMatAo.uniforms.uRadius.value = .9 * siteScale;
  const aoMode = rtAOModes[rtState.aoMode] || rtAOModes[0];
  rtMatAo.uniforms.uIntensity.value = aoMode.intensity * (qp.ao || 0);
  rtCompU.uAOStrength.value = aoMode.blend*.8;
  rtMatAo.uniforms.uBias.value = 0.035;
  rtMatAoBlur.uniforms.tDepth.value = R.scene.depthTexture;
  rtMatAoBlur.uniforms.uTexel.value.set(1 / R.aw, 1 / R.ah);
  rtMatAoBlur.uniforms.uNear.value = cam.near; rtMatAoBlur.uniforms.uFar.value = cam.far;

  // planar water reflection (deferred on frame 0 for instant startup)
  let reflect = 0;
  const waterOn = rtState.cfg.water && qp.water > 0 && !inside && rtWater && rtWater.visible;
  if (waterOn && rtState.frameCount > 0 && rtPondInView()) {
    rtUpdateMirrorCamera(cam);
    let every = Math.max(1, qp.reflectEvery);
    // Adaptive planar cadence: a large on-screen pond refreshes at full cadence, tiny/far ponds less often.
    if (rtState.pondArea < .006) every = Math.max(every, 5);
    else if (rtState.pondArea < .025) every = Math.max(every, 3);
    let due = rtState.mirrorDirty || !rtMirrorDataReady || (rtState.mirrorFrame % every === 0);
    if (fastTurn) due = rtState.mirrorDirty || !rtMirrorDataReady || (rtState.mirrorFrame % 10 === 0);
    else if (rtState.mirrorWasFast) due = true;
    if (due) {
      rtWater.visible = false;
      hideParticles(true);
      render.shadowMap.needsUpdate = false;
      render.setRenderTarget(R.mirror);
      render.clear();
      RT_RENDER0(scene, rtMirrorCam);
      hideParticles(false);
      rtWater.visible = true;
      rtMirrorDataReady = true; rtState.mirrorHasData = true; rtState.mirrorDirty = false;
    }
    reflect = 1;
  }
  rtState.mirrorWasFast = fastTurn;
  rtState.mirrorFrame++;
  rtWaterU.tReflection.value = R.mirror.texture;
  for(const {center,uniforms} of rtBasins)uniforms.uReflect.value=center.y===rtMirrorWorldPos.y?reflect:0;
  rtWaterU.uTime.value = rtState.sec;
  rtWaterU.uSunDir.value.set(...atm.lightDir).normalize();
  rtWaterU.uSunColor.value.setRGB(atm.lightColor[0], atm.lightColor[1], atm.lightColor[2]).multiplyScalar(atm.specPower);
  rtWaterU.uSkyColor.value.setRGB(atm.hor[0], atm.hor[1], atm.hor[2]);
  rtWaterU.uDeepColor.value.setRGB(0.013, 0.052, 0.055);
  rtWaterU.uShallowColor.value.setRGB(0.04, 0.19, 0.17);
  rtWaterU.uNight.value = atm.nightW;
  rtWaterU.uTextureMatrix.value.copy(rtTextureMatrix);

  rtFountain(cam, R.rh, rtState.q, rtState.sec);
  // main HDR pass (defer shadow map bake to frame 1 so frame 0 renders immediately)
  const doShadow = rtState.frameCount > 0 && rtState.shadowNow;
  render.shadowMap.needsUpdate = doShadow;
  if (rtState.frameCount === 0 && rtState.shadowNow) rtState.shadowDirty = true;
  render.setRenderTarget(R.scene);
  RT_RENDER0(scene, cam);
  rtState.triangles = render.info.render.triangles;
  rtState.calls = render.info.render.calls;

  // GTAO-style screen-space AO (defer frame 0 so first frame renders immediately)
  const useAO = rtState.frameCount > 0 && rtState.aoMode > 0 && qp.ao > 0 && !RT_SOFT;
  if (useAO) {
    rtMatAo.uniforms.tDepth.value = R.scene.depthTexture;
    rtDrawQuad(rtMatAo, R.aoA);
    rtMatAoBlur.uniforms.tAO.value = R.aoA.texture;
    rtDrawQuad(rtMatAoBlur, R.aoB);
    rtCompU.tAO.value = R.aoB.texture; rtCompU.uAOOn.value = 1;
  } else {
    rtCompU.tAO.value = rtWhiteTex; rtCompU.uAOOn.value = 0;
  }

  // wet-ground screen-space reflections (full-resolution in MAX tier)
 // Snowy surfaces are rough frosted snow, not wet asphalt; suspend SSR in winter mode.
 const useSSR = rtState.cfg.ssr !== false && qp.ssr > 0 && R.ssr && !inside && !RT_SOFT && rainy && !snowy;
  if (useSSR) {
    const U = rtMatSsr.uniforms;
    U.tScene.value = R.scene.texture; U.tDepth.value = R.scene.depthTexture;
    U.uProj.value.copy(cam.projectionMatrix); U.uProjInv.value.copy(cam.projectionMatrixInverse);
    U.uCamWorld.value.copy(cam.matrixWorld);
    U.uTexel.value.set(1 / R.ssr.width, 1 / R.ssr.height); U.uScale.value = siteScale;
    U.uStrength.value = qp.ssr; U.uTime.value = rtState.sec;
    U.uSkyTop.value.setRGB(...atm.zen); U.uSkyHor.value.setRGB(...atm.hor);
    rtDrawQuad(rtMatSsr, R.ssr);
    rtCompU.tSsr.value = R.ssr.texture; rtCompU.uSsrOn.value = 1;
  } else { rtCompU.tSsr.value = rtWhiteTex; rtCompU.uSsrOn.value = 0; }

  // HDR bloom (defer frame 0 so first frame renders immediately)
  const useBloom = rtState.frameCount > 0 && rtState.cfg.bloom && qp.bloom > 0;
  rtCompU.tBloom.value = rtWhiteTex; rtCompU.uBloom.value = 0;
  if (useBloom) {
    rtMatPre.uniforms.tScene.value = R.scene.texture;
    rtMatPre.uniforms.uTexel.value.set(1 / rw, 1 / rh);
    rtMatPre.uniforms.uExposure.value = rtState.exposure;
    rtMatPre.uniforms.uThreshold.value = rtState.q >= 2 ? 1.18 : 1.28;
    rtDrawQuad(rtMatPre, R.down[0]);
    for (let i = 1; i < R.down.length; i++) {
      rtMatDown.uniforms.tSrc.value = R.down[i - 1].texture;
      rtMatDown.uniforms.uTexel.value.set(1 / R.down[i - 1].width, 1 / R.down[i - 1].height);
      rtDrawQuad(rtMatDown, R.down[i]);
    }
    for (let i = R.down.length - 2; i >= 0; i--) {
      const low = i === R.down.length - 2 ? R.down[R.down.length - 1] : R.up[i + 1];
      rtMatUp.uniforms.tLow.value = low.texture;
      rtMatUp.uniforms.tHigh.value = R.down[i].texture;
      rtMatUp.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
      rtDrawQuad(rtMatUp, R.up[i]);
    }
    rtCompU.tBloom.value = R.up[0].texture; rtCompU.uBloom.value = .065 * qp.bloom * (rtState.q >= 3 ? 1.16 : rtState.q >= 2 ? 1.06 : 1);
  }

  // composite to LDR and FXAA to the window
  rtCompU.tScene.value = R.scene.texture;
  rtCompU.uExposure.value = rtState.exposure;
  rtCompU.uTime.value = rtState.sec;
  rtCompU.uAspect.value = cam.aspect;
  rtCompU.uWarm.value = atm.golden;
  rtCompU.uNight.value = atm.nightW;
  rtCompU.uAOOn.value = useAO ? 1 : 0;
  rtCompU.tDepth.value = R.scene.depthTexture;
  let raysOn = rtState.cfg.rays !== false && qp.rays > 0 && !inside && !RT_SOFT && !atm.useMoon && atm.sun[1] > .015;
  if (raysOn) {
    const sp = new T.Vector3(atm.sun[0], atm.sun[1], atm.sun[2]).normalize().multiplyScalar(900).add(cam.position).project(cam);
    const sunLim = rtState.cfg.tyndall !== false ? 1.22 : 1.08;
    if (Math.abs(sp.x) < sunLim && Math.abs(sp.y) < sunLim && sp.z < 1) rtCompU.uSunScreen.value.set(sp.x * .5 + .5, sp.y * .5 + .5); else raysOn = false;
  }
  rtCompU.uRaysOn.value = raysOn ? 1 : 0; rtCompU.uRaysStrength.value = qp.rays;
  rtCompU.uTyndall.value = rtState.cfg.tyndall !== false ? 1 : 0;
  rtCompU.uRaysColor.value.setRGB(...atm.sunCol);
  rtDrawQuad(rtMatComp, R.ldr);
  rtMatFxaa.uniforms.tImage.value = R.ldr.texture;
  rtMatFxaa.uniforms.uTexel.value.set(1 / rw, 1 / rh);
  rtDrawQuad(rtMatFxaa, null);
  render.setRenderTarget(null);
  rtState.frameCount++;
}
