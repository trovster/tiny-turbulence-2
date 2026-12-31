import './style.css'
import { Game } from './game/Game'
import { COURSES } from './game/Courses'
import { MANNERS } from './game/Race'

// iOS home-screen apps under the translucent status bar can lay out one status bar short of the screen, leaving a strip at the
// bottom. A full-screen app is the size of the screen, so when the window is full width, size the game from the screen (--app-h).
if ((navigator as Navigator & { standalone?: boolean }).standalone) {
  const root = document.documentElement
  root.classList.add('standalone')
  const fit = () => {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height), w = root.clientWidth
    root.style.setProperty('--app-h', w === short ? `${long}px` : w === long ? `${short}px` : '100%')
  }
  new ResizeObserver(fit).observe(root)
  addEventListener('load', fit)
}

for (const type of ['gesturestart', 'gesturechange']) addEventListener(type, e => e.preventDefault(), { passive: false }) // iPad Safari ignores user-scalable=no

const app = document.querySelector<HTMLDivElement>('#app')!, splash = document.getElementById('splash')
app.innerHTML = '<canvas aria-label="Tiny Turbulence 2, the race from above"></canvas><div class="haze"></div>'
try {
  const game = new Game(app.querySelector('canvas')!, app)
  // ?course=5 starts a race straight away, with ?manners=1 to 3 for the rivals, and ?unlock opens every course.
  const query = new URLSearchParams(location.search), course = Number(query.get('course')), manners = Number(query.get('manners'))
  if (MANNERS[manners - 1]) game.ui.choice.manners = manners - 1
  if (COURSES[course - 1]) { game.ui.choice.course = course - 1; game.start() }
  if (import.meta.env.DEV) Object.assign(window, { game }) // for scripts/artwork.mjs
  if (import.meta.hot) import.meta.hot.dispose(() => game.dispose())
  void document.fonts.ready.then(() => {
    const fill = document.getElementById('splash-fill')
    if (fill) Object.assign(fill.style, { transition: 'width .2s ease-out', width: '100%' })
    setTimeout(() => { splash?.classList.add('done'); setTimeout(() => splash?.remove(), 500) }, 250)
  })
} catch (error) {
  splash?.remove()
  app.innerHTML = '<div class="boot">Tiny Turbulence 2 needs WebGL.<span>Turn on graphics acceleration and reload to race.</span></div>'
  console.error(error)
}

// Offline: sw.js (emitted by the build) precaches the whole game. Needs https or localhost.
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
