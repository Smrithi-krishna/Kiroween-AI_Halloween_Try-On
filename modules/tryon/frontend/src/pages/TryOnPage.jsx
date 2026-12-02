import React, { useState, useCallback, useEffect } from 'react'
import Header from '../components/Header'
import PhotoUpload from '../components/PhotoUpload'
import LiveTryOn from '../components/LiveTryOn'
import CostumeSelector from '../components/CostumeSelector'
import TryOnResult from '../components/TryOnResult'
import styles from './TryOnPage.module.css'

/**
 * Props (all optional; omitted = standalone behaviour)
 *   embedded         hide this page's own header/footer (the host app provides them)
 *   initialCostumeId preselect a try-on costume (e.g. from the catalogue)
 *   onCostumeChange  called with the new costume id (or null) when the user changes it
 */
export default function TryOnPage({ embedded = false, initialCostumeId = null, onCostumeChange } = {}) {
  const [sourceImageUrl, setSourceImageUrl] = useState(null)
  const [sourceFile, setSourceFile] = useState(null)
  const [activeInputTab, setActiveInputTab] = useState('upload') // 'upload' | 'webcam'
  const [selectedCostume, setSelectedCostumeState] = useState(initialCostumeId)

  // Follow the host's selection when it changes (e.g. user picked another costume elsewhere)
  useEffect(() => { setSelectedCostumeState(initialCostumeId) }, [initialCostumeId])

  const setSelectedCostume = useCallback((id) => {
    setSelectedCostumeState(id)
    onCostumeChange?.(id)
  }, [onCostumeChange])

  const handleImageSelected = useCallback((file, url) => {
    setSourceFile(file)
    setSourceImageUrl(url)
  }, [])

  const handleCapture = useCallback((blob, url) => {
    // Convert the blob to a File so the transform endpoint can receive it
    const file = blob instanceof File ? blob : new File([blob], 'capture.jpg', { type: 'image/jpeg' })
    setSourceFile(file)
    setSourceImageUrl(url)
  }, [])

  return (
    <div className={`${styles.page} ${embedded ? styles.embedded : ''}`}>
      {!embedded && <Header />}

      <main className={styles.main}>

        {/* ── Row 1: Photo Input ─────────────────────────────────────────── */}
        <section
          className={`${styles.card} anim-fade-up`}
          style={{ animationDelay: '0.05s' }}
          aria-label="Photo input"
        >
          {/* Tab switcher */}
          <div className={styles.tabBar} role="tablist" aria-label="Photo input method">
            <button
              role="tab"
              aria-selected={activeInputTab === 'upload'}
              className={`${styles.tab} ${activeInputTab === 'upload' ? styles.tabActive : ''}`}
              onClick={() => setActiveInputTab('upload')}
            >
              <span aria-hidden="true">📂</span> Upload
            </button>
            <button
              role="tab"
              aria-selected={activeInputTab === 'webcam'}
              className={`${styles.tab} ${activeInputTab === 'webcam' ? styles.tabActive : ''}`}
              onClick={() => setActiveInputTab('webcam')}
            >
              <span aria-hidden="true">🪄</span> Live Try-On
            </button>
          </div>

          {/* Upload panel */}
          <div
            role="tabpanel"
            aria-label="Upload photo panel"
            hidden={activeInputTab !== 'upload'}
          >
            {activeInputTab === 'upload' && (
              <PhotoUpload onImageSelected={handleImageSelected} />
            )}
          </div>

          {/* Live Try-On panel — passes costumeId so tracking activates correctly */}
          <div
            role="tabpanel"
            aria-label="Live try-on panel"
            hidden={activeInputTab !== 'webcam'}
          >
            {activeInputTab === 'webcam' && (
              <LiveTryOn
                costumeId={selectedCostume}
                onCapture={handleCapture}
              />
            )}
          </div>
        </section>

        {/* ── Row 2: Costume Selection ───────────────────────────────────── */}
        <section
          className={`${styles.card} anim-fade-up`}
          style={{ animationDelay: '0.15s' }}
          aria-label="Costume selection"
        >
          <CostumeSelector
            selectedId={selectedCostume}
            onSelect={setSelectedCostume}
          />
        </section>

        {/* ── Row 3: Result ──────────────────────────────────────────────── */}
        <section
          className={`${styles.card} ${styles.cardResult} anim-fade-up`}
          style={{ animationDelay: '0.25s' }}
          aria-label="Transformation result"
        >
          <TryOnResult
            sourceImage={sourceImageUrl}
            sourceFile={sourceFile}
            costumeId={selectedCostume}
          />
        </section>

      </main>

      {!embedded && (
        <footer className={styles.footer}>
          <p>
            <span className="anim-flicker" aria-hidden="true">🕯</span>
            &nbsp;Kiroween Virtual Try-On&nbsp;
            <span aria-hidden="true">·</span>
            &nbsp;Live face tracking powered by MediaPipe&nbsp;
            <span className="anim-flicker" style={{ animationDelay: '1.2s' }} aria-hidden="true">🕯</span>
          </p>
        </footer>
      )}
    </div>
  )
}
