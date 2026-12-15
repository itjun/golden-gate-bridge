import * as T from 'three'
import { Batch, vec, random, pick } from './geometry.js'

const { sin, cos, exp, abs, max, min } = Math
const hill = (x,z) => exp(-x*x-z*z)
const grass = [0x9b9d51,0x858f46,0x77843f,0xa6a254,0xbbab64]
const stone = [0x886c56,0xa08064,0xb4906f,0x756556,0xc49f75]
const foliage = [0x355a3e,0x204b3b,0x537437,0x406635,0x274e38]
const chalk = [0xd6c6ae,0xe4d8c3,0xb6b6a4,0xc69f7c,0xf3e7db]

function tree(batch,x,y,z,h) {
  batch.box(x,y+h*.24,z,h*.12,h*.58,h*.12,0x544337)
  if (random()<.57) {
    batch.round(x,y+h*.64,z,h*.25,h*.96,h*.26,pick(foliage),true)
    batch.round(x,y+h*.92,z,h*.19,h*.71,h*.19,pick(foliage),true)
  } else {
    batch.rock(x,y+h*.63,z,h*.53,h*.48,h*.53,pick(foliage))
  }
}

function height(x,z,s) {
  const coast = 695 - 58*hill(z/135,0) + 56*sin(z*.007+s) + 32*cos(z*.019) + 110*sin(z*.003)
  const d = x-coast
  const profile = 85*hill((x-1050)/380,(z+410)/250)
    + 160*hill((x-1460)/460,(z-530)/320)
    + 116*hill((x-1650)/400,(z+90)/340)
  const ridge = 19*sin(x*.012+z*.009) + 13*cos(x*.016-z*.012) + 9*sin(z*.031)
  let h = min(d*.64,56+profile+ridge)
  if (s===1) h = min(h, 92 + 22*sin(z*.005), 45+(z+620)*.24)
  else h = min(h, 54+(515-z)*.48, 88+(z+1230)*.55)
  if (abs(z)<90) h = min(h, 62+max(0,abs(z)-30)*.36)
  return max(-8,h)
}

export function groundLevel(x,z) {
  if (Math.abs(x)<420 || Math.abs(x)>2340 || z< -1500 || z>1660) return -30
  return height(Math.abs(x),z,Math.sign(x))
}

function headland(s) {
  const b = new Batch()
  const grid = []
  for (let i=0;i<=59;i++) {
    const row = []
    for (let j=0;j<=108;j++) {
      const x = 415+i*32+random()*21, z = -1500+j*29+random()*20
      const y = height(x,z,s)
      const p = vec(s*x,y+random()*7-4,z)
      row.push(p)
      if (y>0 && y<26) {
        for (let n=0;n<2;n++) {
          const size = 3+random()*12
          b.rock(s*(x-21-random()*22),1,z+random()*40,size*1.6,size*.72,size, pick(stone))
        }
      }
      if (y>38 && abs(z)>46 && i<43) {
        const forest = sin(x*.032)*sin(z*.025)+.38*cos(z*.06+x*.017)
        if (forest>.29) {
          for (let n=0;n<2;n++) {
            const tx = x+random()*23-12, tz = z+random()*24-12
            tree(b,s*tx,height(tx,tz,s)-3,tz,10+random()*17)
          }
        } else if (s===1 && random()<.4) {
          b.box(x,y,z,20,14+random()*20,17,pick(chalk))
        }
      }
    }
    grid.push(row)
  }
  function face(a,c,d) {
    if (max(a.y,c.y,d.y)<0) return
    const drop = max(a.y,c.y,d.y)-min(a.y,c.y,d.y)
    const tint = drop>19 || (a.y+c.y+d.y)<65 ? pick(stone) : pick(grass)
    if (s>0) b.triangle(a,c,d,tint)
    else b.triangle(a,d,c,tint)
  }
  for(let i=1;i<grid.length;i++) for(let j=1;j<grid[i].length;j++) {
    const a=grid[i-1][j-1], c=grid[i-1][j], d=grid[i][j-1], e=grid[i][j]
    face(a,c,d)
    face(c,e,d)
  }
  const land=b.mesh()
  land.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>',
      T.ShaderChunk.fog_fragment.replace('fogColor, fogFactor','fogColor, min(.87, fogFactor)'))
  }
  return land
}

function skyline(scene) {
  const b = new Batch(), windows = new Batch()
  b.round(2740,-3,-1370,1210,17,2060,0x72877b)
  const towers = [0x87a1b2,0x65849e,0x91a1a8,0x899298,0x597488,0xc3bfb3]
  for (let i=0;i<1880;i++) {
    const x = 1820+random()*1220, z = -2870+random()*2950
    const core = hill((x-2380)/530,(z+1180)/590)
    const h=16+random()*45+core*(24+random()**3*167)
    const w=16+random()*31
    b.box(x,h*.5-2,z,w,h+6,w*.89,h>79 ? pick(towers):pick(chalk))
    if (h>90) {
      b.box(x,h+6,z,w*.76,12,w*.65,pick(towers))
      for(let j=47;j<h-4;j+=8) {
        if (random()<.6) {
          windows.box(x-w*.5-.2,j,z,.65,2.9,w*.63,0xffd18b)
          windows.box(x,j,z+w*.445+.2,w*.54,2.5,.65,0xffeec5)
        }
      }
    }
  }
  b.round(2230,133,-1040,42,266,42,0x688da6)
  b.round(2230,273,-1040,38,36,38,0x9bbbbf)
  b.round(2230,294,-1040,31,11,31,0xacc5ce)
  b.round(2050,144,-1380,44,277,44,0xe1dbcb,true)
  b.box(2050,127,-1380,14,207,15,0xddd4bb)
  b.box(2050,276,-1380,3,47,3,0xcad6d8)
  for (let y=30; y<267;y+=9) windows.round(2230,y,-1040,42.6,2.1,42.6,0xb7dffc)
  windows.round(2230,293,-1040,36,9,36,0xfff1bd)
  const lights = windows.mesh(new T.MeshBasicMaterial({vertexColors:true,fog:false}))
  const city=b.mesh()
  city.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>',
      T.ShaderChunk.fog_fragment.replaceAll('vFogDepth','(vFogDepth * .76)'))
  }
  scene.add(city,lights)
  return lights
}

export function buildCoast(scene) {
  scene.add(headland(-1),headland(1))
  const b = new Batch()
  // 用连续的山脊围住海湾，避免远处出现突兀的垂直切面。
  const ridges = new Batch()
  for(let layer=0; layer<3;layer++) {
    let left,top
    for (let i=0;i<=280;i++) {
      const a=i*Math.PI/140, r=3140+layer*1040
      const h=132+layer*84+sin(a*8+layer)*65+cos(a*17)*34+sin(a*24+layer)*22
      const foot=vec(r*cos(a),-36,r*sin(a))
      const crest=vec((r+480)*cos(a),h+random()*29,(r+480)*sin(a))
      if (i>0) {
        const tone=[0x567b90,0x68889e,0x8aa5b2][layer]
        ridges.triangle(left,foot,top,tone)
        ridges.triangle(top,foot,crest,tone)
      }
      left=foot
      top=crest
    }
  }
  const hills = ridges.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  hills.material.onBeforeCompile = shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
      T.ShaderChunk.fog_fragment.replaceAll('vFogDepth','(vFogDepth * .84)'))
  }
  scene.add(hills)
  // 海湾中的小岛、灯塔和沿岸建筑。
  b.round(130,4,-1450,196,23,87,0x967d61)
  b.round(130,16,-1450,183,9,72,0x87905b)
  for(let i=0;i<32;i++) b.rock(15+random()*277,3,-1385+random()*48,24,11,24,pick(stone))
  b.box(104,28,-1454,128,17,35,0xc4b59b)
  b.box(33,26,-1454,39,12,28,0xf2dbc4)
  b.round(41,46,-1430,5,37,5,0xfcedcf)
  b.round(41,65,-1430,6,5,6,0x493e38)
  for (let i=0;i<26;i++) tree(b,168+random()*94,20,-1440+random()*41,15+random()*12)
  scene.add(b.mesh())
  return skyline(scene)
}
