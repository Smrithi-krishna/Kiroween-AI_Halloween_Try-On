import React from 'react'

/**
 * Fixed decorative backdrop drawn from the design references: moon glow,
 * cobweb corners, hanging jack-o'-lanterns, drifting bats and a graveyard /
 * haunted-house silhouette along the bottom. Colours come from theme tokens,
 * so the same art reads as purple dusk (dark) or golden hour (light).
 */
const Web = ({ className }) => (
  <svg className={className} viewBox="0 0 220 220" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.2">
      {[0, 15, 30, 45, 60, 75, 90].map((a) => {
        const r = (a * Math.PI) / 180
        return <line key={a} x1="0" y1="0" x2={Math.cos(r) * 215} y2={Math.sin(r) * 215} />
      })}
      {[36, 70, 106, 144, 184].map((r) => (
        <path key={r} d={`M ${r} 0 Q ${r * 0.62} ${r * 0.26} ${r * 0.71} ${r * 0.71} Q ${r * 0.26} ${r * 0.62} 0 ${r}`} />
      ))}
    </g>
  </svg>
)

const Lantern = ({ x, len, size = 1, delay = 0 }) => (
  <g className="kw-lantern" style={{ animationDelay: `${delay}s`, transformOrigin: `${x}px 0px` }}>
    <line x1={x} y1="0" x2={x} y2={len} stroke="currentColor" strokeWidth="1.2" />
    <g transform={`translate(${x} ${len + 9 * size}) scale(${size})`}>
      <ellipse rx="11" ry="9" fill="currentColor" />
      <rect x="-1.5" y="-12" width="3" height="4" fill="currentColor" />
      <path d="M-6 -2 l3 -3 3 3 Z M6 -2 l-3 -3 -3 3 Z M-6 3 q6 5 12 0 l-3 1 -3 -2 -3 2 Z" className="kw-lantern__face" />
    </g>
  </g>
)

const Bat = ({ className, style }) => (
  <svg className={className} style={style} viewBox="0 0 64 28" aria-hidden="true">
    <path
      fill="currentColor"
      d="M32 10c-2-4-6-6-10-5 2 2 2 4 1 6-4-3-10-3-14 0 2 1 4 4 3 7 3-2 7-2 9 1 2-3 6-5 9-3 1-3 1-5 2-6 1 1 1 3 2 6 3-2 7 0 9 3 2-3 6-3 9-1-1-3 1-6 3-7-4-3-10-3-14 0-1-2-1-4 1-6-4-1-8 1-10 5z"
    />
  </svg>
)

export default function Scenery() {
  return (
    <div className="kw-scenery" aria-hidden="true">
      <div className="kw-scenery__glow" />
      <div className="kw-scenery__moon" />
      <div className="kw-scenery__grain" />

      <Web className="kw-web kw-web--left" />
      <Web className="kw-web kw-web--right" />

      <svg className="kw-lanterns kw-lanterns--left" viewBox="0 0 200 140">
        <path className="kw-branch" d="M0 6 C40 4 70 12 110 8 C140 5 170 14 200 10 L200 14 C170 18 140 10 110 13 C70 17 40 9 0 12Z" />
        <Lantern x={46} len={54} delay={0} />
        <Lantern x={92} len={86} size={0.85} delay={1.2} />
        <Lantern x={150} len={40} size={0.75} delay={0.6} />
      </svg>
      <svg className="kw-lanterns kw-lanterns--right" viewBox="0 0 200 140">
        <path className="kw-branch" d="M0 10 C30 14 60 5 90 8 C130 12 160 4 200 6 L200 12 C160 10 130 17 90 13 C60 10 30 18 0 14Z" />
        <Lantern x={60} len={70} size={0.8} delay={0.9} />
        <Lantern x={128} len={44} delay={0.3} />
      </svg>

      <Bat className="kw-bat kw-bat--1" />
      <Bat className="kw-bat kw-bat--2" />
      <Bat className="kw-bat kw-bat--3" />

      <svg className="kw-skyline" viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice">
        <g className="kw-skyline__far">
          <path d="M0 220 V170 Q120 140 260 160 T520 150 T780 162 T1040 146 T1300 158 T1440 150 V220Z" />
        </g>
        <g className="kw-skyline__near">
          {/* ground */}
          <path d="M0 220 V188 Q160 170 340 186 T700 182 T1060 188 T1440 180 V220Z" />
          {/* left tree */}
          <path d="M70 190 C74 150 66 120 78 90 C70 80 52 74 40 60 C56 66 68 70 80 80 C82 62 76 48 66 34 C82 46 88 62 88 78 C96 66 110 60 124 58 C110 68 98 78 94 92 C92 120 98 150 100 190Z" />
          {/* gravestones */}
          <path d="M190 192 v-30 a16 16 0 0 1 32 0 v30Z M240 194 v-22 a12 12 0 0 1 24 0 v22Z M300 190 h10 v-26 h8 v-8 h-8 v-10 h-10 v10 h-8 v8 h8Z" />
          <path d="M1120 192 v-28 a15 15 0 0 1 30 0 v28Z M1170 190 h9 v-24 h7 v-7 h-7 v-9 h-9 v9 h-7 v7 h7Z" />
          {/* haunted house */}
          <path d="M1250 188 V120 l-14 0 34 -44 6 -26 6 26 34 44 -14 0 V188Z M1310 188 V140 l-10 0 26 -30 26 30 -10 0 V188Z" />
          {/* right tree */}
          <path d="M1400 188 C1398 150 1404 120 1394 96 C1404 90 1418 80 1428 66 C1416 72 1404 78 1392 86 C1390 70 1396 56 1404 44 C1390 54 1384 70 1384 84 C1376 74 1362 68 1350 68 C1362 76 1374 86 1378 100 C1382 130 1376 160 1376 188Z" />
          {/* pumpkins */}
          <ellipse cx="560" cy="190" rx="16" ry="12" className="kw-pumpkin" />
          <ellipse cx="590" cy="193" rx="11" ry="9" className="kw-pumpkin" />
          <ellipse cx="880" cy="190" rx="14" ry="11" className="kw-pumpkin" />
        </g>
        <g className="kw-skyline__windows">
          <rect x="1262" y="132" width="6" height="9" /><rect x="1280" y="132" width="6" height="9" />
          <rect x="1271" y="156" width="7" height="12" /><rect x="1322" y="150" width="6" height="8" />
        </g>
      </svg>
    </div>
  )
}
