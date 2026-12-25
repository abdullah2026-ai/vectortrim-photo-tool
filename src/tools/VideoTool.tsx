import {Clapperboard, Play, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {formatAudioTime} from '../audio/audioEngine';
import {MAX_VIDEO_MB} from '../audio/videoAudio';
import {SECONDARY_BUTTON} from '../components/buttonStyles';
import {FileDropzone, PickButtons} from '../components/FilePicker';
import {ResultActions} from '../components/ResultActions';
import {TimeField} from '../components/TimeField';
import {Choice, Slider, ToolWorkspace} from '../components/ToolUi';
import {toFile} from '../utils/fileOutput';
import {formatBytes, stripExtension} from '../utils/formatters';
import type {ToolProps} from './registry';
import {exportVideo, type VideoQuality, type VideoSize} from './videoExport';

const PICK = {accept: 'video/*,.mp4,.mov,.m4v,.webm,.mkv', inputLabel: 'Video to trim'};
const MIN_LENGTH = 0.2;

export default function VideoTool({active, onToast}: ToolProps) {
  const [source, setSource] = useState<{file: File; url: string} | null>(null);
  const [duration, setDuration] = useState(0);
  const [range, setRange] = useState({start: 0, end: 0});
  const [size, setSize] = useState<VideoSize>('original');
  const [quality, setQuality] = useState<VideoQuality>('high');
  const [sound, setSound] = useState<'keep' | 'mute'>('keep');
  const [progress, setProgress] = useState<number | null>(null);
  const [resultSize, setResultSize] = useState<{version: string; bytes: number} | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => void (source && URL.revokeObjectURL(source.url)), [source]);
  useEffect(() => {
    if (!active) videoRef.current?.pause();
  }, [active]);

  const open = ([file]: File[]) => {
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      onToast('error', `"${file.name}" is larger than ${MAX_VIDEO_MB} MB.`);
      return;
    }
    setDuration(0);
    setSource({file, url: URL.createObjectURL(file)});
  };

  if (!source) {
    return (
      <FileDropzone
        {...PICK}
        icon={Clapperboard}
        title="Drop a video to trim"
        description="Cut a part, make the file smaller, or remove the sound. Everything happens on this device."
        label="Choose Video"
        onFiles={open}
        hint={<span>MP4, MOV, WebM · up to {MAX_VIDEO_MB} MB · works offline</span>}
      />
    );
  }

  const version = JSON.stringify([source.url, range, size, quality, sound]);
  const seek = (time: number) => {
    previewingRef.current = false;
    if (videoRef.current) videoRef.current.currentTime = time;
  };
  const maxStart = Math.max(0, range.end - MIN_LENGTH);
  const minEnd = Math.min(duration, range.start + MIN_LENGTH);
  const setStart = (value: number) => {
    const start = Math.max(0, Math.min(value, maxStart));
    setRange({...range, start});
    seek(start);
  };
  const setEnd = (value: number) => {
    const end = Math.min(duration, Math.max(value, minEnd));
    setRange({...range, end});
    seek(end);
  };
  const playSelection = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = range.start;
    previewingRef.current = true;
    void video.play();
  };

  const createVideo = async () => {
    videoRef.current?.pause();
    const abort = new AbortController();
    abortRef.current = abort;
    setProgress(0);
    try {
      const blob = await exportVideo(source.file, {...range, size, quality, mute: sound === 'mute'}, setProgress, abort.signal);
      setResultSize({version, bytes: blob.size});
      return [toFile(blob, `${stripExtension(source.file.name)}-trimmed`, 'mp4')];
    } catch (err) {
      if (abort.signal.aborted) return [];
      throw err;
    } finally {
      setProgress(null);
    }
  };

  return (
    <ToolWorkspace
      label="Video preview"
      preview={
        <>
          <video
            key={source.url}
            ref={videoRef}
            src={source.url}
            controls
            playsInline
            onLoadedMetadata={(e) => {
              const length = e.currentTarget.duration;
              if (!Number.isFinite(length)) {
                onToast('error', 'The length of that video could not be read.');
                setSource(null);
                return;
              }
              setDuration(length);
              setRange({start: 0, end: length});
            }}
            onError={() => {
              onToast('error', 'This browser cannot play that video.');
              setSource(null);
            }}
            onTimeUpdate={(e) => {
              if (previewingRef.current && e.currentTarget.currentTime >= range.end) {
                previewingRef.current = false;
                e.currentTarget.pause();
              }
            }}
            className="mx-auto max-h-[60vh] max-w-full rounded-lg bg-black"
          />
          <div className="mt-3 flex flex-wrap justify-center gap-2.5">
            <button type="button" onClick={playSelection} className={SECONDARY_BUTTON}>
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Play selection</span>
            </button>
            <PickButtons {...PICK} secondary label="Change Video" disabled={progress !== null} onFiles={open} />
          </div>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2.5">
        <TimeField label="Start time" value={range.start} min={0} max={maxStart} onCommit={setStart} />
        <TimeField label="End time" value={range.end} min={minEnd} max={duration} onCommit={setEnd} />
      </div>
      <Slider label="Start" value={range.start} min={0} max={duration} step={0.1} onChange={setStart} />
      <Slider label="End" value={range.end} min={0} max={duration} step={0.1} onChange={setEnd} />
      <div className="flex gap-2">
        <button type="button" onClick={() => setStart(videoRef.current?.currentTime ?? 0)} className={`flex-1 ${SECONDARY_BUTTON}`}>
          Start here
        </button>
        <button type="button" onClick={() => setEnd(videoRef.current?.currentTime ?? duration)} className={`flex-1 ${SECONDARY_BUTTON}`}>
          End here
        </button>
      </div>
      <Choice label="Size" value={size} onChange={setSize} options={[{id: 'original', label: 'Original'}, {id: '1080', label: '1080p'}, {id: '720', label: '720p'}, {id: '480', label: '480p'}]} />
      <Choice label="Quality" value={quality} onChange={setQuality} options={[{id: 'high', label: 'High'}, {id: 'medium', label: 'Medium'}, {id: 'low', label: 'Small file'}]} />
      <Choice label="Sound" value={sound} onChange={setSound} options={[{id: 'keep', label: 'Keep'}, {id: 'mute', label: 'Remove'}]} />
      <p role="status" className="font-mono text-xs text-slate-600">
        {progress !== null
          ? `Working ${Math.round(progress * 100)}%`
          : `${formatAudioTime(range.end - range.start)} · ${formatBytes(source.file.size)}${resultSize?.version === version ? ` → ${formatBytes(resultSize.bytes)}` : ''}`}
      </p>
      <ResultActions label="Save MP4" extension="mp4" getFiles={createVideo} version={version} onToast={onToast} disabled={duration === 0 || progress !== null}>
        {progress !== null && (
          <button type="button" onClick={() => abortRef.current?.abort()} className={SECONDARY_BUTTON}>
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Cancel</span>
          </button>
        )}
      </ResultActions>
    </ToolWorkspace>
  );
}
