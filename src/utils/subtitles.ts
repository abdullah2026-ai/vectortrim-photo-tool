/** A piece of speech with its place in the sound, in seconds */
export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Longer than this is hard to read on a phone video */
const MAX_CHARS = 60;
const MAX_SECONDS = 6;

/** Cuts a long piece into short ones between words. The time is shared out by the length of the text. */
function splitCue({start, end, text}: Cue): Cue[] {
  const words = text.split(/\s+/).filter(Boolean);
  const parts = Math.min(words.length, Math.ceil(Math.max(text.length / MAX_CHARS, (end - start) / MAX_SECONDS)));
  if (parts <= 1) return [{start, end, text}];
  const lines: string[] = [];
  let line = '';
  let used = 0;
  for (const word of words) {
    const wanted = (text.length * (lines.length + 1)) / parts;
    if (line && lines.length < parts - 1 && used + word.length / 2 > wanted) {
      lines.push(line);
      line = '';
    }
    line = line ? `${line} ${word}` : word;
    used += word.length + 1;
  }
  lines.push(line);
  const total = lines.reduce((sum, l) => sum + l.length, 0);
  let at = start;
  return lines.map((l) => {
    const from = at;
    at += ((end - start) * l.length) / total;
    return {start: from, end: at, text: l};
  });
}

function srtTime(seconds: number): string {
  const ms = Math.round(Math.max(0, seconds) * 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`;
}

/** Subtitle file that CapCut, YouTube and Facebook can read */
export function toSrt(cues: Cue[]): string {
  return cues
    .flatMap(splitCue)
    .map((cue, i) => `${i + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}\n`)
    .join('\n');
}
