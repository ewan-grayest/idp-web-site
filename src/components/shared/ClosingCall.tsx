import styles from './ClosingCall.module.css'

/**
 * Closing call 3.6 / 5.10: the enquiry button in a white panel on a finely dotted stage, with a few geometric studio
 * characters (an orange sphere and gem, grey blocks, dashed paths, hatched circles) gathered at its lower corners.
 * The drawings are original vector shapes; they stay outside and behind the panel, so they never cover its controls.
 * (Ewan, 2026-12-10: the editorial studio design.)
 */
export function ClosingCall({ title, note, spec, children }: { title: string; note: string; spec: string; children: React.ReactNode }) {
  return (
    <section className={styles.stage} data-spec={spec}>
      <Characters />
      <div className={styles.panel}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.note}>{note}</p>
        {children}
      </div>
    </section>
  )
}

/** Faces: two dot eyes and a single-line smile */
function Face({ x, y, w = 36, eye = 5 }: { x: number; y: number; w?: number; eye?: number }) {
  return (
    <g className={styles.face}>
      <circle cx={x - w / 2} cy={y} r={eye} />
      <circle cx={x + w / 2} cy={y} r={eye} />
      <path d={`M ${x - w * 0.38} ${y + 22} Q ${x} ${y + 34} ${x + w * 0.38} ${y + 22}`} />
    </g>
  )
}

/** A drawn arm ending in three short fingers */
function Hand({ d, tip: [x, y] }: { d: string; tip: [number, number] }) {
  return <path className={styles.hand} d={`${d} M ${x} ${y} l -3 -12 M ${x} ${y} l 7 -9 M ${x} ${y} l 11 -3`} />
}

function Characters() {
  return (
    <>
      <svg className={`${styles.art} ${styles.left}`} viewBox="0 0 400 280" aria-hidden focusable="false">
        <defs>
          <radialGradient id="cc-sphere" cx="0.36" cy="0.3" r="0.8">
            <stop offset="0" className={styles.stopLight} />
            <stop offset="0.55" className={styles.stopOrange} />
            <stop offset="1" className={styles.stopDeep} />
          </radialGradient>
          <linearGradient id="cc-cylinder" x1="0" x2="1">
            <stop offset="0" className={styles.stopGreyLight} />
            <stop offset="0.6" className={styles.stopGrey} />
            <stop offset="1" className={styles.stopGreyDark} />
          </linearGradient>
          <pattern id="cc-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" className={styles.hatchLine} />
          </pattern>
          {/* Fine grain, so the shapes look printed rather than glossy */}
          <filter id="cc-grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
            <feComposite operator="in" in2="SourceGraphic" />
          </filter>
        </defs>
        <path className={styles.dash} d="M 18 238 C 40 120, 170 40, 300 64 S 392 150, 380 200" />
        <circle className={styles.hatch} cx="318" cy="92" r="30" />
        <circle className={styles.dot} cx="176" cy="96" r="8" />
        <path className={styles.scribble} d="M 104 74 c 10 -14, 24 6, 12 14 s -22 -4, -8 -16 s 26 -6, 30 8" />
        {/* Grey block: light top, mid front, dark side */}
        <polygon className={styles.greyTop} points="36,170 70,140 180,140 146,170" />
        <polygon className={styles.greyFront} points="36,170 146,170 146,280 36,280" />
        <polygon className={styles.greySide} points="146,170 180,140 180,250 146,280" />
        <Face x={91} y={210} />
        {/* Orange sphere with a waving hand */}
        <Hand d="M 300 226 C 318 218, 330 204, 338 188" tip={[338, 188]} />
        <circle cx="240" cy="214" r="66" fill="url(#cc-sphere)" />
        <circle className={styles.grain} cx="240" cy="214" r="66" filter="url(#cc-grain)" />
        <Face x={240} y={204} />
      </svg>

      <svg className={`${styles.art} ${styles.right}`} viewBox="0 0 400 280" aria-hidden focusable="false">
        <path className={styles.dash} d="M 24 132 C 84 36, 296 20, 372 104" />
        <circle className={styles.hatch} cx="58" cy="70" r="22" />
        <circle className={styles.ink} cx="226" cy="92" r="10" />
        {/* Faceted orange gem */}
        <polygon className={styles.orangeLight} points="110,128 170,128 155,160 125,160" />
        <polygon className={styles.orange} points="80,160 110,128 125,160" />
        <polygon className={styles.orangeDark} points="170,128 200,160 155,160" />
        <polygon className={styles.orangeDark} points="80,160 125,160 140,262" />
        <polygon className={styles.orange} points="125,160 155,160 140,262" />
        <polygon className={styles.orangeLight} points="155,160 200,160 140,262" />
        <polygon className={styles.grain} points="80,160 110,128 170,128 200,160 140,262" filter="url(#cc-grain)" />
        <Face x={140} y={180} w={26} eye={4} />
        {/* Grey cylinder with a hand */}
        <Hand d="M 254 238 C 238 232, 228 220, 222 206" tip={[222, 206]} />
        <rect x="250" y="170" width="92" height="120" fill="url(#cc-cylinder)" />
        <ellipse className={styles.greyTop} cx="296" cy="170" rx="46" ry="14" />
        <Face x={296} y={214} w={30} eye={4.5} />
      </svg>
    </>
  )
}
