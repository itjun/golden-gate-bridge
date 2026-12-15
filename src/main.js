import * as T from 'three'
import { buildBridge } from './bridge.js'
import { buildCoast } from './coast.js'
import { createBay } from './bay.js'
import { ships, traffic, gulls } from './motion.js'
import { controls } from './controls.js'

const canvas=document.querySelector('canvas')
let renderer
try {
  renderer=new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'})
} catch (error) {
  document.getElementById('error').hidden=false
  throw error
}
const camera=new T.PerspectiveCamera(34,1,.9,18000)
const scene=new T.Scene()
scene.fog=new T.FogExp2(0xd6ecf6,.00035)
const sun=new T.DirectionalLight(0xffecd1,2.26)
sun.position.set(-.42,1,-.50)
const fill=new T.DirectionalLight(0xffdec6,1.34)
fill.position.set(-.2,.25,1)
scene.add(fill)
const ambient=new T.HemisphereLight(0xeaf6ff,0xd6bfb8,1.84)
scene.add(sun,ambient)
const bridge=buildBridge(scene)
const windows=buildCoast(scene)
const moveCars=traffic(scene)
const fleet=ships(scene)
const fly=gulls(scene)
const render=createBay(scene,renderer,fleet.boats)
const state=controls(camera,canvas)
let pausedView=''
function resize() {
  pausedView=''
  renderer.setPixelRatio(Math.min(devicePixelRatio*1.15,2))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
window.addEventListener('resize',resize)
resize()

const dayColor=new T.Color(0xc9e6f7), nightColor=new T.Color(0x304569)
let last=performance.now(), time=0, night=0
function frame(now) {
  const dt=T.MathUtils.clamp((now-last)/1000,0,.12)
  last=now
  if (!state.isPaused) time+=dt
  state.update(now)
  night+=T.MathUtils.clamp(state.night-night,-dt*1.55,dt*1.55)
  if (state.isPaused) {
    const view=[...camera.position,...camera.quaternion,camera.fov,state.fog,state.cars,night].join(',')
    if (view===pausedView) return
    pausedView=view
  } else {
    pausedView=''
  }
  windows.visible=bridge.night.visible=night>.44
  bridge.mesh.material.emissive.setRGB(.95*night,.094*night,.013*night)
  sun.intensity=2.13-1.94*night
  fill.intensity=1.34-1.21*night
  ambient.intensity=1.75-1.41*night
  scene.fog.color.copy(dayColor).lerp(nightColor,night)
  scene.fog.density=.00029+.00047*state.fog
  moveCars(time,state.cars)
  fleet.update(time)
  fly(time)
  render(camera,time,night,state.fog)
}
renderer.setAnimationLoop(frame)
