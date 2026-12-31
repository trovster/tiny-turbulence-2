// Draws everything in public/assets/ from src/ui/logo.ts and the game itself: npm run artwork
// Needs `npm run dev` running (default http://localhost:5173/, or ARTWORK_URL), Playwright's headless Chromium (or Chrome, with
// CHROME_BIN) and ImageMagick. See docs/artwork.md.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { FAVICON, ICON, LETTERING, LOGO } from '../src/ui/logo.ts'

const ROOT = resolve(import.meta.dirname, '..'), OUT = join(ROOT, 'public/assets'), work = mkdtempSync(join(tmpdir(), 'artwork-'))
const cache = join(homedir(), 'Library/Caches/ms-playwright')
const shells = existsSync(cache) ? readdirSync(cache).filter(d => d.startsWith('chromium_headless_shell-')).sort() : []
const BIN = process.env.CHROME_BIN ?? join(cache, shells.at(-1) ?? '', 'chrome-headless-shell-mac-arm64/chrome-headless-shell')
if (!existsSync(BIN)) throw new Error('No Chrome found: set CHROME_BIN')
const base64 = file => readFileSync(join(ROOT, file)).toString('base64')
const face = `@font-face{font-family:Barlow;font-weight:900;font-style:italic;src:url(data:font/woff2;base64,${base64('node_modules/@fontsource/barlow/files/barlow-latin-900-italic.woff2')})}`

/** Takes a picture of some HTML, and saves it with ImageMagick's options. */
const draw = (file, width, height, html, ...options) => {
  const page = join(work, 'page.html'), picture = join(work, 'picture.png')
  writeFileSync(page, `<!doctype html><style>${face}body{margin:0;overflow:hidden}svg{display:block;width:100%}</style>${html}`)
  execFileSync(BIN, ['--headless', '--hide-scrollbars', '--default-background-color=00000000', '--virtual-time-budget=2000', `--window-size=${width},${height}`, `--screenshot=${picture}`, `file://${page}`], { stdio: 'ignore' })
  execFileSync('magick', [picture, ...options, '-strip', join(ROOT, file)])
}

for (const dir of ['public/assets/ui', 'public/assets/img', 'brand']) mkdirSync(join(ROOT, dir), { recursive: true })
for (const [name, size] of [['favicon-32', 32], ['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
  draw(`public/assets/ui/${name}.png`, size, size, size > 32 ? ICON : FAVICON.replace('viewBox="0 0 512 512"', 'viewBox="14 50 456 456"'), '-alpha', 'off') // closer, at that size
}
const BOX = ['-trim', '+repage', '-resize', '1200x', '-quality', '90']
draw('public/assets/ui/logo.webp', 1500, 1100, LOGO, ...BOX)
draw('brand/lettering.webp', 1500, 1100, LETTERING, ...BOX)

// The social card: the title screen without its buttons, and planes coming round a cone.
const SCENE = `(async () => {
  const g = game; g.ui.choice.course = 0; g.ui.choice.manners = 2; g.start()
  const r = g.race, p = r.player.plane, cone = r.course.cones.filter(c => c.bend && c.side < 0)[4]
  r.auto = true; while (r.countdown) r.step(1 / 120)
  r.racers.forEach((o, i) => { o.plane.reset(cone.s - 46 + [0, -13, -19, -31, -40, -48][i], [-9, 3, -13, -4, 8, -12][i], true); o.plane.v = 46; o.plane.charge = 1 })
  for (let n = 0; n < 400 && p.s < cone.s - 9; n++) { r.step(1 / 120); if (n % 6 === 0) { p.boosting = true; for (let k = 0; k < 4; k++) g.trail(r.player, g.planes[0], 0.05) } }
  r.racers.slice(1).forEach((o, i) => { o.plane.reset(p.s - [15, 27, 44, 60, 75][i], p.d - [13, 26, 22, 34, 10][i], true); o.plane.roll = p.roll * [0.8, 0.6, 1, 0.7, 0.8][i]; o.plane.v = 46 }) // in the gap beside the logo
  g.mode = 'title'; g.ui.title = () => {}; document.body.dataset.screen = 'title'
  const { focus, camera } = g.view, f = Math.sin(p.yaw), h = Math.cos(p.yaw), x = p.x, z = p.z
  g.look = () => { focus.set(x - f * 6, 6, z - h * 6); g.view.reach = 60; camera.fov = 40; camera.updateProjectionMatrix(); const to = (on, right, y) => [x + f * on - h * right, y, z + h * on + f * right]; camera.position.set(...to(27, 21, 25)); camera.lookAt(...to(-11.5, -7.5, 13.5)) }
  g.look()
  document.head.insertAdjacentHTML('beforeend', '<style>.setup, .keys, .tools, .hud, .touch-controls, .toast, .title::before { display: none !important } .title { --logo: 560px; --logo-left: 4vw; --logo-top: calc(50dvh - var(--logo) / 3 + 24px) }</style>')
  await new Promise(r => setTimeout(r, 120))
  g.renderer.setAnimationLoop(null); g.draw()
})()`
const chrome = spawn(BIN, ['--headless', '--remote-debugging-port=0', `--user-data-dir=${work}/profile`, '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
const wait = async (what, ready) => { for (let t = 0; t < 200; t++) { const r = await ready(); if (r) return r; await new Promise(r => setTimeout(r, 100)) } throw new Error(`Gave up waiting for ${what}`) }
try {
  const file = join(work, 'profile/DevToolsActivePort')
  const port = await wait('Chrome', () => existsSync(file) && readFileSync(file, 'utf8').split('\n')[1] && readFileSync(file, 'utf8').split('\n')[0])
  const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page').webSocketDebuggerUrl), waiting = new Map()
  await new Promise((yes, no) => { ws.onopen = yes; ws.onerror = no })
  ws.onmessage = ({ data }) => { const { id, result, error } = JSON.parse(data); waiting.get(id)?.(error ? Promise.reject(new Error(error.message)) : result); waiting.delete(id) }
  const send = (method, params = {}) => new Promise(done => { const id = Math.random() * 1e9 | 0; waiting.set(id, done); ws.send(JSON.stringify({ id, method, params })) })
  const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value }
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false }) // twice the size, for smooth edges
  await send('Page.navigate', { url: process.env.ARTWORK_URL ?? 'http://localhost:5173/' })
  await wait('the game', () => run("!!window.game && !document.getElementById('splash')"))
  await run(SCENE)
  writeFileSync(join(work, 'card.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  execFileSync('magick', [join(work, 'card.png'), '-resize', '1200x630', '-quality', '86', '-strip', join(ROOT, 'public/assets/img/og-image.jpg')])
  ws.close()
} finally { chrome.kill('SIGKILL'); rmSync(work, { recursive: true, force: true, maxRetries: 4 }) }
