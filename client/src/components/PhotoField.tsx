import { useState, useRef, useEffect } from 'react'

// Shared upload-or-camera profile photo picker, used by the New Member form and the
// Players screen's Register Player form. Camera capture reuses the same approach as the
// Attendance clock-in photo feature (TimeClockPanel.tsx) — getUserMedia + canvas capture,
// downscaled before storing so photos stay small in the shared 5mb JSON request limit.

function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  async function start() {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setReady(true)
    } catch {
      setError('Camera access is needed to take a photo. Please allow camera access and try again.')
    }
  }
  function stop() {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    setReady(false)
  }
  function capture(): string | null {
    const video = videoRef.current
    if (!video || !video.videoWidth) return null
    const targetW = 320
    const scale = targetW / video.videoWidth
    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.6)
  }
  return { videoRef, ready, error, start, stop, capture }
}

function CameraCaptureModal({ onClose, onCapture }: { onClose: () => void; onCapture: (photo: string) => void }) {
  const cam = useCamera()
  const [captured, setCaptured] = useState<string | null>(null)

  useEffect(() => {
    cam.start()
    return () => cam.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleCapture() {
    const photo = cam.capture()
    if (photo) { setCaptured(photo); cam.stop() }
  }
  function retake() {
    setCaptured(null)
    cam.start()
  }
  function use() {
    if (captured) { onCapture(captured); onClose() }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-medium text-dg">Take Photo</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><i className="ti ti-x" /></button>
        </div>
        <div className="rounded-lg overflow-hidden bg-black aspect-[4/3] flex items-center justify-center mb-4">
          {cam.error ? (
            <p className="text-white text-sm text-center px-4">{cam.error}</p>
          ) : captured ? (
            <img src={captured} alt="Captured" className="w-full h-full object-cover" />
          ) : (
            <video ref={cam.videoRef} muted playsInline className="w-full h-full object-cover" />
          )}
        </div>
        {!captured ? (
          <button
            onClick={handleCapture}
            disabled={!cam.ready}
            className="w-full h-12 rounded-lg bg-dg text-white font-semibold hover:bg-dg-light transition-colors disabled:opacity-40"
          >
            <i className="ti ti-camera mr-2" />Capture
          </button>
        ) : (
          <div className="flex gap-2">
            <button onClick={retake} className="flex-1 h-12 rounded-lg border border-border text-dg font-medium hover:bg-surface transition-colors">
              Retake
            </button>
            <button onClick={use} className="flex-1 h-12 rounded-lg bg-olive text-white font-semibold hover:opacity-90 transition-colors">
              Use Photo
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function fileToDataUrl(file: File, targetW = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, targetW / img.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(reader.result as string); return }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.7))
      }
      img.onerror = () => resolve(reader.result as string)
      img.src = reader.result as string
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

// `photo` is a base64 data URL or null. Call `onChange` with the new value (or null to
// remove). `label` overrides the small helper text under the preview circle.
export function PhotoField({ photo, onChange, label }: { photo: string | null; onChange: (p: string | null) => void; label?: string }) {
  const [showCamera, setShowCamera] = useState(false)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    onChange(await fileToDataUrl(file))
  }

  return (
    <div className="flex items-center gap-3">
      <div className="w-14 h-14 rounded-full bg-surface border border-border flex items-center justify-center overflow-hidden flex-shrink-0 relative group">
        {photo ? <img src={photo} alt="" className="w-full h-full object-cover" /> : <i className="ti ti-user text-gray-400 text-xl" />}
        {photo && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs transition-opacity"
            title="Remove photo"
          >
            <i className="ti ti-x" />
          </button>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <div className="text-xs text-gray-500">{label || 'Profile photo (optional)'}</div>
        <div className="flex gap-2">
          <label className="text-xs font-medium text-dg border border-border rounded-md px-2 py-1 cursor-pointer hover:bg-surface transition-colors">
            <i className="ti ti-upload mr-1" />Upload
            <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
          </label>
          <button
            type="button"
            onClick={() => setShowCamera(true)}
            className="text-xs font-medium text-dg border border-border rounded-md px-2 py-1 hover:bg-surface transition-colors"
          >
            <i className="ti ti-camera mr-1" />Use Camera
          </button>
        </div>
      </div>
      {showCamera && <CameraCaptureModal onClose={() => setShowCamera(false)} onCapture={p => onChange(p)} />}
    </div>
  )
}
