import * as T from 'three'

let seed = 7285
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export const pick = colors => colors[Math.floor(random() * colors.length)]
export const vec = (x, y, z) => new T.Vector3(x,y,z)

const cube = new T.BoxGeometry()
const pebble = new T.IcosahedronGeometry(1)
const cylinder = new T.CylinderGeometry(1, 1, 1, 10)
const cone = new T.ConeGeometry(1, 1, 6)
const up = vec(0,1,0)

// 同一组静态物体合到一次绘制，保留各个面的法线和颜色。
export class Batch {
  positions = []
  normals = []
  colors = []
  indices = []

  shape(base, center, scale, color, rotation = new T.Quaternion()) {
    const { position, normal } = base.attributes
    const start = this.positions.length / 3
    const transform = new T.Matrix4().compose(center,rotation,scale)
    const lighting = new T.Matrix3().getNormalMatrix(transform)
    const p = vec()
    const c = new T.Color(color)
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(transform)
      this.positions.push(p.x,p.y,p.z)
      p.fromBufferAttribute(normal,i).applyNormalMatrix(lighting)
      this.normals.push(p.x,p.y,p.z)
      this.colors.push(c.r,c.g,c.b)
    }
    if (base.index) {
      for (const i of base.index.array) this.indices.push(start+i)
    } else {
      for (let i=0;i<position.count;i++) this.indices.push(start+i)
    }
  }
  box(x,y,z, w,h,d, color) {
    this.shape(cube, vec(x,y,z), vec(w,h,d), color)
  }
  rock(x,y,z, w,h,d, color) {
    const rot = new T.Quaternion().setFromAxisAngle(up, random()*6)
    this.shape(pebble,vec(x,y,z),vec(w,h,d),color,rot)
  }
  round(x,y,z, w,h,d,color, isCone=false) {
    this.shape(isCone ? cone : cylinder,vec(x,y,z),vec(w,h,d),color)
  }
  beam(a,b,width,color,depth=width,isPipe=false) {
    const diff = b.clone().sub(a)
    const q = new T.Quaternion().setFromUnitVectors(up,diff.normalize())
    this.shape(isPipe ? cylinder : cube,a.clone().lerp(b,.5),vec(width,a.distanceTo(b),depth),color,q)
  }
  triangle(a,b,c,color) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const tint = new T.Color(color)
    for (const p of [a,b,c]) {
      this.indices.push(this.positions.length/3)
      this.positions.push(p.x,p.y,p.z)
      this.normals.push(n.x,n.y,n.z)
      this.colors.push(tint.r,tint.g,tint.b)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setIndex(this.indices)
    for (const [name,values] of [['position',this.positions],['normal',this.normals],['color',this.colors]]) {
      g.setAttribute(name,new T.Float32BufferAttribute(values,3))
    }
    return g
  }
  mesh(material=new T.MeshLambertMaterial({vertexColors:true})) {
    return new T.Mesh(this.geometry(),material)
  }
}
