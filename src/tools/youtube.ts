const YOUTUBE_HOST = /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/;

/** Reads the video id from any kind of YouTube link; null when there is none. */
export function parseYouTubeId(text: string): string | null {
  const link = text.match(/https?:\/\/\S+/i)?.[0] ?? `https://${text.trim()}`;
  try {
    const {hostname, pathname, searchParams} = new URL(link);
    if (!YOUTUBE_HOST.test(hostname)) return null;
    const parts = pathname.split('/').filter(Boolean);
    const id = searchParams.get('v') ?? (hostname.endsWith('youtu.be') ? parts[0] : parts[1]);
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Largest cover image YouTube has for the video. */
export async function fetchThumbnail(id: string): Promise<Blob> {
  for (const size of ['maxresdefault', 'sddefault', 'hqdefault']) {
    const response = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`, {referrerPolicy: 'no-referrer'});
    if (response.ok) return response.blob();
  }
  throw new Error('No thumbnail was found for that video.');
}
