import {ExternalLink, Link2, WifiOff} from 'lucide-react';
import {useState} from 'react';
import {PRIMARY_BUTTON} from '../components/buttonStyles';
import {InternetNote, TEXT_INPUT, ToolCard} from '../components/ToolUi';
import {useOnlineStatus} from '../hooks/usePWAInstall';

/** The main address: it redirects to whichever mirror is current */
const DEFAULT_URL = 'https://savefrom.net/';
const STORAGE_KEY = 'vectortrim-downloader-url';

/** Only https links are opened, so a pasted `javascript:` link can never run here. */
function parseHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

function readSavedUrl(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_URL;
  } catch {
    return DEFAULT_URL;
  }
}

/** Shortcut to an outside downloader site. The address is editable because such sites move often. */
export default function DownloaderPanel() {
  const [address, setAddress] = useState(readSavedUrl);
  const target = parseHttpsUrl(address);
  const isOnline = useOnlineStatus();

  const handleChange = (value: string) => {
    setAddress(value);
    if (value.trim() && !parseHttpsUrl(value)) return;
    try {
      localStorage.setItem(STORAGE_KEY, value.trim());
    } catch {
      // Storage blocked: the address still works until the page closes
    }
  };

  return (
    <ToolCard
      icon={Link2}
      title="Video Downloader"
      description="Opens an outside site with ads in a new tab. Save only the video or audio file: block its notifications, and never install or run anything it offers."
    >
      <InternetNote />
      {!isOnline ? (
        <button type="button" disabled className={`mt-6 ${PRIMARY_BUTTON}`}>
          <WifiOff className="h-4 w-4" aria-hidden="true" />
          <span>No internet</span>
        </button>
      ) : target ? (
        <a href={target.href} target="_blank" rel="noopener noreferrer" className={`mt-6 ${PRIMARY_BUTTON}`}>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          <span>Open {target.hostname}</span>
        </a>
      ) : (
        <p className="mt-6 flex min-h-[44px] items-center text-sm text-slate-600">Enter a link that starts with https://</p>
      )}

      <details className="mt-6 w-full max-w-md text-xs text-slate-500">
        <summary className="cursor-pointer py-2">Link not working? Change it</summary>
        <input
          type="url"
          inputMode="url"
          value={address}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={DEFAULT_URL}
          aria-label="Downloader site link"
          className={`mt-1 ${TEXT_INPUT}`}
        />
      </details>
    </ToolCard>
  );
}
