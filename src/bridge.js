import * as T from 'three'
import { Batch, vec } from './geometry.js'

export const deck = 76
const steel = 0xe73e21, edge = 0xff5426, shade = 0xa82819
const concrete = 0xb6aea1
const sides = [-1,1]
const towerX = 470

function tower(b, lamps, x) {
  b.round(x,2,0,25,9,43,0x898784)
  b.round(x,6,0,24,2,42,0xe4d4ba)
  b.box(x,10,0,32,8,60,concrete)
  b.box(x,14,0,33,1.5,61,0xe7dac6)
  for (const s of sides) {
    const z = s*19
    b.box(x,16,z,24,4,17,shade)
    for (const [base,top,w,d] of [[18,72,19,13],[72,143,16,11],[143,198,14,10],[198,228,12,9]]) {
      const y = (base+top)/2
      b.box(x,y,z,w,top-base,d,steel)
      for (const sign of sides) {
        b.box(x+sign*(w/2-.9),y,z,2.3,top-base,d+1.4,edge)
        b.box(x+sign*w*.18,y,z,1.1,top-base,d+.6,0xf74821)
        b.box(x,y,z+sign*d*.26,w+1.1,top-base,1,0xff5629)
      }
    }
    b.box(x,228,z,14,2,11,shade)
    b.box(x,230,z,9,3,8,steel)
    lamps.box(x,232,z,2,1.6,2,0xff3021)
  }
  for (const [y,w,h] of [[40,15,8],[69,18,9],[110,13,7],[143,12,7],[173,11,7],[199,10,7],[222,10,8]]) {
    b.box(x,y,0,w,h,36,steel)
    for (const s of sides) {
      b.box(x,y+s*(h/2-.45),0,w+1.5,1,34,s>0 ? edge : shade)
      b.beam(vec(x,y-h/2+1,s*9),vec(x,y-h/2-6,s*16),w-.3,steel,2.5)
    }
  }
}

function cables(b,glow) {
  function height(x) {
    const u = Math.abs(x)/towerX
    if (u <= 1) return 87+138*u*u
    const f = (Math.abs(x)-towerX)/310
    return 225-178*f+33*f*f
  }
  for (const side of sides) {
    const z = side*18
    for (const [left,right,segments] of [[-780,-470,25],[-470,470,78],[470,780,25]]) {
      for (let i=0;i<segments;i++) {
        const x = left+(right-left)*i/segments
        const end = left+(right-left)*(i+1)/segments
        const a = vec(x,height(x),z), c = vec(end,height(end),z)
        b.beam(a,c,1.97,edge,1.97,true)
        if (i === 0) continue
        if (i%2===0) glow.push(x,height(x)+2.1,z)
        b.box(x,height(x)-1,z,2,3.6,4.5,0xcc351b)
        b.box(x,(height(x)+deck)/2,z,.79,height(x)-deck,.79,0xbe301d)
      }
    }
  }
}

export function buildBridge(scene) {
  const b = new Batch(), lights = new Batch()
  b.box(0,deck-1,0,2480,2,37,shade)
  b.box(0,deck-.35,0,2480,.75,32,0x4b5362)
  b.box(0,deck+.33,0,2480,.7,.52,0xe8c79b)
  const glow=[]
  for (const s of sides) {
    for (const side of sides) glow.push(towerX*s,233,19*side)
    tower(b,lights,towerX*s)
    b.box(780*s,36,0,45,76,49,concrete)
    b.box(780*s,69,0,49,9,53,0xd6c7ad)
    for(let x=860;x<1200;x+=80) {
      b.box(x*s,36,0,8,73,32,concrete)
      b.box(x*s,64,0,14,7,38,concrete)
    }
    const z=s*17.8
    b.box(0,deck+.1,z,2480,.6,5.6,0xb09884)
    b.box(0,deck-.5,z,2480,2.1,6,steel)
    b.box(0,deck-10,z,2480,1.8,2.3,steel)
    b.box(0,deck+1.5,z+s*2,2480,1,1,edge)
    b.box(0,deck+.3,s*14.8,2480,.8,.65,0xede4cb)
    for (let x=-1240;x<1240;x+=10) {
      b.box(x,deck-5,z,1,9,1,shade)
      b.beam(vec(x,deck-9,z),vec(x+5,deck-1,z),1,steel)
      b.beam(vec(x+5,deck-1,z),vec(x+10,deck-9,z),1,steel)
      b.box(x,deck+.9,z+s*2,.55,1.5,.6,steel)
      for (const lane of [5,10]) b.box(x,deck+.05,s*lane,4,.035,.2,0xfbf7e8)
      if (s===1) b.box(x,deck-9,0,1,1.4,35,shade)
      if (x%40 === 0) {
        b.box(x,deck+4.5,s*14.5,.43,9,.43,steel)
        b.beam(vec(x,deck+9,s*14.5),vec(x,deck+10,s*12),.5,steel)
        glow.push(x,deck+9.55,s*11.6)
        lights.box(x,deck+10,s*11.6,1.2,.65,1.7,0xffdf87)
      }
    }
  }
  cables(b,glow)
  const mesh = b.mesh()
  // 桥上的薄雾随距离增加得慢一些，拉远后仍能分辨桥跨。
  mesh.material.onBeforeCompile = shader => {
    shader.vertexShader='varying float facing;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      facing = abs(normal.x)*.6+abs(normal.z);
    `)
    shader.fragmentShader = 'varying float facing;\n'+shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', `
      float paint = step(vColor.g * 2.0, vColor.r);
      vec3 totalEmissiveRadiance = emissive * paint * (.28 + .72 * facing) * vColor.r;
    `).replace('#include <fog_fragment>',
      T.ShaderChunk.fog_fragment.replace('fogColor, fogFactor','fogColor, fogFactor * 0.55'))
  }
  const night = lights.mesh(new T.MeshBasicMaterial({ vertexColors:true }))
  const bulbs=new T.BufferGeometry()
  bulbs.setAttribute('position',new T.Float32BufferAttribute(glow,3))
  const halos=new T.Points(bulbs,new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(13000./max(1.,-v.z),9.,48.);
      }`,
    fragmentShader:`
      void main(){
        float d=length(gl_PointCoord-.5);
        float halo=exp(-d*9.) + .9*exp(-d*d*230.);
        gl_FragColor=vec4(1.,.78,.33,halo);
      }`
  }))
  night.add(halos)
  scene.add(mesh,night)
  return { mesh, night }
}
