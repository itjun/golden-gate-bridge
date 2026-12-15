import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const browser = await chromium.launch({channel:'chromium'})
try {
  const page = await browser.newPage({viewport:{width:1200,height:760}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if (msg.type()==='error') errors.push(msg.text())})
  await page.goto(pathToFileURL('dist/index.html').href)
  assert.equal(await page.locator('#error').isHidden(),true)
  await page.click('#play')
  const shot=()=>page.screenshot({clip:{x:0,y:96,width:1200,height:500}})
  await page.mouse.move(20,200)
  await page.waitForTimeout(250)
  const first=await shot()
  await page.click('#moon')
  await page.waitForTimeout(1000)
  assert.ok(!(await shot()).equals(first))
  await page.click('#sun')
  for(const id of ['fog','cars','distance']){
    const input=page.locator('#'+id)
    const original=await input.inputValue()
    await input.press('End')
    const maximum=await shot()
    await input.press('Home')
    assert.ok(!(await shot()).equals(maximum),id)
    await input.fill(original)
  }
  await page.mouse.move(565,300)
  await page.mouse.down()
  await page.mouse.move(660,330,{steps:5})
  await page.mouse.up()
  await page.mouse.wheel(0,-100)
  assert.ok(!(await shot()).equals(first))
  for (const view of [1,2,3,4,0]){
    await page.click('#camera')
    const button=page.locator('#presets button').nth(view)
    await button.click()
    await page.waitForTimeout(1160)
    assert.equal(await button.getAttribute('aria-pressed'),'true')
  }
  await page.mouse.move(20,200)
  const last=await shot()
  assert.ok(last.equals(first),'暂停后返回全景未复现原画面')
  console.log('五个机位、昼夜、控制条、拖动与缩放通过，暂停后往返画面一致')
  await page.click('#full')
  await page.waitForFunction(()=>!!document.fullscreenElement)
  await page.click('#full')
  await page.waitForFunction(()=>!document.fullscreenElement)
  await page.click('#play')
  await page.waitForTimeout(300)
  assert.ok(!(await shot()).equals(first))
  for (const [width,height] of [[390,844],[320,640],[844,390]]) {
    await page.setViewportSize({width,height})
    const fits=await page.evaluate(()=>[...document.querySelectorAll('header button,section,label,input')].every(el=>{
      const r=el.getBoundingClientRect()
      return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight
    }))
    assert.ok(fits,'控制条超出窗口 '+width)
  }
  await page.setViewportSize({width:1200,height:760})

  // 只在内存中的测试构建里拿到相机和船的位置，测量实际渲染的水面像素。
  const source=await readFile('src/main.js','utf8')
  const bundle=await build({
    stdin:{contents:source.replace('renderer.setAnimationLoop(frame)',
      'window.probe={camera,canvas,fleet,frame,state,renderer}'),resolveDir:'src'},
    bundle:true,write:false
  })
  await page.goto('about:blank')
  await page.setContent(await readFile('src/index.html','utf8'))
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const samples=await page.evaluate(()=>{
    const {camera,canvas,fleet,frame,state,renderer}=window.probe
    const gl=renderer.getContext()
    const pixels=new Uint8Array(7*7*4)
    function luminance(x,z){
      const ndc=camera.position.clone().set(x,0,z).project(camera)
      const u=Math.round((1+ndc.x)*canvas.width/2)
      const v=Math.round((1+ndc.y)*canvas.height/2)
      if (u<4 || u>canvas.width-4 || v<4 || v>canvas.height-4) throw Error('取样点不在画面内')
      gl.readPixels(u-3,v-3,7,7,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let sum=0
      for(let i=0;i<pixels.length;i+=4) sum+=pixels[i]*.21+pixels[i+1]*.72+pixels[i+2]*.07
      return Math.round(sum/49)
    }
    const result=[]
    const ship=fleet.boats[0]
    let clock=performance.now()
    performance.now=()=>clock
    for(const index of [4,0]){
      document.querySelectorAll('#presets button')[index].click()
      for(let i=0;i<=32;i++){
        clock+=33
        frame(clock)
        const {x,z}=ship.model.position
        result.push([luminance(x,z-ship.length*.86),luminance(93,38),luminance(93,83)])
      }
    }
    return result
  })
  for(const [i,label] of ['船尾浪花','桥面投影','相邻水面'].entries()){
    const values=samples.map(row=>row[i])
    const delta=Math.max(...values.slice(1).map((v,n)=>Math.abs(v-values[n])))
    console.log(label,values.length+' 帧，亮度范围',Math.min(...values),Math.max(...values),'相邻帧最大差',delta)
    assert.ok(delta<35,label+'亮度跳变')
  }
  assert.ok(samples.every(([wake,shadow,sea])=>wake>sea && sea>shadow),'水面、浪花与阴影未保持明暗关系')
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
