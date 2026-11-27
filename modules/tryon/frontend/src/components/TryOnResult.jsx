import React from 'react'
import { COSTUMES } from './CostumeSelector'
import styles from './TryOnResult.module.css'

// Fallback emoji map for costumes that don't have an emoji field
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

export default function TryOnResult({ sourceImage, costumeId }) {
  const costume = COSTUMES.find((c) => c.id === costumeId)
  const isReady = sourceImage && costumeId
  const costumeEmoji = costume?.emoji ?? EMOJI_MAP[costumeId] ?? '🎭'

  return (
    <section className={styles.container} aria-label="Try-on result">
      <h2 className={styles.sectionTitle}>
        <span className={styles.icon} aria-hidden="true">✨</span>
        Your Transformation
      </h2>

      <div className={`${styles.canvas} ${isReady ? styles.canvasReady : ''}`}>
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

            {/* Result placeholder */}
            <div className={styles.resultCard}>
              <div className={styles.resultPlaceholder}>
                {costume.image ? (
                  <img src={costume.image} alt={costume.name} className={styles.resultCostumeImg} />
                ) : (
                  <span className={styles.processingIcon} aria-hidden="true">{costumeEmoji}</span>
                )}
                <p className={styles.processingLabel}>
                  <strong>{costume.name}</strong>
                </p>
                <p className={styles.processingNote}>AI transformation coming soon</p>
                <div className={styles.pendingBadge}>⏳ Ready to transform</div>
              </div>
              <div className={styles.cardLabel}>Result</div>
            </div>
          </div>
        )}
      </div>

      {/* Transform CTA */}
      {isReady && (
        <div className={styles.ctaRow}>
          <button className={styles.transformBtn} disabled aria-disabled="true">
            <span aria-hidden="true">🪄</span> Transform Me
            <span className={styles.transformBadge}>AI — Coming Soon</span>
          </button>
          <p className={styles.ctaNote}>AI costume overlay — backend integration in progress</p>
        </div>
      )}
    </section>
  )
}
