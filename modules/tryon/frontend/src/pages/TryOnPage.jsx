import React, { useState, useCallback } from 'react'
import Header from '../components/Header'
import PhotoUpload from '../components/PhotoUpload'
import LiveTryOn from '../components/LiveTryOn'
import CostumeSelector from '../components/CostumeSelector'
import TryOnResult from '../components/TryOnResult'
import styles from './TryOnPage.module.css'

export default function TryOnPage() {
  const [sourceImageUrl, setSourceImageUrl] = useState(null)
  const [sourceFile, setSourceFile] = useState(null)
  const [activeInputTab, setActiveInputTab] = useState('upload') // 'upload' | 'webcam'
  const [selectedCostume, setSelectedCostume] = useState(null)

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
    <div className={styles.page}>
      <Header />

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

      <footer className={styles.footer}>
        <p>
          <span className="anim-flicker" aria-hidden="true">🕯</span>
          &nbsp;Kiroween Virtual Try-On&nbsp;
          <span aria-hidden="true">·</span>
          &nbsp;Live face tracking powered by MediaPipe&nbsp;
          <span className="anim-flicker" style={{ animationDelay: '1.2s' }} aria-hidden="true">🕯</span>
        </p>
      </footer>
    </div>
  )
}
