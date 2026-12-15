import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'

const bundle = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, target: 'es2022' })
const css = await readFile('src/style.css','utf8')
const license = await readFile('LICENSE','utf8')
const threeLicense = await readFile('node_modules/three/LICENSE','utf8')
const html = (await readFile('src/index.html','utf8'))
  .replace('</head>', () => `<!-- ${license} -->\n<!-- ${threeLicense} -->\n</head>`)
  .replace('/* styles */', () => css)
  .replace('/* app */', () => bundle.outputFiles[0].text.replaceAll('</script', '<\\/script'))
await mkdir('dist', {recursive:true})
await writeFile('dist/index.html', html)
if (process.argv.includes('--serve')) {
  createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8')
    response.end(html)
  }).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173'))
}
