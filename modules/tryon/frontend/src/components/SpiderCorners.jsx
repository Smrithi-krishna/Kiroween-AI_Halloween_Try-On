import React from 'react'

/* Pure SVG spider-web corner decoration — no external asset needed. */
const WebSVG = () => (
  <svg width="180" height="180" viewBox="0 0 180 180" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Radial lines from corner (0,0) */}
    {[0, 18, 36, 54, 72, 90].map((angle, i) => {
      const rad = (angle * Math.PI) / 180
      return (
        <line
          key={i}
          x1="0" y1="0"
          x2={Math.cos(rad) * 170}
          y2={Math.sin(rad) * 170}
          stroke="#c4a8e0" strokeWidth="1" strokeOpacity="0.9"
        />
      )
    })}
    {/* Concentric arc segments */}
    {[30, 60, 90, 120, 155].map((r, i) => (
      <path
        key={i}
        d={`M ${r} 0 A ${r} ${r} 0 0 1 0 ${r}`}
        stroke="#c4a8e0" strokeWidth="1" strokeOpacity="0.9" fill="none"
      />
    ))}
    {/* Spider */}
    <circle cx="92" cy="38" r="4" fill="#c4a8e0" opacity="0.9" />
    <line x1="92" y1="34" x2="92" y2="20" stroke="#c4a8e0" strokeWidth="1" opacity="0.9" />
    {/* legs */}
    <line x1="92" y1="38" x2="80" y2="32" stroke="#c4a8e0" strokeWidth="0.8" opacity="0.9" />
    <line x1="92" y1="38" x2="104" y2="32" stroke="#c4a8e0" strokeWidth="0.8" opacity="0.9" />
    <line x1="92" y1="38" x2="78" y2="40" stroke="#c4a8e0" strokeWidth="0.8" opacity="0.9" />
    <line x1="92" y1="38" x2="106" y2="40" stroke="#c4a8e0" strokeWidth="0.8" opacity="0.9" />
    <line x1="92" y1="38" x2="80" y2="46" stroke="#c4a8e0" strokeWidth="0.8" opacity="0.9" />
    <line x1="92" y1="38" x2="104" y2="46" stroke="#c4a8e0" strokeWidth="0.8" opacity="0.9" />
  </svg>
)

export default function SpiderCorners() {
  return (
    <>
      <div className="spider-corner spider-corner--tl" aria-hidden="true">
        <WebSVG />
      </div>
      <div className="spider-corner spider-corner--tr" aria-hidden="true">
        <WebSVG />
      </div>
    </>
  )
}
