import {Loader2, Mic, Pause, Play, Scissors, Square} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {decodeAudioFile, formatAudioTime, getAudioContext, MAX_TOTAL_SECONDS} from '../audio/audioEngine';
import {encodeAudioBuffer} from '../audio/audioEncoder';
import {PRIMARY_BUTTON, SECONDARY_BUTTON} from '../components/buttonStyles';
import {ResultActions} from '../components/ResultActions';
import {ToolCard} from '../components/ToolUi';
import {toFile} from '../utils/fileOutput';
import type {ToolProps} from './registry';

/** Stops just under the Audio Trimmer's limit, so every recording can be opened there */
const MAX_SECONDS = MAX_TOTAL_SECONDS - 5;

function recordingName(): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `recording-${two(now.getDate())}-${two(now.getMonth() + 1)}-${now.getFullYear()}-${two(now.getHours())}${two(now.getMinutes())}`;
}

/** Browsers record WebM or MP4; MP3 opens everywhere. */
async function toMp3(blob: Blob): Promise<File> {
  const extension = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const {buffer} = await decodeAudioFile(new File([blob], `recording.${extension}`, {type: blob.type}));
  const mp3 = await encodeAudioBuffer(buffer, {
    format: 'mp3',
    bitrate: 192,
    wavBitDepth: 16,
    channels: 'mono',
    filename: '',
  });
  return toFile(mp3, recordingName(), 'mp3');
}

export default function RecorderTool({active, onToast, onOpenInAudio}: ToolProps) {
  const [state, setState] = useState<'idle' | 'recording' | 'paused' | 'saving'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<{file: File; url: string} | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const meterRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);
  useEffect(() => () => recorderRef.current?.stream.getTracks().forEach((track) => track.stop()), []);
  useEffect(() => {
    if (!active) playerRef.current?.pause();
  }, [active]);

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
  }, []);

  useEffect(() => {
    if (state !== 'recording') return;
    const startedAt = performance.now() - seconds * 1000;
    const timer = window.setInterval(() => {
      const elapsed = (performance.now() - startedAt) / 1000;
      setSeconds(elapsed);
      if (elapsed >= MAX_SECONDS) stop();
    }, 200);
    return () => window.clearInterval(timer);
    // `seconds` is only the starting point when recording starts or resumes
  }, [state, stop]);

  // Level meter: shows at once whether the microphone hears anything
  useEffect(() => {
    const stream = recorderRef.current?.stream;
    if (state !== 'recording' || !stream) return;
    const ctx = getAudioContext();
    void ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let frame = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(samples);
      const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v - 128)), 0) / 128;
      if (meterRef.current) meterRef.current.style.width = `${Math.min(100, peak * 140)}%`;
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
    };
  }, [state]);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onToast('error', 'Recording needs the HTTPS version of this app in an up-to-date browser.');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio: true});
    } catch (err) {
      const denied = err instanceof DOMException && err.name === 'NotAllowedError';
      onToast('error', denied ? 'Microphone is blocked. Allow it in the browser settings.' : 'No microphone was found.');
      return;
    }
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      setState('saving');
      try {
        const file = await toMp3(new Blob(chunks, {type: recorder.mimeType}));
        setResult({file, url: URL.createObjectURL(file)});
      } catch (err) {
        onToast('error', err instanceof Error ? err.message : 'Could not save the recording.');
      } finally {
        setState('idle');
      }
    };
    recorderRef.current = recorder;
    setResult(null);
    setSeconds(0);
    recorder.start(1000);
    setState('recording');
  };

  const togglePause = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (state === 'recording') {
      recorder.pause();
      setState('paused');
    } else {
      recorder.resume();
      setState('recording');
    }
  };

  const isOpen = state === 'recording' || state === 'paused';

  return (
    <ToolCard
      icon={Mic}
      title="Voice Recorder"
      description={`Records up to ${MAX_TOTAL_SECONDS / 60} minutes and saves an MP3. Nothing leaves this device.`}
    >
      <p role="timer" className="mt-6 font-mono text-4xl font-semibold tabular-nums text-slate-900">
        {formatAudioTime(seconds, false)}
      </p>
      <div className="mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <div ref={meterRef} className={`h-full bg-red-600 ${state === 'recording' ? '' : 'invisible'}`} style={{width: 0}} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {isOpen ? (
          <>
            <button type="button" onClick={togglePause} className={SECONDARY_BUTTON}>
              {state === 'recording' ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              <span>{state === 'recording' ? 'Pause' : 'Resume'}</span>
            </button>
            <button type="button" onClick={stop} className={PRIMARY_BUTTON}>
              <Square className="h-4 w-4" aria-hidden="true" />
              <span>Stop</span>
            </button>
          </>
        ) : (
          <button type="button" disabled={state === 'saving'} onClick={() => void start()} className={result ? SECONDARY_BUTTON : PRIMARY_BUTTON}>
            {state === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
            <span>{state === 'saving' ? 'Saving...' : result ? 'Record again' : 'Record'}</span>
          </button>
        )}
      </div>

      {result && (
        <div className="mt-6 flex w-full flex-col items-center gap-4 border-t border-slate-200 pt-6">
          <audio ref={playerRef} src={result.url} controls className="w-full max-w-md" />
          <ResultActions label="Save MP3" extension="mp3" getFiles={async () => [result.file]} version={result.url} onToast={onToast}>
            <button type="button" onClick={() => onOpenInAudio(result.file)} className={SECONDARY_BUTTON}>
              <Scissors className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <span>Edit in Audio Trimmer</span>
            </button>
          </ResultActions>
        </div>
      )}
    </ToolCard>
  );
}
