import {Loader2, Search, YoutubeIcon} from 'lucide-react';
import {type FormEvent, useEffect, useState} from 'react';
import {PRIMARY_BUTTON} from '../components/buttonStyles';
import {ResultActions} from '../components/ResultActions';
import {Field, InternetNote, TEXT_INPUT, ToolCard} from '../components/ToolUi';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import {toFile} from '../utils/fileOutput';
import type {ToolProps} from './registry';
import {fetchThumbnail, parseYouTubeId} from './youtube';

export default function ThumbnailTool({onToast}: ToolProps) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{file: File; url: string} | null>(null);
  const [size, setSize] = useState('');
  const isOnline = useOnlineStatus();
  const id = parseYouTubeId(text);

  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setBusy(true);
    setSize('');
    try {
      const file = toFile(await fetchThumbnail(id), `youtube-${id}`, 'jpg');
      setResult({file, url: URL.createObjectURL(file)});
    } catch (err) {
      // A failed connection is a TypeError with a message that means nothing to people
      onToast('error', err instanceof Error && !(err instanceof TypeError) ? err.message : 'Could not reach YouTube.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolCard icon={YoutubeIcon} title="YouTube Thumbnail" description="Paste a video link to get its cover image.">
      <InternetNote />
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 w-full max-w-md space-y-3">
        <Field label="YouTube link">
          <input type="text" inputMode="url" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://youtu.be/..." className={TEXT_INPUT} />
        </Field>
        {text.trim() && !id && <p className="text-left text-xs text-slate-600">That is not a YouTube video link.</p>}
        <button type="submit" disabled={!id || busy || !isOnline} className={PRIMARY_BUTTON}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
          <span>Get thumbnail</span>
        </button>
      </form>
      {result && (
        <div className="mt-6 flex w-full flex-col items-center gap-4">
          <img
            src={result.url}
            alt="Video thumbnail"
            onLoad={(e) => setSize(`${e.currentTarget.naturalWidth}×${e.currentTarget.naturalHeight}`)}
            className="w-full max-w-lg rounded-lg border border-slate-200"
          />
          <p className="font-mono text-xs text-slate-500">{size}</p>
          <ResultActions label="Save JPG" extension="jpg" getFiles={async () => [result.file]} version={result.url} onToast={onToast} />
        </div>
      )}
    </ToolCard>
  );
}
