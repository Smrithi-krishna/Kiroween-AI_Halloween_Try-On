import React, { useState, useCallback } from 'react'
import { COSTUMES } from './CostumeSelector'
import styles from './TryOnResult.module.css'

const EMOJI_MAP = {
  annabelle:     '🪆',
  nun:           '⛪',
  horror_nurse:  '🏥',
  samara:        '👁️',
  pennywise:     '🤡',
  m3gan:         '🤖',
  vampire:       '🧛',
  haunted_bride: '👰',
}

// Status the transform flow can be in
const STATUS = {
  IDLE:      'idle',
  LOADING:   'loading',
  SUCCESS:   'success',
  ERROR:     'error',
}

export default function TryOnResult({ sourceImage, costumeId, sourceFile }) {
  const costume     = COSTUMES.find((c) => c.id === costumeId)
  const isReady     = sourceImage && costumeId
  const costumeEmoji = costume?.emoji ?? EMOJI_MAP[costumeId] ?? '🎭'

  const [status,       setStatus]       = useState(STATUS.IDLE)
  const [resultImage,  setResultImage]  = useState(null)  // base64 data URL
  const [errorMessage, setErrorMessage] = useState('')

  // Reset result when inputs change
  const prevKey = React.useRef('')
  const currentKey = `${sourceImage}__${costumeId}`
  if (prevKey.current !== currentKey) {
    prevKey.current = currentKey
    if (status !== STATUS.IDLE) {
      setStatus(STATUS.IDLE)
      setResultImage(null)
      setErrorMessage('')
    }
  }

  const handleTransform = useCallback(async () => {
    if (!sourceFile || !costumeId) return

    setStatus(STATUS.LOADING)
    setResultImage(null)
    setErrorMessage('')

    const formData = new FormData()
    formData.append('photo', sourceFile)
    formData.append('costume_id', costumeId)

    try {
      const res = await fetch('/api/transform', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()

      if (!res.ok) {
        setErrorMessage(data.error ?? `Server error (${res.status})`)
        setStatus(STATUS.ERROR)
        return
      }

      if (!data.image) {
        setErrorMessage('The server returned an empty response. Please try again.')
        setStatus(STATUS.ERROR)
        return
      }

      setResultImage(`data:image/png;base64,${data.image}`)
      setStatus(STATUS.SUCCESS)
    } catch (err) {
      setErrorMessage(
        err?.message?.includes('Failed to fetch')
          ? 'Could not reach the backend server. Make sure it is running on port 8000.'
          : `Unexpected error: ${err?.message ?? err}`
      )
      setStatus(STATUS.ERROR)
    }
  }, [sourceFile, costumeId])

  const handleTryAgain = useCallback(() => {
    setStatus(STATUS.IDLE)
    setResultImage(null)
    setErrorMessage('')
  }, [])

  const handleDownload = useCallback(() => {
    if (!resultImage) return
    const a = document.createElement('a')
    a.href = resultImage
    a.download = `kiroween-${costumeId}-transformation.png`
    a.click()
  }, [resultImage, costumeId])

  return (
    <section className={styles.container} aria-label="Try-on result">
      <h2 className={styles.sectionTitle}>
        <span className={styles.icon} aria-hidden="true">✨</span>
        Your Transformation
      </h2>

      <div className={`${styles.canvas} ${isReady ? styles.canvasReady : ''}`}>

        {/* ── Empty: nothing selected ──────────────────────────────── */}
        {!sourceImage && !costumeId && (
          <div className={styles.emptyState}>
            <div className={`${styles.emptyIcon} anim-float`} aria-hidden="true">🪄</div>
            <p className={styles.emptyTitle}>Your transformation awaits</p>
            <p className={styles.emptyHint}>
              Upload a photo and choose a costume to see the magic.
            </p>
            <ul className={styles.stepList} aria-label="Steps to try on a costume">
              <li className={styles.step}>
                <span className={styles.stepNum} aria-hidden="true">1</span>
                Upload your photo or capture via webcam
              </li>
              <li className={styles.step}>
                <span className={styles.stepNum} aria-hidden="true">2</span>
                Select a costume from the gallery
              </li>
              <li className={styles.step}>
                <span className={styles.stepNum} aria-hidden="true">3</span>
                Hit <strong>Transform</strong> and behold!
              </li>
            </ul>
          </div>
        )}

        {/* ── Photo uploaded, no costume yet ───────────────────────── */}
        {sourceImage && !costumeId && (
          <div className={styles.partialState}>
            <img
              src={sourceImage}
              alt="Your photo — awaiting costume selection"
              className={styles.sourcePreview}
            />
            <div className={styles.partialOverlay}>
              <span className={styles.partialIcon} aria-hidden="true">🧥</span>
              <p>Now choose a costume…</p>
            </div>
          </div>
        )}

        {/* ── Costume chosen, no photo yet ─────────────────────────── */}
        {!sourceImage && costumeId && costume && (
          <div className={styles.partialState}>
            <div className={styles.costumeOnlyPreview}>
              {costume.image ? (
                <img src={costume.image} alt={costume.name} className={styles.costumeOnlyImg} />
              ) : (
                <span className={styles.bigEmoji} aria-hidden="true">{costumeEmoji}</span>
              )}
              <p className={styles.costumeOnlyName}>{costume.name}</p>
              <p className={styles.costumeOnlyHint}>Upload a photo or use Live Try-On</p>
            </div>
          </div>
        )}

        {/* ── Both ready — show side-by-side or result ─────────────── */}
        {isReady && costume && (
          <div className={styles.resultState}>

            {/* Source photo */}
            <div className={styles.sourceCard}>
              <img
                src={sourceImage}
                alt="Your photo"
                className={styles.resultImg}
              />
              <div className={styles.cardLabel}>Your Photo</div>
            </div>

            {/* Arrow */}
            <div className={styles.arrow} aria-hidden="true">
              <span className={styles.arrowIcon}>→</span>
              <span className={`${styles.costumePill} anim-float`} style={{ animationDelay: '0.3s' }}>
                {costumeEmoji}
              </span>
            </div>

            {/* Result card */}
            <div className={styles.resultCard}>
              {status === STATUS.IDLE && (
                <div className={styles.resultPlaceholder}>
                  {costume.image ? (
                    <img src={costume.image} alt={costume.name} className={styles.resultCostumeImg} />
                  ) : (
                    <span className={styles.processingIcon} aria-hidden="true">{costumeEmoji}</span>
                  )}
                  <p className={styles.processingLabel}><strong>{costume.name}</strong></p>
                  <p className={styles.processingNote}>Press Transform to generate</p>
                  <div className={styles.pendingBadge}>⏳ Ready to transform</div>
                </div>
              )}

              {status === STATUS.LOADING && (
                <div className={styles.loadingState} aria-live="polite" aria-label="Generating transformation">
                  <div className={styles.spinner} aria-hidden="true" />
                  <p className={styles.loadingTitle}>Casting the spell…</p>
                  <p className={styles.loadingNote}>
                    Cloudflare AI is transforming your photo.<br />
                    This takes about 20–40 seconds.
                  </p>
                </div>
              )}

              {status === STATUS.SUCCESS && resultImage && (
                <>
                  <img
                    src={resultImage}
                    alt={`You transformed as ${costume.name}`}
                    className={styles.resultImg}
                  />
                  <div className={styles.cardLabel}>{costume.name}</div>
                </>
              )}

              {status === STATUS.ERROR && (
                <div className={styles.errorState} role="alert">
                  <span className={styles.errorIcon} aria-hidden="true">⚠</span>
                  <p className={styles.errorTitle}>Transformation failed</p>
                  <p className={styles.errorMessage}>{errorMessage}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Action buttons ──────────────────────────────────────────── */}
      {isReady && (
        <div className={styles.ctaRow}>
          {(status === STATUS.IDLE || status === STATUS.ERROR) && (
            <button
              className={styles.transformBtn}
              onClick={status === STATUS.ERROR ? handleTryAgain : handleTransform}
              disabled={false}
              aria-label={status === STATUS.ERROR ? 'Try again' : 'Transform photo with AI'}
            >
              <span aria-hidden="true">{status === STATUS.ERROR ? '↺' : '🪄'}</span>
              {status === STATUS.ERROR ? 'Try Again' : 'Transform Me'}
            </button>
          )}

          {status === STATUS.LOADING && (
            <button className={`${styles.transformBtn} ${styles.transformBtnDisabled}`} disabled aria-disabled="true">
              <span className={styles.loadingDots} aria-hidden="true">●●●</span>
              Transforming…
            </button>
          )}

          {status === STATUS.SUCCESS && (
            <div className={styles.successActions}>
              <button className={styles.downloadBtn} onClick={handleDownload} aria-label="Download transformed image">
                <span aria-hidden="true">⬇</span> Download
              </button>
              <button className={styles.transformBtn} onClick={handleTryAgain} aria-label="Try a different costume">
                <span aria-hidden="true">↺</span> Try Another
              </button>
            </div>
          )}

          {status === STATUS.IDLE && (
            <p className={styles.ctaNote}>
              Powered by Cloudflare Workers AI · Free tier · No data stored
            </p>
          )}
        </div>
      )}
    </section>
  )
}
