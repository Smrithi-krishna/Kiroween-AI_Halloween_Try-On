/**
 * useFacePose
 * -----------
 * Initialises MediaPipe FaceLandmarker + PoseLandmarker from the locally-served
 * WASM bundle at /wasm/, runs a requestAnimationFrame detection loop against a
 * <video> element, and returns smoothed landmark results to the caller.
 *
 * Returns:
 *   { faceResult, poseResult, trackerStatus }
 *
 * trackerStatus: 'idle' | 'loading' | 'ready' | 'error'
 */

import { useRef, useState, useEffect, useCallback } from 'react'
import { FaceLandmarker, PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'

// EMA smoothing factor — 0=frozen, 1=raw
const ALPHA = 0.4

function lerp(a, b, t) { return a + (b - a) * t }

function smoothLandmarks(prev, next) {
  if (!prev || !prev.length) return next
  return next.map((lm, i) => {
    const p = prev[i] || lm
    return {
      x: lerp(p.x, lm.x, ALPHA),
      y: lerp(p.y, lm.y, ALPHA),
      z: lerp(p.z ?? 0, lm.z ?? 0, ALPHA),
      visibility: lm.visibility,
    }
  })
}

export default function useFacePose(videoRef, active) {
  const faceLandmarkerRef = useRef(null)
  const poseLandmarkerRef = useRef(null)
  const rafRef            = useRef(null)
  const prevFaceRef       = useRef(null)
  const prevPoseRef       = useRef(null)
  const lastVideoTimeRef  = useRef(-1)

  const [faceResult,    setFaceResult]    = useState(null)
  const [poseResult,    setPoseResult]    = useState(null)
  const [trackerStatus, setTrackerStatus] = useState('idle')

  /* ── Initialise detectors ── */
  useEffect(() => {
    if (!active) return
    let cancelled = false

    async function init() {
      setTrackerStatus('loading')
      try {
        const vision = await FilesetResolver.forVisionTasks('/wasm')

        const [face, pose] = await Promise.all([
          FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
              delegate: 'GPU',
            },
            outputFaceBlendshapes: false,
            outputFacialTransformationMatrixes: false,
            runningMode: 'VIDEO',
            numFaces: 1,
          }),
          PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numPoses: 1,
          }),
        ])

        if (cancelled) {
          face.close()
          pose.close()
          return
        }

        faceLandmarkerRef.current = face
        poseLandmarkerRef.current = pose
        setTrackerStatus('ready')
      } catch (err) {
        if (!cancelled) {
          console.error('[useFacePose] init error:', err)
          setTrackerStatus('error')
        }
      }
    }

    init()
    return () => { cancelled = true }
  }, [active])

  /* ── Detection loop ── */
  const detect = useCallback(() => {
    const video = videoRef.current
    const face  = faceLandmarkerRef.current
    const pose  = poseLandmarkerRef.current

    if (!video || !face || !pose || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(detect)
      return
    }

    const now = performance.now()

    // Skip duplicate frames
    if (video.currentTime === lastVideoTimeRef.current) {
      rafRef.current = requestAnimationFrame(detect)
      return
    }
    lastVideoTimeRef.current = video.currentTime

    try {
      const fr = face.detectForVideo(video, now)
      const pr = pose.detectForVideo(video, now)

      // Smooth face
      if (fr.faceLandmarks?.[0]) {
        const smoothed = smoothLandmarks(prevFaceRef.current, fr.faceLandmarks[0])
        prevFaceRef.current = smoothed
        setFaceResult({ ...fr, faceLandmarks: [smoothed] })
      } else {
        prevFaceRef.current = null
        setFaceResult(null)
      }

      // Smooth pose
      if (pr.landmarks?.[0]) {
        const smoothed = smoothLandmarks(prevPoseRef.current, pr.landmarks[0])
        prevPoseRef.current = smoothed
        setPoseResult({ ...pr, landmarks: [smoothed] })
      } else {
        prevPoseRef.current = null
        setPoseResult(null)
      }
    } catch (_) {
      // Frame skip on transient errors
    }

    rafRef.current = requestAnimationFrame(detect)
  }, [videoRef])

  /* ── Start/stop loop ── */
  useEffect(() => {
    if (trackerStatus === 'ready' && active) {
      rafRef.current = requestAnimationFrame(detect)
    }
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [trackerStatus, active, detect])

  /* ── Full cleanup on unmount ── */
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      faceLandmarkerRef.current?.close()
      poseLandmarkerRef.current?.close()
      faceLandmarkerRef.current = null
      poseLandmarkerRef.current = null
    }
  }, [])

  return { faceResult, poseResult, trackerStatus }
}
