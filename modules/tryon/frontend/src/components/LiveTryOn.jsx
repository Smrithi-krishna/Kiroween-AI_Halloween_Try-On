/**
 * LiveTryOn
 * ─────────────────────────────────────────────────────────────────────────────
 * Webcam panel with real-time MediaPipe tracking + costume canvas overlay.
 * Rendered only when a costume is selected AND the webcam tab is active.
 *
 * Props:
 *   costumeId   string | null   – currently selected costume
 *   onCapture   fn(blob, url)   – forwarded to parent for photo upload flow
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, {
  useRef, useState, useCallback, useEffect, useLayoutEffect,
} from 'react'
import useFacePose from '../hooks/useFacePose'
import { drawAnnabelle } from '../costumes/annabelleRenderer'
import styles from './LiveTryOn.module.css'

// Map costume ids → renderer functions (extend here for other costumes later)
const RENDERERS = {
  annabelle: drawAnnabelle,
}

export default function LiveTryOn({ costumeId, onCapture }) {
  const videoRef      = useRef(null)
  const overlayRef    = useRef(null)   // tracking canvas
  const captureRef    = useRef(null)   // hidden canvas for stills
  const streamRef     = useRef(null)
  const rafRef        = useRef(null)

  const [camStatus,  setCamStatus]  = useState('idle')   // idle|loading|active|captured|error
  const [errorMsg,   setErrorMsg]   = useState('')
  const [countdown,  setCountdown]  = useState(null)
  const [capturedUrl, setCapturedUrl] = useState(null)
  const [overlaySize, setOverlaySize] = useState({ w: 0, h: 0 })

  const renderer = RENDERERS[costumeId] ?? null

  // ── MediaPipe tracking — only active when cam is streaming ──────────────────
  const trackingActive = camStatus === 'active'
  const { faceResult, poseResult, trackerStatus } = useFacePose(videoRef, trackingActive)

  // ── Match overlay canvas size to video element ──────────────────────────────
  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) return
    const ro = new ResizeObserver(() => {
      setOverlaySize({ w: video.offsetWidth, h: video.offsetHeight })
    })
    ro.observe(video)
    return () => ro.disconnect()
  }, [])

  // ── Draw loop — runs every time new tracking results arrive ─────────────────
  useEffect(() => {
    const canvas = overlayRef.current
    if (!canvas || !renderer) return
    if (camStatus !== 'active') {
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }

    const ctx  = canvas.getContext('2d')
    const cw   = canvas.width
    const ch   = canvas.height

    ctx.clearRect(0, 0, cw, ch)

    if (faceResult?.faceLandmarks?.[0]) {
      renderer(
        ctx, cw, ch,
        faceResult.faceLandmarks[0],
        poseResult?.landmarks?.[0] ?? null,
      )
    }
  }, [faceResult, poseResult, renderer, camStatus])

  // ── Camera lifecycle ─────────────────────────────────────────────────────────
  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const startWebcam = useCallback(async () => {
    setErrorMsg('')
    setCamStatus('loading')
    setCapturedUrl(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play()
        // Size the overlay to match actual rendered video size
        setOverlaySize({ w: video.offsetWidth, h: video.offsetHeight })
      }
      setCamStatus('active')
    } catch (err) {
      setCamStatus('error')
      if (err.name === 'NotAllowedError') {
        setErrorMsg('Camera access denied. Allow permissions and try again.')
      } else if (err.name === 'NotFoundError') {
        setErrorMsg('No camera detected on this device.')
      } else {
        setErrorMsg(`Camera error: ${err.message}`)
      }
    }
  }, [])

  const stopWebcam = useCallback(() => {
    stopStream()
    setCamStatus('idle')
    setCapturedUrl(null)
    setCountdown(null)
    // Clear overlay
    const canvas = overlayRef.current
    if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
  }, [stopStream])

  // Cleanup on unmount
  useEffect(() => () => stopStream(), [stopStream])

  // ── Capture with countdown ───────────────────────────────────────────────────
  const triggerCapture = useCallback(() => {
    if (camStatus !== 'active') return
    setCountdown(3)
    let n = 3
    const tick = setInterval(() => {
      n -= 1
      if (n === 0) {
        clearInterval(tick)
        setCountdown(null)
        doCapture()
      } else {
        setCountdown(n)
      }
    }, 1000)
  }, [camStatus])

  const doCapture = useCallback(() => {
    const video   = videoRef.current
    const overlay = overlayRef.current
    const canvas  = captureRef.current
    if (!video || !canvas) return

    canvas.width  = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')

    // Draw video frame
    ctx.drawImage(video, 0, 0)

    // Composite the costume overlay on top at native resolution
    if (overlay && renderer) {
      const face = faceResult?.faceLandmarks?.[0]
      const pose = poseResult?.landmarks?.[0] ?? null
      if (face) {
        renderer(ctx, canvas.width, canvas.height, face, pose)
      }
    }

    canvas.toBlob(blob => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      setCapturedUrl(url)
      setCamStatus('captured')
      stopStream()
      onCapture?.(blob, url)
    }, 'image/jpeg', 0.92)
  }, [faceResult, poseResult, renderer, onCapture, stopStream])

  const retake = useCallback(() => {
    setCapturedUrl(null)
    startWebcam()
  }, [startWebcam])

  // ── Status label for tracker ─────────────────────────────────────────────────
  const trackerLabel = {
    idle:    null,
    loading: 'Loading AI…',
    ready:   renderer ? null : null,
    error:   'Tracker unavailable',
  }[trackerStatus]

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className={styles.container}>
      <h2 className={styles.sectionTitle}>
        <span className={styles.icon} aria-hidden="true">📷</span>
        Live Try-On
        {renderer && camStatus === 'active' && trackerStatus === 'ready' && (
          <span className={styles.liveBadge} aria-label="Tracking active">● LIVE</span>
        )}
      </h2>

      {/* ── Viewport ─────────────────────────────────────────────────────── */}
      <div className={`${styles.viewport} ${camStatus === 'active' ? styles.active : ''}`}>

        {/* Hidden capture canvas */}
        <canvas ref={captureRef} className={styles.hiddenCanvas} aria-hidden="true" />

        {/* Placeholder states */}
        {(camStatus === 'idle' || camStatus === 'loading' || camStatus === 'error') && !capturedUrl && (
          <div className={styles.placeholder}>
            {camStatus === 'loading' ? (
              <>
                <span className={styles.spinner} aria-hidden="true" />
                <p className={styles.placeholderText}>Awakening your camera…</p>
              </>
            ) : camStatus === 'error' ? (
              <>
                <span className={styles.placeholderIcon} aria-hidden="true">⚠</span>
                <p className={styles.errorText}>{errorMsg}</p>
              </>
            ) : (
              <>
                <span className={styles.placeholderIcon} aria-hidden="true">
                  {renderer ? '🪄' : '🎥'}
                </span>
                <p className={styles.placeholderText}>
                  {renderer
                    ? 'Start camera to try on your costume'
                    : 'Camera is off'}
                </p>
                {renderer && (
                  <p className={styles.placeholderHint}>
                    Face tracking will apply the look in real time
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* Live video */}
        <video
          ref={videoRef}
          className={`${styles.video} ${camStatus === 'active' ? styles.videoVisible : ''}`}
          playsInline
          muted
          aria-label="Live webcam feed"
        />

        {/* Tracking overlay canvas — sits on top of video */}
        {renderer && (
          <canvas
            ref={overlayRef}
            className={`${styles.overlay} ${camStatus === 'active' ? styles.overlayVisible : ''}`}
            width={overlaySize.w}
            height={overlaySize.h}
            aria-hidden="true"
          />
        )}

        {/* Tracker loading indicator */}
        {camStatus === 'active' && trackerStatus === 'loading' && (
          <div className={styles.trackerBar} aria-live="polite">
            <span className={styles.trackerSpinner} aria-hidden="true" />
            Loading face tracker…
          </div>
        )}

        {/* Tracker error indicator */}
        {camStatus === 'active' && trackerStatus === 'error' && (
          <div className={styles.trackerBar} data-error="true" aria-live="polite">
            ⚠ Tracker unavailable — camera still works
          </div>
        )}

        {/* Countdown overlay */}
        {countdown !== null && (
          <div className={styles.countdownOverlay} aria-live="assertive">
            <span className={styles.countdownNum}>{countdown}</span>
          </div>
        )}

        {/* Captured frame */}
        {capturedUrl && camStatus === 'captured' && (
          <img
            src={capturedUrl}
            alt="Captured frame with costume"
            className={`${styles.video} ${styles.videoVisible}`}
          />
        )}

        {/* Corner frame decorations */}
        {camStatus === 'active' && (
          <div className={styles.frameCorners} aria-hidden="true">
            <span className={`${styles.corner} ${styles.cornerTL}`} />
            <span className={`${styles.corner} ${styles.cornerTR}`} />
            <span className={`${styles.corner} ${styles.cornerBL}`} />
            <span className={`${styles.corner} ${styles.cornerBR}`} />
          </div>
        )}

        {/* Captured badge */}
        {camStatus === 'captured' && (
          <div className={styles.capturedBadge}>📸 Captured!</div>
        )}
      </div>

      {/* ── Controls ─────────────────────────────────────────────────────── */}
      <div className={styles.controls}>
        {(camStatus === 'idle' || camStatus === 'error') && (
          <button className={`${styles.btn} ${styles.btnStart}`} onClick={startWebcam}>
            <span aria-hidden="true">▶</span> Start Camera
          </button>
        )}

        {camStatus === 'active' && (
          <>
            <button
              className={`${styles.btn} ${styles.btnCapture}`}
              onClick={triggerCapture}
              disabled={countdown !== null || trackerStatus === 'loading'}
            >
              <span aria-hidden="true">⬤</span>
              {countdown !== null ? `Capturing in ${countdown}…` : 'Capture Photo'}
            </button>
            <button className={`${styles.btn} ${styles.btnStop}`} onClick={stopWebcam}>
              <span aria-hidden="true">◼</span> Stop
            </button>
          </>
        )}

        {camStatus === 'captured' && (
          <>
            <button className={`${styles.btn} ${styles.btnStart}`} onClick={retake}>
              <span aria-hidden="true">↺</span> Retake
            </button>
            <button className={`${styles.btn} ${styles.btnStop}`} onClick={stopWebcam}>
              <span aria-hidden="true">◼</span> Close
            </button>
          </>
        )}
      </div>

      {/* ── No costume hint ──────────────────────────────────────────────── */}
      {!renderer && camStatus === 'active' && (
        <p className={styles.hint}>
          Select a supported costume above to enable live face tracking
        </p>
      )}
    </div>
  )
}
