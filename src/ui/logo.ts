const FONT = 'font-family="Barlow, sans-serif" font-weight="900" font-style="italic"'
const INK = '#161d3d', SKY = '#2b3a78', HIGH = '#4a62b5'
/** The plane seen from the side, about 262 × 150, with its wheels on y = 176. */
export const PLANE = `
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <path fill="none" stroke-width="9" d="M150 140l-4 18M206 140l6 18"/>
    <circle cx="146" cy="161" r="15" fill="#2f3138"/><circle cx="212" cy="161" r="15" fill="#2f3138"/>
    <path fill="#df3b30" d="M6 34h30l22 48h92l20-26h32l18 28h22q14 4 14 24t-14 26q-40 14-96 12Q64 138 22 100z"/>
    <path fill="#9fd0d8" d="M160 84l16-20h22l13 20z"/>
    <path fill="none" stroke="#fff6e4" stroke-width="6" d="M56 104h180"/>
    <path fill="#fff6e4" d="M116 106h66l-24 50H78q-8 0-4-8z"/><path fill="#ffbe3d" d="M88 132h82l-12 24H78q-8 0-4-8z"/>
    <path fill="#fff6e4" d="M14 78h36l-10 20H2z"/>
    <path fill="#ffbe3d" d="M256 100h12v20h-12z"/><path fill="#fff6e4" d="M260 58q12 24 4 50-12-24-4-50zM264 112q12 26 0 50-10-26 0-50z"/>
  </g>`
/** One of the giant cones, standing on y = 0, with its smoke. */
const PUFF = [[18, -214, 17], [48, -226, 25], [86, -226, 30], [128, -214, 25]], puffs = (grow: number) => PUFF.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + grow}"/>`).join('')
const CONE = `
  <g stroke="${INK}" stroke-linejoin="round" stroke-linecap="round" stroke-width="7">
    <g fill="#ff5a3c">${puffs(3)}</g><g fill="#ff5a3c" stroke="none">${puffs(0)}</g>
    <path fill="#fff6e4" d="M-7-200H7L46 0h-92z"/>
    <path fill="#f0532d" d="M-7-200H7l10 50h-34zM-24.500-110h49l8 40h-65zM-40.200-30h80.400L46 0h-92z"/>
    <path fill="#ffbe3d" d="M-12-208h24v14h-24zM-56-6H56V10H-56z"/>
  </g>`
const GLYPH = `text-anchor="middle" ${FONT} font-size="150" stroke-linejoin="round"`
/** The yellow 2, and the white border that goes behind it in the icon. */
const NUMBER = `<text ${GLYPH} fill="#ffbe3d" stroke="${INK}" stroke-width="16" paint-order="stroke">2</text>`
const BORDER = `<text ${GLYPH} fill="#fff" stroke="#fff" stroke-width="50">2</text>`
const SLABS = `
    <path fill="${SKY}" d="M78 66h432l-22 146H56z"/><path fill="${SKY}" d="M52 200h922l-32 212H20z"/>
    <path fill="${HIGH}" d="M66 360h884l-8 52H20l4-24z"/>`
/** The app icon: square and full-bleed, because iOS and Android round the corners themselves. */
const icon = (behind: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path fill="${SKY}" d="M0 0h512v512H0z"/><path fill="${HIGH}" d="M0 430q130-34 256-14t256-20v116H0z"/>
  ${behind}
  <g transform="translate(24 96) rotate(-12 210 150) scale(1.62)">${PLANE}</g>
  <g transform="translate(404 464) scale(1.3)">${BORDER}${NUMBER}</g>
</svg>`
export const ICON = icon(`<g transform="translate(104 468) scale(1.62)">${CONE}</g>`)
/** Just the plane and the 2, for a browser tab. */
export const FAVICON = icon('')
/** Each letter of TURBULENCE: how far it has been thrown up or down, and how far round. */
const BUMPS = [[0, 0], [-7, -3], [5, 3], [-4, -2], [8, 2], [-6, 3], [5, -4], [-8, 2], [4, -3], [-3, 4]]
const WIDTHS = [84, 90, 88, 88, 90, 74, 78, 94, 88, 78]
const WORD = [...'TURBULENCE'].map((c, i) => {
  const x = 64 + WIDTHS.slice(0, i).reduce((a, b) => a + b, 0) * 1.035, [y, turn] = BUMPS[i]
  return `<text x="${x.toFixed(1)}" y="${338 + y}" font-size="168" textLength="${(WIDTHS[i] * 0.98).toFixed(1)}" lengthAdjust="spacingAndGlyphs" transform="rotate(${turn} ${(x + 42).toFixed(1)} 280)">${c}</text>`
}).join('')
export const TAGLINE = 'Wing it.'
/** The title lockup: the first game's sign, with a 2 and one of the cones. */
const lockup = (tagline: string) => `<svg class="logo-art" xmlns="http://www.w3.org/2000/svg" viewBox="-8 -106 1064 614" role="img" aria-label="Tiny Turbulence 2">
  <style>.halo *{fill:#fff!important;stroke:#fff!important;stroke-width:44px!important;stroke-linejoin:round}</style>
  <g transform="rotate(-3 500 250)">
    <g class="halo">${SLABS}<path d="M506 120h60v90h-70z"/><g transform="translate(500 24)">${PLANE}</g><g transform="translate(886 204)">${CONE}</g><path stroke-linecap="round" d="M796 136 818 121"/></g>
    ${SLABS}
    <path fill="none" stroke="#fff6e4" stroke-width="10" stroke-dasharray="46 30" d="M56 392c70-22 110 18 180 0s90-28 160-4 110 14 170-4 100-14 160 4 130 14 200-6"/>
    <g ${FONT}>
      <text x="92" y="190" font-size="156" fill="#ffbe3d" textLength="372" lengthAdjust="spacingAndGlyphs">TINY</text>
      <g fill="#fff">${WORD}</g>
    </g>
    <g transform="translate(886 204)">${CONE}</g>
    <g transform="translate(500 24)">${PLANE}</g>
    <g transform="translate(806 196) rotate(5)">${NUMBER}</g>
    ${tagline}
  </g></svg>`
/** The tagline, and again with a narrower outline: the wide one alone leaves see-through specks inside letters like o. */
const outlined = (text: string) => text + text.replace('stroke-width="14"', 'stroke-width="7"')
export const LOGO = lockup(outlined(`<text x="500" y="480" text-anchor="middle" ${FONT} font-size="45" fill="#fff" stroke="${INK}" stroke-width="14" stroke-linejoin="round" paint-order="stroke">${TAGLINE}</text>`))
/** Without its tagline, for games.trovster.com. */
export const LETTERING = lockup('')
