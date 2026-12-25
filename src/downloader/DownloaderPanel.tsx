import {ExternalLink, Link2, Wifi, WifiOff} from 'lucide-react';
import {useState} from 'react';
import {PRIMARY_BUTTON} from '../components/buttonStyles';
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
  const NetworkIcon = isOnline ? Wifi : WifiOff;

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
    <section
      aria-label="Video downloader"
      className="flex min-h-[340px] sm:min-h-[440px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6 sm:p-10 text-center"
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Link2 className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Video Downloader</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600 leading-relaxed">
        Opens an outside site with ads in a new tab. Save only the video or audio file: block its notifications, and never install or run anything it offers.
      </p>

      <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
        <NetworkIcon className="h-3.5 w-3.5" aria-hidden="true" />
        {isOnline ? 'Needs internet' : 'You are offline. Connect to the internet to use this tool.'}
      </p>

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
          className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base sm:text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
        />
      </details>
    </section>
  );
}
