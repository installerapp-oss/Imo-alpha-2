import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, ImagePlus, Link2, QrCode, X } from 'lucide-react';
import type { Language } from '../../shared/types';

interface QrScannerModalProps {
  open: boolean;
  language: Language;
  dark?: boolean;
  onDetected: (rawPayload: string) => void | Promise<void>;
  onClose: () => void;
}

export function QrScannerModal({
  open,
  language,
  dark = false,
  onDetected,
  onClose,
}: QrScannerModalProps) {
  const bn = language === 'bn';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handledRef = useRef(false);

  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [manualText, setManualText] = useState('');
  const [manualError, setManualError] = useState('');
  const [decodingFile, setDecodingFile] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  const emitResult = useCallback(
    (raw: string) => {
      const value = raw.trim();
      if (!value || handledRef.current) return;
      handledRef.current = true;
      stopCamera();
      void onDetected(value);
      onClose();
    },
    [onClose, onDetected, stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    handledRef.current = false;
    setCameraError('');
    setManualError('');
    setManualText('');

    let cancelled = false;
    let rafId = 0;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          bn
            ? 'এই ডিভাইসে সরাসরি ক্যামেরা স্ক্যান চালু করা যায়নি। নিচ থেকে ছবি বা লিংক দিন।'
            : 'Camera scanning is unavailable here. Upload a QR image or paste a link below.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 640 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
          setCameraReady(true);
        }

        const scanFrame = () => {
          if (cancelled || handledRef.current) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            const width = Math.min(640, v.videoWidth);
            const height = Math.round((v.videoHeight / v.videoWidth) * width);
            c.width = width;
            c.height = height;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, width, height);
              const imgData = ctx.getImageData(0, 0, width, height);
              const decoded = jsQR(imgData.data, width, height, { inversionAttempts: 'attemptBoth' });
              if (decoded?.data) {
                emitResult(decoded.data);
                return;
              }
            }
          }
          rafId = window.requestAnimationFrame(scanFrame);
        };
        rafId = window.requestAnimationFrame(scanFrame);
      } catch {
        if (!cancelled) {
          setCameraError(
            bn
              ? 'ক্যামেরার অনুমতি পাওয়া যায়নি। গ্যালারি থেকে QR ছবি বেছে নিন অথবা লিংক পেস্ট করুন।'
              : 'Camera permission denied. Pick a QR image or paste the profile link below.'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [bn, emitResult, open, stopCamera]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setManualError('');
    setDecodingFile(true);
    try {
      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('load_error'));
          el.src = objectUrl;
        });
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('canvas_error');
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const result = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
        if (result?.data) {
          emitResult(result.data);
          return;
        }
        setManualError(
          bn ? 'ছবিতে কোনো বৈধ QR কোড পাওয়া যায়নি।' : 'No valid QR code found in that image.'
        );
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    } catch {
      setManualError(bn ? 'ছবি পড়া যায়নি।' : 'Could not read image.');
    } finally {
      setDecodingFile(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualText.trim();
    if (!cleaned) {
      setManualError(bn ? 'QR লিংক বা প্রোফাইল আইডি লিখুন।' : 'Enter a QR link or profile ID.');
      return;
    }
    emitResult(cleaned);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4 pt-safe pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label={bn ? 'QR কোড স্ক্যান করুন' : 'Scan QR Code'}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl border ${
          dark ? 'bg-[#161B21] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#1E96FC]" />
            <h3 className="text-base font-semibold">
              {bn ? 'প্রোফাইল QR স্ক্যান করুন' : 'Scan Profile QR'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bn ? 'বন্ধ করুন' : 'Close'}
            className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
              dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Camera preview */}
          <div className="relative aspect-square w-full max-h-[260px] mx-auto rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />
            {cameraReady && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-[#1E96FC]/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
              />
            )}
            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center text-white/85">
                <Camera className="w-8 h-8 text-sky-400" />
                <p className="text-xs leading-relaxed">
                  {cameraError || (bn ? 'ক্যামেরা চালু হচ্ছে...' : 'Starting camera...')}
                </p>
              </div>
            )}
          </div>

          {/* Upload QR image fallback */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleFileSelected(e)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={decodingFile}
              className={`w-full min-h-[42px] rounded-xl border px-3 flex items-center justify-center gap-2 text-sm font-medium cursor-pointer transition-colors disabled:opacity-60 ${
                dark
                  ? 'border-slate-700 bg-white/5 hover:bg-white/10 text-white'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
              }`}
            >
              <ImagePlus className="w-4 h-4 text-[#1E96FC]" />
              <span>
                {decodingFile
                  ? bn
                    ? 'স্ক্যান হচ্ছে...'
                    : 'Reading QR...'
                  : bn
                    ? 'গ্যালারি থেকে QR ছবি বেছে নিন'
                    : 'Scan QR from Gallery'}
              </span>
            </button>
          </div>

          {/* Manual QR link / ID fallback */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label
              htmlFor="qr-manual-input"
              className={`block text-xs font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}
            >
              {bn ? 'অথবা QR লিংক / প্রোফাইল আইডি পেস্ট করুন' : 'Or paste QR link / Profile ID'}
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="qr-manual-input"
                  type="text"
                  value={manualText}
                  onChange={(e) => {
                    setManualText(e.target.value);
                    setManualError('');
                  }}
                  placeholder="https://imo-alpha.onrender.com/?add=..."
                  className={`w-full h-10 pl-9 pr-3 rounded-xl border text-xs focus:outline-none focus:border-[#1E96FC] ${
                    dark
                      ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
                      : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
              </div>
              <button
                type="submit"
                className="h-10 px-3.5 rounded-xl bg-[#1E96FC] hover:bg-[#0D84EA] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {bn ? 'যোগ করুন' : 'Add'}
              </button>
            </div>
            {manualError && <p className="text-xs text-rose-500">{manualError}</p>}
          </form>

          <p className={`text-[11px] text-center ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            {bn
              ? 'ফোন নম্বর ছাড়াই একে অপরের কন্টাক্টে যুক্ত হবেন।'
              : 'Adds both users to each other’s contacts without needing a phone number.'}
          </p>
        </div>
      </div>
    </div>
  );
}
