import * as T from 'three'
import { vec } from './geometry.js'
import { groundLevel } from './coast.js'

const icons={
  expand:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',
  shrink:'M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5',
  pause:'M8 5v14M16 5v14',
  play:'M6 4l13 8-13 8z',
  reset:'M3 4v6h6M3.5 10a8.6 8.6 0 1 1 1.3 7',
  camera:'M3 7h4l2-3h6l2 3h4q1 0 1 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 1-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  down:'m6 9 6 6 6-6',
  fog:'M3 6h12m4 0h2M2 10h6m4 0h10M4 14h12m4 0h1M3 18h4m4 0h8',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5',
  moon:'M21 14A9.5 9.5 0 0 1 10 3a9.1 9.1 0 1 0 11 11Z',
  car:'M3 10l2-5q.4-1 2-1h10q1.5 0 2 1l2 5m-18 0h18l1 2v5H2v-5l1-2ZM4 17v3m16-3v3M5 13.5h2m10 0h2',
  zoom:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5M7 10.5h7M10.5 7v7',
  drag:'M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3M2 12h20M12 2v20',
  mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0ZM12 6v4'
}
const byId=id=>document.getElementById(id)
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='pause'?3.6:1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp=T.MathUtils.clamp
const presets=[
  [[-1005,266,590],[-235,111,0]],
  [[-748,162,195],[-423,138,0]],
  [[-693,85,6],[-470,101,0]],
  [[-745,38,910],[-112,100,0]],
  [[-370,1200,1250],[0,34,0]]
]

export function controls(camera,canvas) {
  document.querySelectorAll('i').forEach(el=>el.innerHTML=icon(el.dataset.icon))
  const state={ isPaused:reduced, night:0 }
  const sliders=['fog','cars','distance'].map(byId)
  function updateSlider(el) {
    el.previousElementSibling.value=el.value+'%'
    el.parentNode.style.setProperty('--progress',el.value+'%')
    state[el.id]=el.valueAsNumber/100
  }
  const target=vec(), orbit=new T.Spherical()
  const min=45, max=2280
  let transition, base=34
  function distance(value) {
    orbit.radius=clamp(value,min,max)
    sliders[2].value=Math.round(100*(orbit.radius-min)/(max-min))
    updateSlider(sliders[2])
  }
  for (const el of sliders) {
    updateSlider(el)
    el.oninput=()=>{
      updateSlider(el)
      if (el.id==='distance') {
        transition=null
        distance(min+state.distance*(max-min))
      }
    }
  }
  const menu=byId('presets')
  const trigger=byId('camera')
  function toggleMenu(isOpen){
    trigger.setAttribute('aria-expanded',isOpen)
    menu.hidden=!isOpen
  }
  function select(index,immediate=false) {
    const angle=index===2 ? 53 : index===3 ? 32 : 34
    const [position,point]=presets[index]
    const offset = vec(...position).sub(vec(...point))
    const to = new T.Spherical().setFromVector3(offset)
    to.theta=orbit.theta+Math.atan2(Math.sin(to.theta-orbit.theta),Math.cos(to.theta-orbit.theta))
    if (immediate || reduced) {
      base=angle
      target.set(...point)
      orbit.copy(to)
      distance(to.radius)
      transition=null
    } else {
      transition={ oldAngle:base,angle,from:orbit.clone(),anchor:target.clone(),to,point:vec(...point),start:performance.now() }
    }
    toggleMenu(false)
    trigger.querySelector('span').textContent=menu.children[index].textContent
    Array.from(menu.children).forEach((b,i)=>b.setAttribute('aria-pressed',index===i))
  }
  select(0,true)
  Array.from(menu.children).forEach((button,i)=>button.onclick=()=>{ select(i); trigger.focus() })
  trigger.onclick=()=>toggleMenu(menu.hidden)
  document.addEventListener('pointerdown',e=>{ if (!e.target.closest('.views')) toggleMenu(false) })
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !menu.hidden) { toggleMenu(false); trigger.focus() }
  })
  byId('home').onclick=()=>select(0)
  function setNight(isNight) {
    state.night=Number(isNight)
    document.body.classList.toggle('night',isNight)
    byId('sun').setAttribute('aria-pressed',!isNight)
    byId('moon').setAttribute('aria-pressed',isNight)
  }
  byId('sun').onclick=()=>setNight(false)
  byId('moon').onclick=()=>setNight(true)
  function setAction(id,title,name){
    const el=byId(id)
    el.title=title
    el.setAttribute('aria-label',title)
    el.innerHTML=icon(name)
  }
  function pause(isPaused){
    state.isPaused=isPaused
    if (isPaused) setAction('play','播放动画','play')
    else setAction('play','暂停动画','pause')
  }
  pause(reduced)
  byId('play').onclick=()=>pause(!state.isPaused)
  const full=byId('full')
  full.hidden=!document.fullscreenEnabled
  full.onclick=()=> document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.onfullscreenchange=()=>document.fullscreenElement ? setAction('full','退出全屏','shrink') : setAction('full','进入全屏','expand')

  const touches=new Map()
  function rotate(dx,dy) {
    transition=null
    orbit.theta-=dx*.004
    orbit.phi=clamp(orbit.phi-dy*.003,.08,2.35)
  }
  function zoom(factor) {
    transition=null
    distance(orbit.radius*factor)
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,vec(e.clientX,e.clientY,0))
  }
  canvas.onlostpointercapture=e=>touches.delete(e.pointerId)
  canvas.onpointermove=e=>{
    const old=touches.get(e.pointerId)
    if (!old) return
    const next=vec(e.clientX,e.clientY,0)
    if (touches.size===1) rotate(next.x-old.x,next.y-old.y)
    else {
      const other=[...touches.values()].find(v=>v!==old)
      zoom(old.distanceTo(other)/Math.max(1,next.distanceTo(other)))
    }
    old.copy(next)
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1 ? .045 : .0016),-.3,.3)))
  }
  canvas.onkeydown=e=>{
    const keys={ArrowRight:()=>rotate(25,0),ArrowLeft:()=>rotate(-25,0),ArrowUp:()=>rotate(0,25),ArrowDown:()=>rotate(0,-25),
      '+':()=>zoom(.9),'=':()=>zoom(.9),'-':()=>zoom(1.1),Home:()=>select(0),' ':()=>pause(!state.isPaused)}
    if (Object.hasOwn(keys,e.key)) { e.preventDefault(); keys[e.key]() }
  }

  state.update=now=>{
    if (transition) {
      const {from,to,anchor,point,start}=transition
      const t=T.MathUtils.smoothstep(now-start,0,1050)
      base=T.MathUtils.lerp(transition.oldAngle,transition.angle,t)
      target.lerpVectors(anchor,point,t)
      orbit.theta=T.MathUtils.lerp(from.theta,to.theta,t)
      orbit.phi=T.MathUtils.lerp(from.phi,to.phi,t)
      distance(T.MathUtils.lerp(from.radius,to.radius,t))
      if (t===1) transition=null
    }
    camera.position.setFromSpherical(orbit).add(target)
    const {x,z}=camera.position
    camera.position.y=Math.max(6,groundLevel(x,z)+22,camera.position.y)
    if (Math.abs(z)<23 && Math.abs(x)<1240 && camera.position.y>60) {
      camera.position.y=Math.max(81,camera.position.y)
    }
    camera.lookAt(target)
    document.body.classList.toggle('aerial',orbit.phi<1.05)
    const fov=Math.min(88,2*Math.atan(Math.tan(base*Math.PI/360)*Math.max(1,1.43/camera.aspect))*180/Math.PI)
    if (camera.fov!==fov) {
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
  }
  return state
}
