import React, { useRef, useState, useCallback } from 'react'
import styles from './PhotoUpload.module.css'

export default function PhotoUpload({ onImageSelected }) {
  const inputRef = useRef(null)
  const [preview, setPreview] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
  const MAX_MB = 10

  const processFile = useCallback((file) => {
    setError('')
    if (!file) return
    if (!ACCEPTED.includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Image must be under ${MAX_MB} MB.`)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    onImageSelected?.(file, url)
  }, [onImageSelected])

  const handleFileChange = (e) => processFile(e.target.files?.[0])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    processFile(e.dataTransfer.files?.[0])
  }, [processFile])

  const handleDragOver = (e) => { e.preventDefault(); setDragging(true) }
  const handleDragLeave = () => setDragging(false)

  const clearImage = () => {
    setPreview(null)
    setError('')
    onImageSelected?.(null, null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className={styles.container}>
      <h2 className={styles.sectionTitle}>
        <span className={styles.icon} aria-hidden="true">📸</span>
        Upload Your Photo
      </h2>

      {!preview ? (
        <div
          className={`${styles.dropzone} ${dragging ? styles.dragging : ''}`}
          onClick={() => inputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          role="button"
          tabIndex={0}
          aria-label="Upload a photo"
          onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        >
          <div className={styles.dropzoneInner}>
            <div className={styles.uploadIcon} aria-hidden="true">⬆</div>
            <p className={styles.dropLabel}>
              {dragging ? 'Release to enchant…' : 'Drop your photo here'}
            </p>
            <p className={styles.dropHint}>or click to browse</p>
            <p className={styles.dropMeta}>JPG · PNG · WebP · max 10 MB</p>
          </div>
        </div>
      ) : (
        <div className={styles.previewWrapper}>
          <img
            src={preview}
            alt="Your uploaded photo preview"
            className={styles.previewImage}
          />
          <div className={styles.previewOverlay}>
            <button
              className={styles.clearBtn}
              onClick={clearImage}
              aria-label="Remove photo"
            >
              ✕ Remove
            </button>
          </div>
          <div className={styles.previewBadge} aria-hidden="true">✓ Photo ready</div>
        </div>
      )}

      {error && (
        <p className={styles.errorMsg} role="alert" aria-live="polite">
          ⚠ {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="visually-hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  )
}
