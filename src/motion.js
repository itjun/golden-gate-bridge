import * as T from 'three'
import { Batch, pick, random, vec } from './geometry.js'
import { deck } from './bridge.js'

function car(isTruck) {
  const b = new Batch()
  const paint=pick([0xe8e3da,0xeff6ef,0xbdc8cd,0x26486b,0x353947,0xffaa22,0xe44b2b,0x6fa9c7])
  b.box(0,.026,.15,isTruck ? 9.7 : 6.8,.02,3.32,0x252936)
  b.box(0,.68,0,6.3,1.02,2.76,paint)
  b.box(.12,1.48,0,3.95,.93,2.54,0x253448)
  b.box(.02,2,0,3.75,.21,2.6,paint)
  if (isTruck) {
    b.box(-2.4,2.04,0,6.7,3.4,3.07,0xf6efe0)
    b.box(2.16,1.48,0,2.6,1.81,2.9,paint)
    b.box(2.29,2.14,0,2.45,.82,2.97,0x264259)
  }
  for(const s of [-1,1]) {
    b.box(-.1,1.56,s*1.28,.18,.88,.09,paint)
    b.box(3.17,.93,s*.94,.07,.32,.59,0xfff9cf)
    b.box(-3.17,.93,s*.94,.07,.32,.59,0xff3118)
    for(const x of [-2,2]) b.box(x,.38,s*1.31,1.05,.73,.31,0x192431)
  }
  return b.geometry()
}

export function traffic(scene) {
  const material = new T.MeshLambertMaterial({vertexColors:true})
  material.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', `
      float lamp = step(.99, vColor.r) * step(.93, vColor.g) * step(vColor.b, .68);
      float tail = step(.87,vColor.r) * step(vColor.g,.066);
      vec3 totalEmissiveRadiance = (lamp + tail)*vColor.rgb;
    `)
  }
  const fleets=Array.from({length:12},(_,i)=>{
    const mesh = new T.InstancedMesh(car(i===1),material,420)
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  })
  const cars = Array.from({length:420},(_,i)=>{
    const lane=i%6
    const dir=lane<3 ? 1 : -1
    return {
      fleet:pick(fleets),dir,
      x:(Math.floor(i/6)*34+random()*16+lane*27),
      z:dir*(2.5+5*(lane%3)),
      speed:dir*(24-3*(lane%3)),
      threshold:random()
    }
  })
  const matrix=new T.Matrix4()
  return (time,amount)=>{
    for (const f of fleets) f.count=0
    for (const {fleet,x,z,dir,threshold,speed} of cars) {
      if (threshold>=amount) continue
      const pos=T.MathUtils.euclideanModulo(x+time*speed,2380)-1190
      matrix.makeRotationY(dir===1 ? 0 : Math.PI)
      matrix.setPosition(pos,deck+.08,z)
      fleet.setMatrixAt(fleet.count++,matrix)
    }
    for (const f of fleets) f.instanceMatrix.needsUpdate=true
  }
}

function ship(type) {
  const b = new Batch()
  const white=0xfff6de, glass=0x213e54
  const isCargo=type==='cargo'
  b.box(0,1.8,0,11,4,37,isCargo ? 0x20344c:white)
  b.box(0,.65,0,11.3,1.68,37.2,isCargo ? 0xc44522:0x176181)
  for(const s of [-1,1]) {
    const a=vec(s*5.5,3.8,18.5), c=vec(s*5.5,.14,18.5), d=vec(0,4.8,25)
    b.triangle(a,c,d,isCargo ? 0x20344c:white)
    b.triangle(c,vec(0,.1,23),d,isCargo ? 0x20344c:white)
    b.triangle(a,vec(0,3.8,18.5),d,white)
  }
  if (isCargo) {
    b.box(0,7,-13,9,8,6,white)
    b.box(0,10.4,-13,10,1.5,7,glass)
    b.box(0,11.3,-13,10.4,.58,7.3,white)
    b.box(0,13.4,-13,.34,4,.34,white)
    b.box(3,12.2,-15,2.1,3.1,2.2,0xd44322)
    b.box(3,13.8,-15,2.15,.76,2.24,glass)
    for (let i=0;i<5;i++) for(let j=-1;j<=1;j++) for(let k=0;k<(i===4 ? 1:2);k++) {
      b.box(j*3.5,5.05+k*2.56,-7+i*5.7,3.34,2.47,5.48,
        pick([0xc13f22,0xdf6332,0x527c8b,0x28608b,0xd99b30,0xddd4b5]))
    }
  } else if (type==='ferry') {
    for(let i=0;i<2;i++) {
      b.box(0,4.7+3*i,1,9-i*2,2,29-i*8,glass)
      b.box(0,5.8+3*i,1,10.5-i*2,.7,31-i*8,white)
      for(let z=-12+i*4;z<=14-i*4;z+=3) b.box(0,4.5+3*i,z,9.2-i*2,2,.4,white)
    }
    b.box(0,10,-6,4,3.1,4,0xeb4e28)
    b.box(0,11.8,-6,4.2,.9,4.2,glass)
    b.box(0,12,3,.45,7,.45,white)
  } else {
    b.box(0,24,0,.52,47,.52,white)
    b.triangle(vec(0,46,0),vec(0,8,0),vec(6,8,-19),0xfff9df)
    b.triangle(vec(0,40,2),vec(0,6,2),vec(5,6,20),0xffffff)
  }
  return b.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}

export function ships(scene) {
  const boats=[
    ['cargo',-125,257,1,78,5],
    ['ferry',-335,115,-1,52,10],
    ['sail',192,451,-1,30,4],
    ['sail',68,-408,1,25,3],
    ['ferry',364,-64,1,49,9],
    ['ferry',-252,-965,1,49,9],
    ['cargo',-55,1410,-1,75,7]
  ].map(([type,x,z,dir,length,speed])=>{
    const model=ship(type)
    model.scale.setScalar(length/44)
    model.position.x=x
    model.rotation.y=dir>0 ? 0:Math.PI
    scene.add(model)
    return {model,z,dir,length,speed}
  })
  return {
    boats,
    update(time){
      for (const {model,z,dir,speed} of boats) {
        model.position.z=T.MathUtils.euclideanModulo(z+speed*time*dir+1180,3130)-1180
        model.rotation.z=.018*Math.sin(time*1.4+z)
      }
    }
  }
}

export function gulls(scene) {
  const b=new Batch()
  b.triangle(vec(0,0,0),vec(3,1,1),vec(3,1,-.6),0xfaf9ee)
  b.triangle(vec(3,1,1),vec(6,0,.3),vec(3,1,-.6),0x464d56)
  const wing=b.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  const flock=Array.from({length:9},(_,i)=>{
    const bird=new T.Group()
    bird.add(wing.clone(),wing.clone())
    bird.children[0].scale.x=-1
    bird.position.set(-430+random()*120,259+random()*35,126+random()*90)
    scene.add(bird)
    return bird
  })
  return time=>flock.forEach((bird,i)=>{
    const a=time*.083+i*.14+1.15
    bird.position.x=-411+Math.sin(a)*155+i*11
    bird.position.z=43+Math.cos(a)*142+i*12
    bird.rotation.y=1.57+a
    bird.children[0].rotation.z=bird.children[1].rotation.z=.42*Math.sin(i+time*4)*Math.max(0,Math.sin(time+i))
  })
}
