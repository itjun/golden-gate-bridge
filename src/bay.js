import * as T from 'three'
import { random, vec } from './geometry.js'

// 可平铺的噪声贴图，云、波纹和尾流各自按世界坐标采样。
function seaNoise() {
  const n = 512, data = new Uint8Array(n*n*4)
  for(let i=0;i<data.length;i++) data[i]=random()*256
  const tex = new T.DataTexture(data,n,n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

const vertexShader = `
varying vec3 world;
void main(){
  vec4 p = modelMatrix * vec4(position,1.);
  world = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`
const shared = `
varying vec3 world;
uniform sampler2D grain;
uniform float time, night, fog;
uniform vec3 haze;
vec4 noise4(vec2 p){
  return texture2D(grain,p / 512.);
}
float fractal(vec2 p){
  return .5*noise4(p).r+.27*noise4(p*2.3).g+.15*noise4(p*5.).b+.08*noise4(p*11.).a;
}
`

const skyShader = shared + `
void main(){
  vec3 d=normalize(world-cameraPosition);
  float h=max(.0,d.y);
  vec3 zenith=mix(vec3(.135,.56,.91),vec3(.025,.057,.151),night);
  float clear=1.-.65*fog;
  vec3 sky=mix(haze,zenith,(1.-exp(-h*6.7))*clear);
  vec2 p=d.xz/(h+.05);
  float clouds=fractal(p*vec2(1.95,1.52)+time*.012);
  float wisps=fractal(p*vec2(3.,8.)-time*.01);
  float cover=smoothstep(.49,.70,clouds*.83+wisps*.17)*smoothstep(.009,.125,h);
  sky=mix(sky,mix(vec3(1.,.994,.96),vec3(.20,.26,.38),night),clear*(cover*.89+.16*smoothstep(.5,.75,wisps)));
  vec2 cell=vec2(atan(d.x,d.z),asin(d.y))*84.;
  float star=step(.93,noise4(floor(cell)+.5).r)*(1.-smoothstep(.02,.13,length(fract(cell)-.5)));
  sky+=night*star*smoothstep(.04,.4,h)*.55;
  gl_FragColor=vec4(sky,1.);
}`

const waterShader = shared + `
uniform vec4 boats[BOAT_COUNT];
uniform vec2 resolution;
uniform sampler2D mirror;
float boxMask(vec2 p, vec2 size, float softness){
  vec2 edge=abs(p)-size;
  return 1.-smoothstep(-softness,softness,max(edge.x,edge.y));
}
float bridgeShadow(vec2 p) {
  // 把日光方向投影到同一个水平面，阴影边缘不依赖相机的深度精度。
  float shade=boxMask(p+vec2(-32.,-38.),vec2(1150.,21.),5.);
  vec2 q = p;
  q.x -= sign(p.x)*470.;
  float pier=1.-smoothstep(.87,1.23,length(q/vec2(29.,47.)));
  for(int i=-1;i<=1;i+=2) {
    vec2 leg=q-vec2(0.,float(i)*19.);
    float t=clamp(leg.y/.5,0.,227.);
    leg-=vec2(.42,.5)*t;
    shade=max(shade,boxMask(leg,vec2(11.,6.),4.));
  }
  for (int i=0;i<5;i++){
    float crossbar=109.+float(i)*29.;
    shade=max(shade,boxMask(q-vec2(.42,.5)*crossbar,vec2(7.,19.),4.));
  }
  return max(shade,pier);
}
float wake(vec2 p, vec4 boat, float ns) {
  vec2 rel = p-boat.xy;
  float l=boat.w;
  float aft=-rel.y*boat.z/l+.32;
  float lateral=abs(rel.x)/l;
  float edge=.1+max(aft,0.)*.22;
  float v=abs(lateral-edge+.113*(ns-.5));
  float fw = .016 + min(.08,.52*fwidth(rel.x)/l);
  float rim = 1.-smoothstep(.013,.045+fw,v);
  float spray = 1.-smoothstep(.02,edge+.04,lateral);
  float stripe = .5+.5*sin(54.*v-3.*time+ns*3.);
  float crest = (.78*rim+.52*spray*stripe)*(.24+ns);
  float propeller = (1.-smoothstep(.024,.14+max(aft,0.)*.07,lateral))*(.23+ns)*smoothstep(.63,.89,aft);
  float foam = (crest+propeller)*smoothstep(-.21,.33,aft)*(1.-smoothstep(.8,4.6,aft));
  return clamp(foam,0.,1.);
}
void main(){
  vec2 p=world.xz;
  vec3 eye=cameraPosition-world;
  float dist=length(eye);
  float grazing=1.-clamp(eye.y/dist,0.,1.);
  vec2 uv=vec2(dot(p,vec2(.66,.76)),dot(p,vec2(-.76,.66)));
  float t=time*.59;
  vec4 broad=noise4(uv/vec2(85.,42.)+t*.04);
  vec4 mid=noise4(uv/vec2(12.,3.2)+broad.rg*.92+t*.27);
  vec4 small=noise4(uv/vec2(4.2,1.3)+mid.rg*.74-t*.52);
  float sea=fractal(p*.005+time*.005);
  float ripple=dot(mid.rb+small.ga-1.,vec2(.43,.57));
  vec3 deep=vec3(.024,.346,.48);
  vec3 blue=vec3(.115,.63,.69);
  vec3 color=mix(deep,blue,.08+.46*sea+.55*(broad.b-.5)+ripple*.44);
  color=mix(color,vec3(.36,.70,.80),pow(grazing,4.)*.93);
  float light=smoothstep(.45,.78,ripple+.24*(broad.g-.5));
  color+=light*vec3(.59,.56,.51);
  vec2 screen=gl_FragCoord.xy/resolution;
  vec2 warp=(mid.rg+small.ba-1.)*vec2(.012,.048);
  vec4 reflection=texture2D(mirror,vec2(screen.x,1.-screen.y)+warp);
  vec3 reflected=pow(max(reflection.rgb,vec3(0.)),vec3(.4545));
  color=mix(color,reflected,.38*reflection.a);
  float shade=bridgeShadow(p);
  color*=1.-shade*.33;
  float foam=0.;
  for (int i=0;i<BOAT_COUNT;i++){
    foam=max(foam,wake(p,boats[i],small.r*.83+mid.g*.17));
    vec2 hull=(p-boats[i].xy)/boats[i].w;
    color*=.69+.31*smoothstep(.82,1.25,length(hull/vec2(.158,.58)));
  }
  float surf=abs(length(vec2(abs(p.x)-470.,p.y)/vec2(26.,44.))-1.07);
  foam=max(foam,(1.-smoothstep(.02,.22,surf))*mid.b);
  color=mix(color,vec3(.94,.99,1.),foam);
  color*=mix(vec3(1.),vec3(.26,.31,.44),night);
  color+=night*foam*vec3(.16,.22,.27);
  color+=night*reflection.a*reflected*vec3(.44,.23,.13);
  float air=dist*(.00027+.00032*fog);
  color=mix(color,haze,1.-exp(-air*air));
  gl_FragColor=vec4(color,1.);
}`

export function createBay(scene,renderer,boats) {
  const target = new T.WebGLRenderTarget(768,512)
  const reflected = new T.PerspectiveCamera()
  const uniforms = {
    grain:{ value:seaNoise() }, time:{value:0}, night:{value:0}, fog:{value:0},
    haze:{value:vec()}, mirror:{value:target.texture}, resolution:{value:new T.Vector2()},
    boats:{value:boats.map(()=>new T.Vector4())}
  }
  const sky = new T.Mesh(new T.SphereGeometry(15000,48,24),
    new T.ShaderMaterial({vertexShader,fragmentShader:skyShader, uniforms,side:T.BackSide,depthWrite:false}))
  const water = new T.Mesh(new T.PlaneGeometry(28000,28000),
    new T.ShaderMaterial({vertexShader,fragmentShader:waterShader,uniforms,defines:{BOAT_COUNT:boats.length}}))
  water.rotation.x = -Math.PI/2
  scene.add(sky,water)
  const look = vec()
  return (camera,time,night,fog)=>{
    sky.position.copy(camera.position)
    uniforms.time.value=time
    uniforms.night.value=night
    uniforms.fog.value=fog
    const tint=scene.fog.color.clone().convertLinearToSRGB()
    uniforms.haze.value.set(tint.r,tint.g,tint.b)
    renderer.getDrawingBufferSize(uniforms.resolution.value)
    boats.forEach(({model,dir,length},i)=>{
      uniforms.boats.value[i].set(model.position.x,model.position.z,dir,length)
    })
    // 与主相机共用投影，倒影只渲染到较小的离屏缓冲区。
    reflected.projectionMatrix.copy(camera.projectionMatrix)
    reflected.position.copy(camera.position)
    reflected.position.y *= -1
    camera.getWorldDirection(look)
    look.y *= -1
    reflected.lookAt(look.add(reflected.position))
    sky.visible = water.visible = false
    renderer.setRenderTarget(target)
    renderer.render(scene,reflected)
    renderer.setRenderTarget(null)
    sky.visible = water.visible = true
    renderer.render(scene,camera)
  }
}
