import React, { useRef, useState, useCallback, useEffect } from 'react'
import styles from './WebcamCapture.module.css'

export default function WebcamCapture({ onCapture }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)

  const [status, setStatus] = useState('idle') // idle | loading | active | captured | error
  const [capturedFrame, setCapturedFrame] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [countdown, setCountdown] = useState(null)

  /* ── Clean up stream on unmount ── */
  useEffect(() => {
    return () => stopStream()
  }, [])

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const startWebcam = useCallback(async () => {
    setErrorMsg('')
    setStatus('loading')
    setCapturedFrame(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setStatus('active')
    } catch (err) {
      setStatus('error')
      if (err.name === 'NotAllowedError') {
        setErrorMsg('Camera access denied. Allow camera permissions and try again.')
      } else if (err.name === 'NotFoundError') {
        setErrorMsg('No camera detected on this device.')
      } else {
        setErrorMsg(`Camera error: ${err.message}`)
      }
    }
  }, [])

  const stopWebcam = useCallback(() => {
    stopStream()
    setStatus('idle')
    setCapturedFrame(null)
    setCountdown(null)
  }, [stopStream])

  const triggerCapture = useCallback(() => {
    if (status !== 'active') return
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
  }, [status])

  const doCapture = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0)

    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      setCapturedFrame(url)
      setStatus('captured')
      stopStream()
      onCapture?.(blob, url)
    }, 'image/jpeg', 0.9)
  }, [onCapture, stopStream])

  const retake = useCallback(() => {
    setCapturedFrame(null)
    startWebcam()
  }, [startWebcam])

  return (
    <div className={styles.container}>
      <h2 className={styles.sectionTitle}>
        <span className={styles.icon} aria-hidden="true">📷</span>
        Live Webcam
      </h2>

      {/* Feed / Captured area */}
      <div className={`${styles.viewport} ${status === 'active' ? styles.active : ''}`}>
        {/* Hidden canvas for capture */}
        <canvas ref={canvasRef} className={styles.hiddenCanvas} aria-hidden="true" />

        {/* Idle state */}
        {(status === 'idle' || status === 'loading' || status === 'error') && !capturedFrame && (
          <div className={styles.placeholder}>
            {status === 'loading' ? (
              <>
                <span className={styles.spinner} aria-hidden="true" />
                <p className={styles.placeholderText}>Awakening your camera…</p>
              </>
            ) : status === 'error' ? (
              <>
                <span className={styles.placeholderIcon} aria-hidden="true">⚠</span>
                <p className={styles.errorText}>{errorMsg}</p>
              </>
            ) : (
              <>
                <span className={styles.placeholderIcon} aria-hidden="true">🎥</span>
                <p className={styles.placeholderText}>Camera is off</p>
              </>
            )}
          </div>
        )}

        {/* Live video */}
        <video
          ref={videoRef}
          className={`${styles.video} ${status === 'active' ? styles.videoVisible : ''}`}
          playsInline
          muted
          aria-label="Live webcam feed"
        />

        {/* Countdown overlay */}
        {countdown !== null && (
          <div className={styles.countdownOverlay} aria-live="assertive">
            <span className={styles.countdownNum}>{countdown}</span>
          </div>
        )}

        {/* Captured frame */}
        {capturedFrame && status === 'captured' && (
          <img
            src={capturedFrame}
            alt="Captured webcam frame"
            className={`${styles.video} ${styles.videoVisible}`}
          />
        )}

        {/* Corner frame decorations when active */}
        {(status === 'active') && (
          <div className={styles.frameCorners} aria-hidden="true">
            <span className={`${styles.corner} ${styles.cornerTL}`} />
            <span className={`${styles.corner} ${styles.cornerTR}`} />
            <span className={`${styles.corner} ${styles.cornerBL}`} />
            <span className={`${styles.corner} ${styles.cornerBR}`} />
          </div>
        )}

        {/* Captured badge */}
        {status === 'captured' && (
          <div className={styles.capturedBadge}>📸 Captured!</div>
        )}
      </div>

      {/* Controls */}
      <div className={styles.controls}>
        {status === 'idle' || status === 'error' ? (
          <button className={`${styles.btn} ${styles.btnStart}`} onClick={startWebcam}>
            <span aria-hidden="true">▶</span> Start Camera
          </button>
        ) : status === 'active' ? (
          <>
            <button
              className={`${styles.btn} ${styles.btnCapture}`}
              onClick={triggerCapture}
              disabled={countdown !== null}
            >
              <span aria-hidden="true">⬤</span>
              {countdown !== null ? `Capturing in ${countdown}…` : 'Capture Photo'}
            </button>
            <button className={`${styles.btn} ${styles.btnStop}`} onClick={stopWebcam}>
              <span aria-hidden="true">◼</span> Stop
            </button>
          </>
        ) : status === 'captured' ? (
          <>
            <button className={`${styles.btn} ${styles.btnStart}`} onClick={retake}>
              <span aria-hidden="true">↺</span> Retake
            </button>
            <button className={`${styles.btn} ${styles.btnStop}`} onClick={stopWebcam}>
              <span aria-hidden="true">◼</span> Close
            </button>
          </>
        ) : null}
      </div>
    </div>
  )
}
