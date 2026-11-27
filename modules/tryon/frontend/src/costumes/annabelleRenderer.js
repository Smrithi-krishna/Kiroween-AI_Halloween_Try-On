/**
 * annabelleRenderer.js  –  v2  (realistic pass)
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure Canvas 2D renderer. Rewritten for realism.
 *
 * Drawing order (back → front):
 *   0. Dress body + fabric folds          (pose landmarks, behind everything)
 *   1. Braids                             (behind face)
 *   2. Skin foundation wash               (feathered multi-zone, no hard clip)
 *   3. Under-eye / nose-bridge shadows
 *   4. Doll eyes + kohl liner             (glass depth, limbal ring, fibres)
 *   5. Eyebrow darkening
 *   6. Cheek blush                        (tilted two-layer ellipses)
 *   7. Lips                               (cubic bézier cupid's bow)
 *   8. Facial cracks                      (double-pass groove)
 *   9. Weathering smudges
 *  10. Collar ruffles + ribbon bow        (in front of dress)
 *  11. Bangs                              (in front of forehead)
 *
 * Rules:
 *   – No Math.random() — all procedural noise uses seededRand() so the result
 *     is frame-stable and never flickers.
 *   – No external assets loaded.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── MediaPipe FaceLandmarker indices (478-point model) ────────────────────────
const LM = {
  NOSE_TIP:         1,
  NOSE_BOTTOM:      2,
  L_EYE_OUTER:     33,
  L_EYE_INNER:    133,
  R_EYE_INNER:    362,
  R_EYE_OUTER:    263,
  L_EYE_TOP:      159,
  L_EYE_BOT:      145,
  R_EYE_TOP:      386,
  R_EYE_BOT:      374,
  L_BROW_INNER:    55,
  L_BROW_OUTER:    46,
  R_BROW_INNER:   285,
  R_BROW_OUTER:   276,
  MOUTH_LEFT:      61,
  MOUTH_RIGHT:    291,
  UPPER_LIP_TOP:   13,
  UPPER_LIP_L:     37,
  UPPER_LIP_R:    267,
  LOWER_LIP_BOT:   14,
  LOWER_LIP_L:    315,
  LOWER_LIP_R:     85,
  L_CHEEK:        234,
  R_CHEEK:        454,
  FOREHEAD:        10,
  CHIN:           152,
  JAW_L1:         172,
  JAW_R1:         397,
  NOSE_BRIDGE_TOP:  6,
  NOSE_BRIDGE_MID:  4,
}

// ── MediaPipe PoseLandmarker indices (33-point model) ─────────────────────────
const POSE = {
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_HIP:      23,
  R_HIP:      24,
}

// ═══════════════════════════════════════════════════════════════════════════════
// Utility helpers
// ═══════════════════════════════════════════════════════════════════════════════

function px(lm, cw, ch) { return { x: lm.x * cw, y: lm.y * ch } }
function mid(a, b)      { return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 } }
function dist(a, b)     { const dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy) }
function lerp(a, b, t)  { return a + (b - a) * t }

/** Deterministic PRNG — same seed → same sequence every frame */
function seededRand(seed) {
  let s = (seed ^ 0xdeadbeef) >>> 0
  return () => {
    s ^= s << 13; s ^= s >> 17; s ^= s << 5
    return (s >>> 0) / 0xffffffff
  }
}

/**
 * Build a rotated-ellipse path in screen space without touching the transform
 * stack.  Leaves ctx.beginPath() called and the arc added.
 * Caller must call ctx.fill() / ctx.stroke() / ctx.clip() afterwards.
 */
function ellipsePath(ctx, cx, cy, rx, ry, rotation) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rotation)
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
  ctx.restore()
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main entry point
// ═══════════════════════════════════════════════════════════════════════════════

export function drawAnnabelle(ctx, cw, ch, face, pose) {
  if (!face || face.length < 10) return

  ctx.save()

  if (pose) _drawDress(ctx, cw, ch, face, pose)
  _drawBraids(ctx, cw, ch, face)
  _drawSkin(ctx, cw, ch, face)
  _drawEye(ctx, cw, ch, face, 'left')
  _drawEye(ctx, cw, ch, face, 'right')
  _drawBrows(ctx, cw, ch, face)
  _drawBlush(ctx, cw, ch, face)
  _drawLips(ctx, cw, ch, face)
  _drawCracks(ctx, cw, ch, face)
  _drawSmudges(ctx, cw, ch, face)
  if (pose) _drawCollarAndRibbon(ctx, cw, ch, face, pose)
  _drawBangs(ctx, cw, ch, face)

  ctx.restore()
}

// ═══════════════════════════════════════════════════════════════════════════════
// 0.  DRESS
// ═══════════════════════════════════════════════════════════════════════════════
function _drawDress(ctx, cw, ch, face, pose) {
  const lSh  = px(pose[POSE.L_SHOULDER], cw, ch)
  const rSh  = px(pose[POSE.R_SHOULDER], cw, ch)
  const lHip = px(pose[POSE.L_HIP],      cw, ch)
  const rHip = px(pose[POSE.R_HIP],      cw, ch)
  const chin = px(face[LM.CHIN],         cw, ch)

  const mSh   = mid(lSh, rSh)
  const mHip  = mid(lHip, rHip)
  const bodyH = dist(mSh, mHip)
  const shW   = dist(lSh, rSh)

  const neckY      = chin.y + (mSh.y - chin.y) * 0.22
  const neckHalfW  = shW * 0.13

  ctx.save()

  // ── Dress body ─────────────────────────────────────────────────────────────
  ctx.beginPath()
  ctx.moveTo(mSh.x - neckHalfW, neckY)
  ctx.bezierCurveTo(
    lSh.x + shW * 0.10, lSh.y - bodyH * 0.03,
    lSh.x - shW * 0.04, lSh.y + bodyH * 0.04,
    lHip.x - shW * 0.10, lHip.y + bodyH * 0.26
  )
  ctx.quadraticCurveTo(mHip.x, lHip.y + bodyH * 0.33, rHip.x + shW * 0.10, rHip.y + bodyH * 0.26)
  ctx.bezierCurveTo(
    rSh.x + shW * 0.04, rSh.y + bodyH * 0.04,
    rSh.x - shW * 0.10, rSh.y - bodyH * 0.03,
    mSh.x + neckHalfW, neckY
  )
  ctx.closePath()

  // Three-pass ivory fill
  const dg = ctx.createLinearGradient(lSh.x, neckY, rSh.x, lHip.y + bodyH * 0.3)
  dg.addColorStop(0,    'rgba(252, 246, 234, 0.74)')
  dg.addColorStop(0.38, 'rgba(245, 237, 218, 0.68)')
  dg.addColorStop(0.72, 'rgba(235, 225, 206, 0.60)')
  dg.addColorStop(1,    'rgba(220, 208, 186, 0.50)')
  ctx.fillStyle = dg
  ctx.fill()

  // Left-light shimmer
  const sg = ctx.createLinearGradient(lSh.x, mSh.y, mSh.x, mSh.y)
  sg.addColorStop(0,   'rgba(255,252,245,0.20)')
  sg.addColorStop(0.4, 'rgba(255,252,245,0.07)')
  sg.addColorStop(1,   'rgba(0,0,0,0.07)')
  ctx.fillStyle = sg
  ctx.fill()

  ctx.strokeStyle = 'rgba(198,186,162,0.42)'
  ctx.lineWidth   = 0.8
  ctx.stroke()

  // Fabric fold lines (seeded, clipped)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(mSh.x - neckHalfW, neckY)
  ctx.bezierCurveTo(
    lSh.x + shW * 0.10, lSh.y - bodyH * 0.03,
    lSh.x - shW * 0.04, lSh.y + bodyH * 0.04,
    lHip.x - shW * 0.10, lHip.y + bodyH * 0.26
  )
  ctx.quadraticCurveTo(mHip.x, lHip.y + bodyH * 0.33, rHip.x + shW * 0.10, rHip.y + bodyH * 0.26)
  ctx.bezierCurveTo(
    rSh.x + shW * 0.04, rSh.y + bodyH * 0.04,
    rSh.x - shW * 0.10, rSh.y - bodyH * 0.03,
    mSh.x + neckHalfW, neckY
  )
  ctx.closePath()
  ctx.clip()

  const fRng = seededRand(77)
  for (let i = 0; i < 7; i++) {
    const t  = (i + 1) / 8
    const fx = lerp(lSh.x, rSh.x, t) + (fRng() - 0.5) * shW * 0.06
    const wb = (fRng() - 0.5) * shW * 0.03
    ctx.beginPath()
    ctx.moveTo(fx, neckY + bodyH * 0.04)
    ctx.quadraticCurveTo(fx + wb, mSh.y + bodyH * 0.3, fx + wb * 0.5, lHip.y + bodyH * 0.2)
    ctx.strokeStyle = `rgba(182,170,145,${0.10 + fRng() * 0.10})`
    ctx.lineWidth   = 0.65
    ctx.stroke()
  }
  ctx.restore()
  ctx.restore()
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1.  BRAIDS
// ═══════════════════════════════════════════════════════════════════════════════

// Three depth-levels of honey-blonde
const _BRAID = [
  { r: 140, g: 98,  b: 36 },   // shadow
  { r: 178, g: 136, b: 53 },   // mid
  { r: 212, g: 174, b: 86 },   // highlight
]

function _drawBraids(ctx, cw, ch, face) {
  const forehead = px(face[LM.FOREHEAD], cw, ch)
  const chin     = px(face[LM.CHIN],     cw, ch)
  const lCheek   = px(face[LM.L_CHEEK],  cw, ch)
  const rCheek   = px(face[LM.R_CHEEK],  cw, ch)
  const faceH    = dist(forehead, chin)
  const faceW    = dist(lCheek, rCheek)

  _drawOneBraid(ctx, 'left',  lCheek, forehead, chin, faceH, faceW)
  _drawOneBraid(ctx, 'right', rCheek, forehead, chin, faceH, faceW)
}

function _drawOneBraid(ctx, side, cheek, forehead, chin, faceH, faceW) {
  const isLeft = side === 'left'
  const sign   = isLeft ? -1 : 1

  const originX = cheek.x + sign * faceW * 0.12
  const originY = forehead.y + faceH * 0.07
  const endY    = chin.y + faceH * 0.72

  const braidW = faceW * 0.112
  const steps  = 24

  ctx.save()
  ctx.lineCap = 'round'

  for (let seg = 0; seg < steps; seg++) {
    const t0 = seg       / steps
    const t1 = (seg + 1) / steps
    const y0 = lerp(originY, endY, t0)
    const y1 = lerp(originY, endY, t1)
    const ym = (y0 + y1) * 0.5

    // Centre sways outward gently as the braid falls
    const sway = Math.sin(t0 * Math.PI * 0.9) * faceW * 0.044
    const cx   = originX + sign * sway

    // Which side is "front" alternates every segment for interlace illusion
    const frontPhase = seg % 2 === 0

    // Draw 3 strands back-to-front (painter's)
    for (let pass = 0; pass < 3; pass++) {
      let xOff, colIdx

      if (pass === 0) {
        // Back strand
        xOff   = sign * (frontPhase ? -braidW * 0.30 : braidW * 0.30)
        colIdx = 0
      } else if (pass === 1) {
        // Centre strand
        xOff   = 0
        colIdx = 1
      } else {
        // Front-crossing strand
        xOff   = sign * (frontPhase ? braidW * 0.30 : -braidW * 0.30)
        colIdx = 2
      }

      const col   = _BRAID[colIdx]
      const alpha = 0.80 + colIdx * 0.07

      ctx.beginPath()
      ctx.moveTo(cx + xOff, y0)
      ctx.bezierCurveTo(
        cx + xOff + sign * braidW * 0.08, lerp(y0, ym, 0.4),
        cx + xOff - sign * braidW * 0.08, lerp(ym, y1, 0.6),
        cx + xOff, y1
      )
      ctx.lineWidth   = braidW * 0.42
      ctx.strokeStyle = `rgba(${col.r},${col.g},${col.b},${alpha})`
      ctx.stroke()

      // Fine hair sheen on front strand only
      if (pass === 2) {
        ctx.beginPath()
        ctx.moveTo(cx + xOff - sign * 0.8, y0)
        ctx.bezierCurveTo(
          cx + xOff - sign * 0.8, lerp(y0, ym, 0.4),
          cx + xOff - sign * 0.8, lerp(ym, y1, 0.6),
          cx + xOff - sign * 0.8, y1
        )
        ctx.lineWidth   = braidW * 0.07
        ctx.strokeStyle = 'rgba(240,210,128,0.28)'
        ctx.stroke()
      }
    }

    // Cross-mark every other segment
    if (seg % 2 === 0) {
      ctx.beginPath()
      ctx.moveTo(cx - sign * braidW * 0.36, ym)
      ctx.lineTo(cx + sign * braidW * 0.36, ym)
      ctx.lineWidth   = 0.55
      ctx.strokeStyle = 'rgba(108,72,18,0.20)'
      ctx.stroke()
    }
  }

  // Red ribbon tie
  const tieT = 0.90
  const tieY = lerp(originY, endY, tieT)
  const tieX = originX + sign * Math.sin(tieT * Math.PI * 0.9) * faceW * 0.044
  const tRx  = braidW * 0.52
  const tRy  = braidW * 0.19

  ctx.save()
  ctx.translate(tieX, tieY)
  ctx.rotate(sign * 0.18)

  // Drop shadow
  ctx.beginPath()
  ctx.ellipse(1.5, 2.5, tRx, tRy, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(55,0,5,0.22)'
  ctx.fill()

  // Body
  const rg = ctx.createLinearGradient(-tRx, 0, tRx, 0)
  rg.addColorStop(0,   'rgba(138,12,18,0.95)')
  rg.addColorStop(0.4, 'rgba(195,22,28,0.95)')
  rg.addColorStop(1,   'rgba(138,12,18,0.95)')
  ctx.beginPath()
  ctx.ellipse(0, 0, tRx, tRy, 0, 0, Math.PI * 2)
  ctx.fillStyle = rg
  ctx.fill()

  // Highlight
  ctx.beginPath()
  ctx.ellipse(-tRx * 0.22, -tRy * 0.32, tRx * 0.28, tRy * 0.26, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,120,120,0.20)'
  ctx.fill()

  ctx.restore()
  ctx.restore()
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2–3.  SKIN FOUNDATION  +  SHADOW ZONES
// ═══════════════════════════════════════════════════════════════════════════════
function _drawSkin(ctx, cw, ch, face) {
  const forehead  = px(face[LM.FOREHEAD],       cw, ch)
  const chin      = px(face[LM.CHIN],           cw, ch)
  const lCheek    = px(face[LM.L_CHEEK],        cw, ch)
  const rCheek    = px(face[LM.R_CHEEK],        cw, ch)
  const noseTip   = px(face[LM.NOSE_TIP],       cw, ch)
  const nBridgeT  = px(face[LM.NOSE_BRIDGE_TOP], cw, ch)
  const lEyeOuter = px(face[LM.L_EYE_OUTER],   cw, ch)
  const rEyeOuter = px(face[LM.R_EYE_OUTER],   cw, ch)
  const lEyeInner = px(face[LM.L_EYE_INNER],   cw, ch)
  const rEyeInner = px(face[LM.R_EYE_INNER],   cw, ch)

  const faceCx = (lCheek.x + rCheek.x) * 0.5
  const faceCy = (forehead.y + chin.y)  * 0.5
  const faceH  = dist(forehead, chin)
  const faceW  = dist(lCheek, rCheek)

  ctx.save()

  // ── Layer 1: broad feathered porcelain wash ───────────────────────────────
  // Radial gradient fades to alpha 0 — no hard ellipse clip edge
  const baseG = ctx.createRadialGradient(
    faceCx, faceCy - faceH * 0.04, faceH * 0.04,
    faceCx, faceCy,                faceH * 0.63
  )
  baseG.addColorStop(0,    'rgba(238,226,208,0.74)')
  baseG.addColorStop(0.42, 'rgba(234,220,200,0.66)')
  baseG.addColorStop(0.72, 'rgba(225,210,190,0.44)')
  baseG.addColorStop(0.90, 'rgba(215,198,178,0.18)')
  baseG.addColorStop(1,    'rgba(205,190,168,0.00)')
  ctx.beginPath()
  ctx.ellipse(faceCx, faceCy, faceW * 0.63, faceH * 0.63, 0, 0, Math.PI * 2)
  ctx.fillStyle = baseG
  ctx.fill()

  // ── Layer 2: cool highlight on centre-forehead ─────────────────────────
  const hiG = ctx.createRadialGradient(
    faceCx, forehead.y + faceH * 0.09, 0,
    faceCx, forehead.y + faceH * 0.09, faceW * 0.26
  )
  hiG.addColorStop(0,   'rgba(248,242,235,0.36)')
  hiG.addColorStop(0.5, 'rgba(245,238,228,0.16)')
  hiG.addColorStop(1,   'rgba(240,232,220,0.00)')
  ctx.beginPath()
  ctx.ellipse(faceCx, forehead.y + faceH * 0.09, faceW * 0.26, faceH * 0.21, 0, 0, Math.PI * 2)
  ctx.fillStyle = hiG
  ctx.fill()

  // ── Layer 3: under-eye hollows ─────────────────────────────────────────
  for (const [outer, inner] of [[lEyeOuter, lEyeInner], [rEyeOuter, rEyeInner]]) {
    const eCx = (outer.x + inner.x) * 0.5
    const eW  = dist(outer, inner)
    const eG  = ctx.createRadialGradient(
      eCx, outer.y + eW * 0.5, 0,
      eCx, outer.y + eW * 0.5, eW * 0.75
    )
    eG.addColorStop(0,   'rgba(52,28,42,0.26)')
    eG.addColorStop(0.5, 'rgba(52,28,42,0.12)')
    eG.addColorStop(1,   'rgba(52,28,42,0.00)')
    ctx.beginPath()
    ctx.ellipse(eCx, outer.y + eW * 0.5, eW * 0.75, eW * 0.50, 0, 0, Math.PI * 2)
    ctx.fillStyle = eG
    ctx.fill()
  }

  // ── Layer 4: narrow nose-bridge shadow ─────────────────────────────────
  const nbG = ctx.createLinearGradient(
    nBridgeT.x - faceW * 0.04, nBridgeT.y,
    nBridgeT.x + faceW * 0.04, noseTip.y
  )
  nbG.addColorStop(0,   'rgba(38,22,32,0.00)')
  nbG.addColorStop(0.5, 'rgba(38,22,32,0.11)')
  nbG.addColorStop(1,   'rgba(38,22,32,0.00)')
  ctx.beginPath()
  ctx.ellipse(noseTip.x, lerp(nBridgeT.y, noseTip.y, 0.5), faceW * 0.06, faceH * 0.14, 0, 0, Math.PI * 2)
  ctx.fillStyle = nbG
  ctx.fill()

  // ── Layer 5: jaw-edge darkening ────────────────────────────────────────
  const jawG = ctx.createRadialGradient(faceCx, chin.y, faceH * 0.02, faceCx, chin.y, faceH * 0.19)
  jawG.addColorStop(0,   'rgba(28,16,22,0.00)')
  jawG.addColorStop(0.6, 'rgba(28,16,22,0.09)')
  jawG.addColorStop(1,   'rgba(28,16,22,0.20)')
  ctx.beginPath()
  ctx.ellipse(faceCx, chin.y, faceW * 0.38, faceH * 0.18, 0, 0, Math.PI * 2)
  ctx.fillStyle = jawG
  ctx.fill()

  ctx.restore()
}

// ═══════════════════════════════════════════════════════════════════════════════
// 4.  DOLL EYE  +  KOHL LINER  (single combined function, no duplicate names)
// ═══════════════════════════════════════════════════════════════════════════════
function _drawEye(ctx, cw, ch, face, side) {
  const outerLM = side === 'left' ? LM.L_EYE_OUTER : LM.R_EYE_OUTER
  const innerLM = side === 'left' ? LM.L_EYE_INNER : LM.R_EYE_INNER
  const topLM   = side === 'left' ? LM.L_EYE_TOP   : LM.R_EYE_TOP
  const botLM   = side === 'left' ? LM.L_EYE_BOT   : LM.R_EYE_BOT

  const outer  = px(face[outerLM], cw, ch)
  const inner  = px(face[innerLM], cw, ch)
  const top    = px(face[topLM],   cw, ch)
  const bot    = px(face[botLM],   cw, ch)
  const centre = mid(outer, inner)

  const eyeW = dist(outer, inner)
  const eyeH = dist(top, bot)
  const angle = Math.atan2(inner.y - outer.y, inner.x - outer.x)

  // Annabelle eyes are noticeably large but not cartoon balloons
  const rX = (eyeW * 0.5) * 1.52
  const rY = Math.max(eyeH, eyeW * 0.40) * 1.60

  ctx.save()

  // ── Sclera ──────────────────────────────────────────────────────────────
  ctx.save()
  ctx.translate(centre.x, centre.y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.ellipse(0, 0, rX, rY, 0, 0, Math.PI * 2)
  ctx.restore()   // transform popped; path was reset by restore, so redo below

  // We need the clip path in screen space. Use save/restore around clip.
  ctx.save()
  ctx.translate(centre.x, centre.y); ctx.rotate(angle)
  ctx.beginPath(); ctx.ellipse(0, 0, rX, rY, 0, 0, Math.PI * 2)
  ctx.restore()
  // Path was drawn in rotated space and survives restore in canvas path buffer
  ctx.save()
  ctx.beginPath()
  ctx.translate(centre.x, centre.y); ctx.rotate(angle)
  ctx.ellipse(0, 0, rX, rY, 0, 0, Math.PI * 2)
  ctx.restore()
  ctx.clip()

  // Off-white sclera — warm porcelain, not paper white
  const sg = ctx.createRadialGradient(
    centre.x - rX * 0.10, centre.y - rY * 0.14, rX * 0.04,
    centre.x, centre.y, Math.max(rX, rY)
  )
  sg.addColorStop(0,    'rgba(248,245,238,1)')
  sg.addColorStop(0.52, 'rgba(242,238,230,1)')
  sg.addColorStop(0.82, 'rgba(228,222,212,1)')
  sg.addColorStop(1,    'rgba(212,206,196,1)')
  ctx.fillStyle = sg
  ctx.fillRect(centre.x - rX - 2, centre.y - rY - 2, rX * 2 + 4, rY * 2 + 4)

  // Subtle blood-vessel hints
  const vRng = seededRand(side === 'left' ? 51 : 52)
  for (let v = 0; v < 5; v++) {
    const a   = Math.PI + vRng() * Math.PI * 0.5
    const sx  = centre.x + Math.cos(a) * rX * 0.62
    const sy  = centre.y + Math.sin(a) * rY * 0.62
    const ea  = a + (vRng() - 0.4) * 0.9
    const ex  = centre.x + Math.cos(ea) * rX * 0.90
    const ey  = centre.y + Math.sin(ea) * rY * 0.90
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.quadraticCurveTo(
      (sx + ex) * 0.5 + (vRng() - 0.5) * rX * 0.18,
      (sy + ey) * 0.5 + (vRng() - 0.5) * rY * 0.18,
      ex, ey
    )
    ctx.strokeStyle = `rgba(195,92,92,${0.07 + vRng() * 0.07})`
    ctx.lineWidth   = 0.45
    ctx.stroke()
  }
  ctx.restore()   // end sclera clip

  // ── Limbal ring (sclera → iris transition) ──────────────────────────────
  const irisR = rX * 0.60
  const lrg   = ctx.createRadialGradient(centre.x, centre.y, irisR * 0.78, centre.x, centre.y, irisR * 1.08)
  lrg.addColorStop(0,   'rgba(20,12,20,0.00)')
  lrg.addColorStop(0.4, 'rgba(20,12,20,0.58)')
  lrg.addColorStop(1,   'rgba(20,12,20,0.00)')
  ctx.beginPath(); ctx.arc(centre.x, centre.y, irisR * 1.08, 0, Math.PI * 2)
  ctx.fillStyle = lrg; ctx.fill()

  // ── Iris base ───────────────────────────────────────────────────────────
  ctx.save()
  ctx.beginPath(); ctx.arc(centre.x, centre.y, irisR, 0, Math.PI * 2); ctx.clip()

  const ig = ctx.createRadialGradient(
    centre.x - irisR * 0.10, centre.y - irisR * 0.08, 0,
    centre.x, centre.y, irisR
  )
  ig.addColorStop(0,    'rgba(170,185,202,1)')
  ig.addColorStop(0.26, 'rgba(132,150,174,1)')
  ig.addColorStop(0.56, 'rgba(94,114,144,1)')
  ig.addColorStop(0.80, 'rgba(66,86,114,1)')
  ig.addColorStop(1,    'rgba(42,60,86,1)')
  ctx.fillStyle = ig
  ctx.fillRect(centre.x - irisR, centre.y - irisR, irisR * 2, irisR * 2)

  // Iris fibres
  const fRng = seededRand(side === 'left' ? 7 : 8)
  for (let f = 0; f < 32; f++) {
    const a0 = (f / 32) * Math.PI * 2
    const a1 = a0 + (fRng() - 0.5) * 0.20
    const r0 = irisR * (0.06 + fRng() * 0.06)
    const r1 = irisR * (0.68 + fRng() * 0.26)
    const L  = 80 + Math.floor(fRng() * 60)
    ctx.beginPath()
    ctx.moveTo(centre.x + Math.cos(a0) * r0, centre.y + Math.sin(a0) * r0)
    ctx.lineTo(centre.x + Math.cos(a1) * r1, centre.y + Math.sin(a1) * r1)
    ctx.strokeStyle = `rgba(${L + 42},${L + 58},${L + 78},0.20)`
    ctx.lineWidth   = 0.50
    ctx.stroke()
  }

  // Mid-iris brightness ring
  const mr = ctx.createRadialGradient(centre.x, centre.y, irisR * 0.38, centre.x, centre.y, irisR * 0.60)
  mr.addColorStop(0,   'rgba(148,172,202,0.00)')
  mr.addColorStop(0.5, 'rgba(148,172,202,0.15)')
  mr.addColorStop(1,   'rgba(148,172,202,0.00)')
  ctx.fillStyle = mr
  ctx.fillRect(centre.x - irisR, centre.y - irisR, irisR * 2, irisR * 2)

  ctx.restore()   // iris clip

  // ── Pupil ───────────────────────────────────────────────────────────────
  const pupilR = irisR * 0.56
  ctx.save()
  ctx.beginPath(); ctx.arc(centre.x, centre.y, pupilR, 0, Math.PI * 2); ctx.clip()
  const pg = ctx.createRadialGradient(
    centre.x - pupilR * 0.10, centre.y - pupilR * 0.10, 0,
    centre.x, centre.y, pupilR
  )
  pg.addColorStop(0,   'rgba(14,10,12,1)')
  pg.addColorStop(0.7, 'rgba(6,4,5,1)')
  pg.addColorStop(1,   'rgba(0,0,0,1)')
  ctx.fillStyle = pg
  ctx.fillRect(centre.x - pupilR, centre.y - pupilR, pupilR * 2, pupilR * 2)
  ctx.restore()

  // ── Catch-lights ────────────────────────────────────────────────────────
  const h1r = irisR * 0.185
  const h1x = centre.x - irisR * 0.22
  const h1y = centre.y - irisR * 0.26
  const h1g = ctx.createRadialGradient(h1x, h1y, 0, h1x, h1y, h1r)
  h1g.addColorStop(0, 'rgba(255,255,255,0.96)')
  h1g.addColorStop(1, 'rgba(255,255,255,0.00)')
  ctx.beginPath(); ctx.arc(h1x, h1y, h1r, 0, Math.PI * 2)
  ctx.fillStyle = h1g; ctx.fill()

  ctx.beginPath(); ctx.arc(centre.x + irisR * 0.26, centre.y + irisR * 0.20, irisR * 0.065, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.40)'; ctx.fill()

  // Sclera rim stroke
  ctx.save()
  ctx.translate(centre.x, centre.y); ctx.rotate(angle)
  ctx.beginPath(); ctx.ellipse(0, 0, rX, rY, 0, 0, Math.PI * 2)
  ctx.restore()
  ctx.strokeStyle = 'rgba(26,16,20,0.52)'; ctx.lineWidth = 1.2; ctx.stroke()

  // ══ KOHL LINER ════════════════════════════════════════════════════════════
  const lashThick  = Math.max(eyeW * 0.065, 2)
  const wingAngle  = side === 'left' ? 0.35 : -0.35

  ctx.save()
  ctx.lineCap  = 'round'
  ctx.lineJoin = 'round'

  // Three-pass smudged upper liner
  for (const [lw, al] of [[lashThick * 2.4, 0.26], [lashThick * 1.5, 0.52], [lashThick * 0.70, 0.86]]) {
    ctx.beginPath()
    ctx.moveTo(outer.x, outer.y)
    ctx.quadraticCurveTo(centre.x + (top.x - centre.x) * 0.6, top.y - rY * 0.14, inner.x, inner.y)
    ctx.strokeStyle = `rgba(14,8,12,${al})`
    ctx.lineWidth   = lw
    ctx.stroke()
  }

  // Wing flick
  const wLen = eyeW * 0.18
  const wDX  = Math.cos(angle + wingAngle) * wLen
  const wDY  = Math.sin(angle + wingAngle) * wLen
  for (const [lw, al] of [[lashThick * 1.4, 0.26], [lashThick * 0.9, 0.52], [lashThick * 0.42, 0.86]]) {
    ctx.beginPath()
    ctx.moveTo(outer.x, outer.y); ctx.lineTo(outer.x + wDX, outer.y + wDY)
    ctx.strokeStyle = `rgba(14,8,12,${al})`
    ctx.lineWidth   = lw; ctx.stroke()
  }

  // Lower liner (thinner, smudged)
  ctx.beginPath()
  ctx.moveTo(outer.x, outer.y)
  ctx.quadraticCurveTo(centre.x, bot.y + rY * 0.10, inner.x, inner.y)
  ctx.strokeStyle = 'rgba(14,8,12,0.14)'; ctx.lineWidth = lashThick * 1.5; ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(outer.x, outer.y)
  ctx.quadraticCurveTo(centre.x, bot.y + rY * 0.10, inner.x, inner.y)
  ctx.strokeStyle = 'rgba(14,8,12,0.34)'; ctx.lineWidth = lashThick * 0.52; ctx.stroke()

  ctx.restore()
  ctx.restore()   // outer eye save
}

// ═══════════════════════════════════════════════════════════════════════════════
// 5.  BROWS
// ═══════════════════════════════════════════════════════════════════════════════
function _drawBrows(ctx, cw, ch, face) {
  for (const side of ['left', 'right']) {
    const innerLM = side === 'left' ? LM.L_BROW_INNER : LM.R_BROW_INNER
    const outerLM = side === 'left' ? LM.L_BROW_OUTER : LM.R_BROW_OUTER
    const inner   = px(face[innerLM], cw, ch)
    const outer   = px(face[outerLM], cw, ch)
    const browW   = dist(inner, outer)
    const c       = mid(inner, outer)
    const archX   = c.x + (side === 'left' ? -browW * 0.08 : browW * 0.08)
    const archY   = c.y - browW * 0.11

    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    for (const [lw, al] of [[browW * 0.42, 0.17], [browW * 0.26, 0.40], [browW * 0.12, 0.65]]) {
      ctx.beginPath()
      ctx.moveTo(inner.x, inner.y)
      ctx.quadraticCurveTo(archX, archY, outer.x, outer.y)
      ctx.strokeStyle = `rgba(58,36,20,${al})`
      ctx.lineWidth   = lw; ctx.stroke()
    }
    ctx.restore()
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 6.  BLUSH
// ═══════════════════════════════════════════════════════════════════════════════
function _drawBlush(ctx, cw, ch, face) {
  const lCheek = px(face[LM.L_CHEEK], cw, ch)
  const rCheek = px(face[LM.R_CHEEK], cw, ch)
  const faceW  = dist(lCheek, rCheek)

  // Two overlapping ellipses per cheek, slightly different tilt & colour
  const defs = [
    { cx: lCheek.x + faceW * 0.020, cy: lCheek.y - faceW * 0.020, rx: faceW * 0.142, ry: faceW * 0.082, rot: -0.22,
      stops: [[0,'rgba(218,88,98,0.36)'],[0.5,'rgba(210,78,88,0.16)'],[1,'rgba(200,68,78,0)']] },
    { cx: lCheek.x - faceW * 0.010, cy: lCheek.y + faceW * 0.010, rx: faceW * 0.092, ry: faceW * 0.055, rot: -0.18,
      stops: [[0,'rgba(188,62,68,0.20)'],[0.5,'rgba(182,56,62,0.09)'],[1,'rgba(176,52,58,0)']] },
    { cx: rCheek.x - faceW * 0.020, cy: rCheek.y - faceW * 0.020, rx: faceW * 0.142, ry: faceW * 0.082, rot:  0.22,
      stops: [[0,'rgba(218,88,98,0.36)'],[0.5,'rgba(210,78,88,0.16)'],[1,'rgba(200,68,78,0)']] },
    { cx: rCheek.x + faceW * 0.010, cy: rCheek.y + faceW * 0.010, rx: faceW * 0.092, ry: faceW * 0.055, rot:  0.18,
      stops: [[0,'rgba(188,62,68,0.20)'],[0.5,'rgba(182,56,62,0.09)'],[1,'rgba(176,52,58,0)']] },
  ]

  for (const { cx, cy, rx, ry, rot, stops } of defs) {
    ctx.save()
    ctx.translate(cx, cy); ctx.rotate(rot)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    stops.forEach(([t, c]) => g.addColorStop(t, c))
    ctx.scale(rx, ry)
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fillStyle = g; ctx.fill()
    ctx.restore()
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 7.  LIPS  –  cubic bézier cupid's bow
// ═══════════════════════════════════════════════════════════════════════════════
function _drawLips(ctx, cw, ch, face) {
  const mL    = px(face[LM.MOUTH_LEFT],    cw, ch)
  const mR    = px(face[LM.MOUTH_RIGHT],   cw, ch)
  const uTop  = px(face[LM.UPPER_LIP_TOP], cw, ch)
  const uL    = px(face[LM.UPPER_LIP_L],   cw, ch)
  const uR    = px(face[LM.UPPER_LIP_R],   cw, ch)
  const lBot  = px(face[LM.LOWER_LIP_BOT], cw, ch)
  const mCx   = (mL.x + mR.x) * 0.5
  const lipH  = Math.max(dist(uTop, lBot), 4)
  const lipW  = dist(mL, mR)

  ctx.save()

  // ── Upper lip (cupid's bow) ───────────────────────────────────────────────
  ctx.beginPath()
  ctx.moveTo(mL.x, mL.y)
  ctx.bezierCurveTo(
    lerp(mL.x, uL.x, 0.50), lerp(mL.y, uL.y, 0.30),
    lerp(mL.x, uL.x, 0.82), uL.y - lipH * 0.05, uL.x, uL.y
  )
  ctx.bezierCurveTo(
    lerp(uL.x, uTop.x, 0.60), uTop.y + lipH * 0.08,
    lerp(uTop.x, uR.x, 0.40), uTop.y + lipH * 0.08, uR.x, uR.y
  )
  ctx.bezierCurveTo(
    lerp(mR.x, uR.x, 0.82), uR.y - lipH * 0.05,
    lerp(mR.x, uR.x, 0.50), lerp(mR.y, uR.y, 0.30), mR.x, mR.y
  )
  ctx.bezierCurveTo(
    lerp(mR.x, mCx, 0.50), uTop.y + lipH * 0.22,
    lerp(mL.x, mCx, 0.50), uTop.y + lipH * 0.22, mL.x, mL.y
  )

  const ulg = ctx.createLinearGradient(mCx, uTop.y - lipH * 0.1, mCx, mL.y)
  ulg.addColorStop(0,   'rgba(188,24,30,0.95)')
  ulg.addColorStop(0.5, 'rgba(170,18,24,0.95)')
  ulg.addColorStop(1,   'rgba(145,14,20,0.90)')
  ctx.fillStyle = ulg; ctx.fill()

  // ── Lower lip ─────────────────────────────────────────────────────────────
  ctx.beginPath()
  ctx.moveTo(mL.x, mL.y)
  ctx.bezierCurveTo(
    lerp(mL.x, lBot.x, 0.35), lerp(mL.y, lBot.y, 0.5),
    lerp(mL.x, lBot.x, 0.65), lBot.y + lipH * 0.08,
    lBot.x, lBot.y + lipH * 0.12
  )
  ctx.bezierCurveTo(
    lerp(mR.x, lBot.x, 0.65), lBot.y + lipH * 0.08,
    lerp(mR.x, lBot.x, 0.35), lerp(mR.y, lBot.y, 0.5), mR.x, mR.y
  )
  ctx.bezierCurveTo(
    lerp(mR.x, mCx, 0.5), uTop.y + lipH * 0.28,
    lerp(mL.x, mCx, 0.5), uTop.y + lipH * 0.28, mL.x, mL.y
  )

  const llg = ctx.createRadialGradient(mCx, lBot.y - lipH * 0.10, 0, mCx, lBot.y, lipH * 0.70)
  llg.addColorStop(0,   'rgba(202,32,38,0.95)')
  llg.addColorStop(0.4, 'rgba(182,24,30,0.95)')
  llg.addColorStop(0.8, 'rgba(158,16,22,0.90)')
  llg.addColorStop(1,   'rgba(132,10,16,0.85)')
  ctx.fillStyle = llg; ctx.fill()

  // Specular highlight
  const hlg = ctx.createRadialGradient(
    mCx, lBot.y - lipH * 0.22, 0,
    mCx, lBot.y - lipH * 0.22, lipW * 0.21
  )
  hlg.addColorStop(0,   'rgba(255,160,155,0.28)')
  hlg.addColorStop(0.5, 'rgba(255,140,135,0.12)')
  hlg.addColorStop(1,   'rgba(255,120,115,0.00)')
  ctx.beginPath()
  ctx.ellipse(mCx, lBot.y - lipH * 0.22, lipW * 0.21, lipH * 0.085, 0, 0, Math.PI * 2)
  ctx.fillStyle = hlg; ctx.fill()

  // Outline
  ctx.beginPath()
  ctx.moveTo(mL.x, mL.y)
  ctx.bezierCurveTo(
    lerp(mL.x, uL.x, 0.50), lerp(mL.y, uL.y, 0.30),
    lerp(mL.x, uL.x, 0.82), uL.y - lipH * 0.05, uL.x, uL.y
  )
  ctx.bezierCurveTo(
    lerp(uL.x, uTop.x, 0.60), uTop.y + lipH * 0.08,
    lerp(uTop.x, uR.x, 0.40), uTop.y + lipH * 0.08, uR.x, uR.y
  )
  ctx.bezierCurveTo(
    lerp(mR.x, uR.x, 0.82), uR.y - lipH * 0.05,
    lerp(mR.x, uR.x, 0.50), lerp(mR.y, uR.y, 0.30), mR.x, mR.y
  )
  ctx.bezierCurveTo(
    lerp(mR.x, mCx, 0.5), lBot.y + lipH * 0.08,
    lerp(mL.x, mCx, 0.5), lBot.y + lipH * 0.08, mL.x, mL.y
  )
  ctx.strokeStyle = 'rgba(88,8,12,0.70)'; ctx.lineWidth = 0.9; ctx.stroke()

  ctx.restore()
}

// ═══════════════════════════════════════════════════════════════════════════════
// 8.  CRACKS  –  double-pass groove (dark fill + pale edge)
// ═══════════════════════════════════════════════════════════════════════════════
function _drawCracks(ctx, cw, ch, face) {
  const forehead = px(face[LM.FOREHEAD],       cw, ch)
  const chin     = px(face[LM.CHIN],           cw, ch)
  const lCheek   = px(face[LM.L_CHEEK],        cw, ch)
  const rCheek   = px(face[LM.R_CHEEK],        cw, ch)
  const noseTip  = px(face[LM.NOSE_TIP],       cw, ch)
  const nBridge  = px(face[LM.NOSE_BRIDGE_MID], cw, ch)

  const faceH = dist(forehead, chin)
  const faceW = dist(lCheek, rCheek)
  const unit  = faceH * 0.010

  const cracks = [
    { x: forehead.x - faceW * 0.04, y: forehead.y + faceH * 0.034, len: 9, seed:  1, dir: 0.26 },
    { x: forehead.x + faceW * 0.10, y: forehead.y + faceH * 0.054, len: 6, seed:  2, dir: 0.22 },
    { x: lCheek.x + faceW * 0.030,  y: lCheek.y - faceH * 0.050,  len: 7, seed:  3, dir: 0.42 },
    { x: lCheek.x - faceW * 0.010,  y: lCheek.y + faceH * 0.040,  len: 5, seed:  4, dir: 0.60 },
    { x: rCheek.x - faceW * 0.030,  y: rCheek.y - faceH * 0.040,  len: 6, seed:  5, dir: -0.42 },
    { x: rCheek.x + faceW * 0.020,  y: rCheek.y + faceH * 0.030,  len: 4, seed:  9, dir: -0.55 },
    { x: noseTip.x + faceW * 0.08,  y: chin.y    - faceH * 0.090, len: 5, seed:  6, dir:  0.18 },
    { x: nBridge.x + faceW * 0.02,  y: nBridge.y,                 len: 3, seed:  7, dir:  0.30 },
  ]

  ctx.save()
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'

  for (const { x, y, len, seed, dir } of cracks) {
    // Dark groove
    ctx.strokeStyle = 'rgba(26,14,10,0.76)'
    _crackTree(ctx, x, y, len, unit, seed, dir, 0, 3, 1.55)
    // Pale edge highlight (porcelain catching light)
    ctx.strokeStyle = 'rgba(222,212,196,0.26)'
    _crackTree(ctx, x + 0.5, y - 0.5, len, unit, seed, dir, 0, 3, 0.52)
  }

  ctx.restore()
}

function _crackTree(ctx, x, y, segments, unit, seed, dir, depth, maxDepth, baseW) {
  if (segments <= 0 || depth > maxDepth) return
  const rng = seededRand(seed * 31 + depth * 97)
  let cx = x, cy = y

  ctx.lineWidth = Math.max(0.38, baseW - depth * 0.40)
  ctx.beginPath(); ctx.moveTo(cx, cy)

  for (let i = 0; i < segments; i++) {
    const angle = dir * Math.PI * 2 + (rng() - 0.5) * 1.10
    const len   = unit * (2.2 + rng() * 2.8)
    cx += Math.cos(angle) * len
    cy += Math.sin(angle) * len
    ctx.lineTo(cx, cy)
    dir = angle / (Math.PI * 2) + (rng() - 0.5) * 0.17

    if (rng() > 0.68 && depth < maxDepth) {
      ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx, cy)
      _crackTree(ctx, cx, cy, Math.max(2, Math.floor(segments * 0.48)), unit,
        seed + i * 7, dir + (rng() > 0.5 ? 0.14 : -0.14), depth + 1, maxDepth, baseW)
      ctx.lineWidth = Math.max(0.38, baseW - depth * 0.40)
      ctx.beginPath(); ctx.moveTo(cx, cy)
    }
  }
  ctx.stroke()
}

// ═══════════════════════════════════════════════════════════════════════════════
// 9.  WEATHERING SMUDGES
// ═══════════════════════════════════════════════════════════════════════════════
function _drawSmudges(ctx, cw, ch, face) {
  const rCheek  = px(face[LM.R_CHEEK],  cw, ch)
  const chin    = px(face[LM.CHIN],     cw, ch)
  const noseTip = px(face[LM.NOSE_TIP], cw, ch)
  const faceH   = dist(px(face[LM.FOREHEAD], cw, ch), chin)

  const smudges = [
    { cx: rCheek.x  - faceH * 0.034, cy: rCheek.y  + faceH * 0.037, rx: faceH * 0.037, ry: faceH * 0.021, rot: -0.28, op: 0.22 },
    { cx: noseTip.x + faceH * 0.027, cy: noseTip.y + faceH * 0.093, rx: faceH * 0.021, ry: faceH * 0.012, rot:  0.10, op: 0.17 },
    { cx: chin.x    - faceH * 0.037, cy: chin.y    - faceH * 0.054, rx: faceH * 0.028, ry: faceH * 0.015, rot:  0.20, op: 0.16 },
    { cx: rCheek.x  - faceH * 0.058, cy: rCheek.y  - faceH * 0.019, rx: faceH * 0.017, ry: faceH * 0.009, rot: -0.40, op: 0.13 },
  ]

  for (const { cx, cy, rx, ry, rot, op } of smudges) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0,   `rgba(46,28,16,${op})`)
    g.addColorStop(0.5, `rgba(46,28,16,${op * 0.5})`)
    g.addColorStop(1,    'rgba(46,28,16,0)')
    ctx.save()
    ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(rx, ry)
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fillStyle = g; ctx.fill()
    ctx.restore()
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 10.  COLLAR RUFFLES  +  RIBBON BOW
// ═══════════════════════════════════════════════════════════════════════════════
function _drawCollarAndRibbon(ctx, cw, ch, face, pose) {
  const lSh  = px(pose[POSE.L_SHOULDER], cw, ch)
  const rSh  = px(pose[POSE.R_SHOULDER], cw, ch)
  const chin = px(face[LM.CHIN],         cw, ch)

  const mSh      = mid(lSh, rSh)
  const shW      = dist(lSh, rSh)
  const neckY    = chin.y + (mSh.y - chin.y) * 0.20
  const collarY  = chin.y + (mSh.y - chin.y) * 0.46

  // ── Collar ruffles ─────────────────────────────────────────────────────────
  ctx.save()
  const ruffleW  = shW * 0.56
  const ruffleH  = (mSh.y - chin.y) * 0.38
  const nRuffles = 9
  const startX   = mSh.x - ruffleW * 0.5
  const rRng     = seededRand(42)

  for (let i = 0; i < nRuffles; i++) {
    const t    = i / (nRuffles - 1)
    const x0   = startX + t * ruffleW
    const x1   = x0 + ruffleW / (nRuffles - 1)
    const xm   = (x0 + x1) * 0.5
    const hVar = ruffleH * (0.68 + rRng() * 0.62)
    const bulgeY = collarY + hVar

    // Shadow
    ctx.beginPath()
    ctx.moveTo(x0, collarY)
    ctx.quadraticCurveTo(xm + (rRng() - 0.5) * shW * 0.018, bulgeY + hVar * 0.08, x1, collarY)
    ctx.strokeStyle = 'rgba(182,168,145,0.52)'; ctx.lineWidth = 3.4; ctx.stroke()

    // Ruffle face
    ctx.beginPath()
    ctx.moveTo(x0, collarY)
    ctx.quadraticCurveTo(xm, bulgeY, x1, collarY)
    ctx.strokeStyle = 'rgba(248,240,224,0.80)'; ctx.lineWidth = 2.0; ctx.stroke()

    // Edge highlight
    ctx.beginPath()
    ctx.moveTo(x0, collarY)
    ctx.quadraticCurveTo(xm - 1, bulgeY - 2, x1, collarY)
    ctx.strokeStyle = 'rgba(255,252,244,0.42)'; ctx.lineWidth = 0.75; ctx.stroke()
  }

  // Neck band
  ctx.beginPath()
  ctx.moveTo(mSh.x - shW * 0.14, neckY)
  ctx.quadraticCurveTo(mSh.x, neckY - shW * 0.01, mSh.x + shW * 0.14, neckY)
  ctx.strokeStyle = 'rgba(190,176,152,0.58)'; ctx.lineWidth = 2.4; ctx.stroke()
  ctx.restore()

  // ── Ribbon bow ────────────────────────────────────────────────────────────
  const bowCx = mSh.x
  const bowCy = collarY + ruffleH * 0.48
  const bowW  = shW * 0.195
  const bowH  = shW * 0.092

  ctx.save()

  const drawWing = (sign) => {
    // Drop shadow pass
    ctx.save(); ctx.translate(1.5, 2.5)
    ctx.beginPath()
    ctx.moveTo(bowCx, bowCy)
    ctx.bezierCurveTo(
      bowCx + sign * bowW * 0.28, bowCy - bowH * 1.05,
      bowCx + sign * bowW * 0.95, bowCy - bowH * 0.65, bowCx + sign * bowW, bowCy)
    ctx.bezierCurveTo(
      bowCx + sign * bowW * 0.95, bowCy + bowH * 0.65,
      bowCx + sign * bowW * 0.28, bowCy + bowH * 1.05, bowCx, bowCy)
    ctx.fillStyle = 'rgba(50,4,8,0.26)'; ctx.fill()
    ctx.restore()

    // Wing fill
    ctx.beginPath()
    ctx.moveTo(bowCx, bowCy)
    ctx.bezierCurveTo(
      bowCx + sign * bowW * 0.28, bowCy - bowH * 1.05,
      bowCx + sign * bowW * 0.95, bowCy - bowH * 0.65, bowCx + sign * bowW, bowCy)
    ctx.bezierCurveTo(
      bowCx + sign * bowW * 0.95, bowCy + bowH * 0.65,
      bowCx + sign * bowW * 0.28, bowCy + bowH * 1.05, bowCx, bowCy)

    const wg = ctx.createLinearGradient(bowCx, bowCy - bowH, bowCx + sign * bowW, bowCy + bowH)
    wg.addColorStop(0,    'rgba(200,24,30,0.95)')
    wg.addColorStop(0.42, 'rgba(178,18,24,0.95)')
    wg.addColorStop(0.75, 'rgba(145,12,18,0.95)')
    wg.addColorStop(1,    'rgba(118,8,14,0.90)')
    ctx.fillStyle = wg; ctx.fill()

    // Highlight lobe
    ctx.beginPath()
    ctx.ellipse(bowCx + sign * bowW * 0.35, bowCy - bowH * 0.35, bowW * 0.17, bowH * 0.21, sign * 0.3, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,110,110,0.18)'; ctx.fill()

    // Stroke
    ctx.beginPath()
    ctx.moveTo(bowCx, bowCy)
    ctx.bezierCurveTo(
      bowCx + sign * bowW * 0.28, bowCy - bowH * 1.05,
      bowCx + sign * bowW * 0.95, bowCy - bowH * 0.65, bowCx + sign * bowW, bowCy)
    ctx.bezierCurveTo(
      bowCx + sign * bowW * 0.95, bowCy + bowH * 0.65,
      bowCx + sign * bowW * 0.28, bowCy + bowH * 1.05, bowCx, bowCy)
    ctx.strokeStyle = 'rgba(88,6,10,0.58)'; ctx.lineWidth = 0.75; ctx.stroke()
  }

  drawWing(-1); drawWing(1)

  // Knot
  const kg = ctx.createRadialGradient(bowCx, bowCy - bowH * 0.08, 0, bowCx, bowCy, bowW * 0.15)
  kg.addColorStop(0,   'rgba(165,20,26,1)')
  kg.addColorStop(0.6, 'rgba(130,14,20,1)')
  kg.addColorStop(1,   'rgba(92,8,12,1)')
  ctx.beginPath(); ctx.ellipse(bowCx, bowCy, bowW * 0.12, bowH * 0.46, 0, 0, Math.PI * 2)
  ctx.fillStyle = kg; ctx.fill()

  // Tails
  for (const sign of [-1, 1]) {
    const tg = ctx.createLinearGradient(bowCx, bowCy + bowH * 0.4, bowCx + sign * bowW * 0.35, bowCy + bowH * 2.8)
    tg.addColorStop(0,   'rgba(178,18,24,0.90)')
    tg.addColorStop(0.5, 'rgba(155,14,20,0.84)')
    tg.addColorStop(1,   'rgba(128,10,16,0.68)')
    ctx.beginPath()
    ctx.moveTo(bowCx + sign * bowW * 0.08, bowCy + bowH * 0.36)
    ctx.bezierCurveTo(
      bowCx + sign * bowW * 0.44, bowCy + bowH * 1.4,
      bowCx + sign * bowW * 0.50, bowCy + bowH * 2.0,
      bowCx + sign * bowW * 0.32, bowCy + bowH * 2.9)
    ctx.lineWidth = bowW * 0.125; ctx.strokeStyle = tg; ctx.stroke()
  }

  ctx.restore()
}

// ═══════════════════════════════════════════════════════════════════════════════
// 11.  BANGS  –  fully seeded, no Math.random()
// ═══════════════════════════════════════════════════════════════════════════════
function _drawBangs(ctx, cw, ch, face) {
  const forehead = px(face[LM.FOREHEAD], cw, ch)
  const chin     = px(face[LM.CHIN],     cw, ch)
  const lCheek   = px(face[LM.L_CHEEK],  cw, ch)
  const rCheek   = px(face[LM.R_CHEEK],  cw, ch)
  const faceH    = dist(forehead, chin)
  const faceW    = dist(lCheek, rCheek)

  const bangLX    = lCheek.x - faceW * 0.10
  const bangRX    = rCheek.x + faceW * 0.10
  const bangW     = bangRX - bangLX
  const bangTopY  = forehead.y - faceH * 0.10
  const bangBaseY = forehead.y + faceH * 0.072

  ctx.save()

  // ── Base fill (shape arches over forehead) ──────────────────────────────
  ctx.beginPath()
  ctx.moveTo(bangLX, bangTopY - faceH * 0.028)
  ctx.bezierCurveTo(
    bangLX + bangW * 0.25, bangTopY - faceH * 0.058,
    bangLX + bangW * 0.75, bangTopY - faceH * 0.058,
    bangRX, bangTopY - faceH * 0.028
  )
  ctx.lineTo(bangRX, bangBaseY + faceH * 0.010)
  ctx.quadraticCurveTo(forehead.x, bangBaseY + faceH * 0.027, bangLX, bangBaseY + faceH * 0.010)
  ctx.closePath()

  const bg = ctx.createLinearGradient(bangLX, bangTopY, bangLX, bangBaseY)
  bg.addColorStop(0,    'rgba(185,142,52,0.00)')
  bg.addColorStop(0.16, 'rgba(188,148,56,0.80)')
  bg.addColorStop(0.55, 'rgba(196,158,62,0.90)')
  bg.addColorStop(0.86, 'rgba(182,142,50,0.84)')
  bg.addColorStop(1,    'rgba(170,130,42,0.58)')
  ctx.fillStyle = bg; ctx.fill()

  // ── Individual strand lines (all seeded) ───────────────────────────────
  const rng = seededRand(13)
  for (let i = 0; i < 22; i++) {
    const t   = i / 21
    const sx  = bangLX + t * bangW + (rng() - 0.5) * faceW * 0.024
    const sy0 = bangTopY + (rng() - 0.72) * faceH * 0.038
    const cpx = sx + (rng() - 0.5) * faceW * 0.038
    const cpy = bangBaseY - faceH * 0.004 + rng() * faceH * 0.011
    const sy1 = bangBaseY + (rng() - 0.3) * faceH * 0.011
    const L   = 128 + Math.floor(rng() * 72)
    const al  = 0.34 + rng() * 0.30

    ctx.beginPath()
    ctx.moveTo(sx, sy0)
    ctx.quadraticCurveTo(cpx, cpy, sx + (rng() - 0.5) * faceW * 0.014, sy1)
    ctx.strokeStyle = `rgba(${L + 28},${L},${L - 55},${al})`
    ctx.lineWidth   = 0.62 + rng() * 0.58
    ctx.lineCap     = 'round'
    ctx.stroke()
  }

  ctx.restore()
}
