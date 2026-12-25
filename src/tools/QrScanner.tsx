import {Camera, Copy, ExternalLink, X} from 'lucide-react';
import decodeQR from 'qr/decode.js';
import {useCallback, useEffect, useRef, useState} from 'react';
import {PRIMARY_BUTTON, SECONDARY_BUTTON} from '../components/buttonStyles';
import {IMAGE_ACCEPT, PickButtons} from '../components/FilePicker';
import type {ShowToast} from '../types/editor';
import {loadHtmlImage} from '../utils/rasterProcessor';
import {useOneImage} from './useOneImage';

const VIDEO_SIDE = 960;
/** Large first for small codes in a big photo, then smaller for blurry ones */
const PHOTO_SIDES = [1800, 900, 450];

/** Reads one picture on the device; null when no code is found. `timeLimit` is in milliseconds. */
function readCode(canvas: HTMLCanvasElement, source: CanvasImageSource, width: number, height: number, maxSide: number, timeLimit: number): string | null {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) return null;
  // Codes on a transparent background need the white
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  try {
    return decodeQR(ctx.getImageData(0, 0, canvas.width, canvas.height), {timeLimit}) || null;
  } catch {
    return null;
  }
}

/** Only web links get a button; anything else, such as `javascript:`, stays plain text. */
function webLink(text: string): URL | null {
  try {
    const url = new URL(text.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

/** Name and password from the text of a Wi-Fi code */
function wifiFrom(text: string): {name: string; password: string} | null {
  if (!/^WIFI:/i.test(text)) return null;
  const field = (key: string) => (text.slice(5).match(new RegExp(`(?:^|;)${key}:((?:\\\\.|[^\\\\;])*)`, 'i'))?.[1] ?? '').replace(/\\(.)/g, '$1');
  return {name: field('S'), password: field('P')};
}

function ScanResult({text, onToast}: {text: string; onToast: ShowToast}) {
  const link = webLink(text);
  const wifi = wifiFrom(text);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onToast('success', 'Copied');
    } catch {
      onToast('error', 'Could not copy. Select the text and copy it.');
    }
  };
  const copyButton = (value: string, label: string) => (
    <button type="button" onClick={() => void copy(value)} className={SECONDARY_BUTTON}>
      <Copy className="h-4 w-4 text-indigo-600" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
  return (
    <div role="status" className="space-y-3 rounded-xl border border-slate-200 p-4 text-left">
      <p className="max-h-48 overflow-y-auto text-base break-words whitespace-pre-wrap text-slate-900 select-text">
        {wifi ? `Wi-Fi: ${wifi.name}\nPassword: ${wifi.password || 'none'}` : text}
      </p>
      <div className="flex flex-wrap gap-2.5">
        {link && (
          <a href={link.href} target="_blank" rel="noopener noreferrer" className={`${PRIMARY_BUTTON} max-w-full`}>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Open {link.hostname}</span>
          </a>
        )}
        {wifi ? wifi.password && copyButton(wifi.password, 'Copy password') : copyButton(text, 'Copy')}
      </div>
      {link && <p className="text-xs text-slate-600">Check the address before you open it.</p>}
    </div>
  );
}

/** Reads a QR code with the camera or from a picture. Nothing leaves the device. */
export default function QrScanner({active, onToast}: {active: boolean; onToast: ShowToast}) {
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  /** Changes when a camera request is no longer wanted */
  const requestRef = useRef(0);

  const stopCamera = useCallback(() => {
    requestRef.current++;
    setCamera(null);
  }, []);
  const found = useCallback(
    (value: string) => {
      setText(value);
      setMessage('');
      stopCamera();
    },
    [stopCamera],
  );
  const {image, isLoading, open} = useOneImage(active, onToast, () => {
    stopCamera();
    setText('');
    setMessage('');
  });

  useEffect(() => {
    if (!active) stopCamera();
  }, [active, stopCamera]);
  useEffect(() => stopCamera, [stopCamera]);

  useEffect(() => {
    const video = videoRef.current;
    if (!camera || !video) return;
    video.srcObject = camera;
    void video.play().catch(() => {});
    const canvas = document.createElement('canvas');
    const timer = window.setInterval(() => {
      if (video.readyState < 2 || document.hidden) return;
      const value = readCode(canvas, video, video.videoWidth, video.videoHeight, VIDEO_SIDE, 60);
      if (value) found(value);
    }, 180);
    return () => {
      window.clearInterval(timer);
      video.srcObject = null;
      camera.getTracks().forEach((track) => track.stop());
    };
  }, [camera, found]);

  useEffect(() => {
    if (!image) return;
    let current = true;
    void (async () => {
      const element = await loadHtmlImage(image.previewUrl);
      const canvas = (canvasRef.current ??= document.createElement('canvas'));
      for (const side of PHOTO_SIDES) {
        if (!current) return;
        const value = readCode(canvas, element, image.naturalWidth, image.naturalHeight, side, 700);
        if (value) return found(value);
        // Let the page breathe between tries
        await new Promise((resolve) => window.setTimeout(resolve));
      }
      if (current) setMessage('No QR code was found. Try a sharper photo with the whole code in it.');
    })().catch(() => current && setMessage('That image could not be read.'));
    return () => {
      current = false;
    };
  }, [image, found]);

  const startCamera = async () => {
    setText('');
    setMessage('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('The live camera needs the HTTPS version of this app. Choose a picture instead.');
      return;
    }
    const request = ++requestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 1280}}});
      if (request === requestRef.current) setCamera(stream);
      else stream.getTracks().forEach((track) => track.stop());
    } catch (err) {
      if (request !== requestRef.current) return;
      const denied = err instanceof DOMException && err.name === 'NotAllowedError';
      setMessage(denied ? 'The camera is blocked. Allow it in the browser settings, or choose a picture.' : 'No camera was found. Choose a picture instead.');
    }
  };

  return (
    <div className="space-y-4">
      {camera && (
        <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-2xl bg-[#000000]">
          <video ref={videoRef} muted playsInline aria-label="Camera" className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-[#ffffff]/80" />
        </div>
      )}
      {!camera && image && <img src={image.previewUrl} alt={image.originalName} className="mx-auto max-h-56 max-w-full rounded-lg border border-slate-200" />}
      <div className="flex flex-wrap justify-center gap-2.5">
        {camera ? (
          <button type="button" onClick={stopCamera} className={SECONDARY_BUTTON}>
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Stop camera</span>
          </button>
        ) : (
          <button type="button" onClick={() => void startCamera()} className={PRIMARY_BUTTON}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>{text ? 'Scan another' : 'Scan with camera'}</span>
          </button>
        )}
        <PickButtons secondary accept={IMAGE_ACCEPT} label={isLoading ? 'Opening...' : 'Choose picture'} inputLabel="Picture with a QR code" disabled={isLoading} onFiles={open} />
      </div>
      {message && <p role="alert" className="text-sm text-slate-700">{message}</p>}
      {text && <ScanResult text={text} onToast={onToast} />}
    </div>
  );
}
