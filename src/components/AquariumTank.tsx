import {Play, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {startAquarium} from './aquariumEngine';

/** Where the turtle's own game lives (project `finding-ahi`). Empty: the turtle only asks and never leaves */
const GAME_URL = 'https://finding-ahiii.abdullah-ibneali152pro.workers.dev/';
/** Seconds until the invitation closes by itself */
const INVITE_TIME = 12;

/** Loaded on its own, after the page, so it never slows down opening the app. */
export default function AquariumTank() {
  const backRef = useRef<HTMLCanvasElement | null>(null);
  const frontRef = useRef<HTMLCanvasElement | null>(null);
  const [played, setPlayed] = useState(false);
  const [invited, setInvited] = useState(false);

  useEffect(() => {
    if (!backRef.current || !frontRef.current) return;
    return startAquarium(backRef.current, frontRef.current, () => setPlayed(true), GAME_URL ? () => setInvited(true) : undefined);
  }, []);

  useEffect(() => {
    if (!invited) return;
    const timer = setTimeout(() => setInvited(false), INVITE_TIME * 1000);
    return () => clearTimeout(timer);
  }, [invited]);

  return (
    <>
      <button
        type="button"
        aria-label="Aquarium: tap to make the fish swim away"
        className="absolute inset-0 block h-full w-full cursor-pointer select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        <canvas ref={backRef} className="absolute inset-0 h-full w-full" />
        <canvas ref={frontRef} className="absolute inset-0 h-full w-full" />
        <span
          className={`pointer-events-none absolute inset-x-0 top-4 text-center text-sm font-medium text-[#ffffff] [text-shadow:0_1px_3px_rgb(0_0_0/0.45)] transition-opacity duration-700 motion-reduce:hidden ${played ? 'opacity-0' : ''}`}
        >
          Throw the ball or tap anywhere
        </span>
      </button>
      {invited && (
        <div
          role="dialog"
          aria-label="Finding Ahiii, a game"
          lang="bn"
          className="absolute bottom-3 left-16 flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-2xl bg-[#ffffff] py-1.5 pl-4 pr-1.5 text-[#1f2937] shadow-lg sm:left-20"
        >
          <p className="text-sm font-semibold leading-snug">
            অনেক হইছে বসে থাকা!
            <br />
            আহির খোঁজে বের হবো। যাবা সাথে?
          </p>
          <a
            href={GAME_URL}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#e11d62] px-3.5 text-sm font-bold text-[#ffffff] hover:bg-[#be1550] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e11d62]"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            চলো
          </a>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setInvited(false)}
            className="grid min-h-[44px] w-9 shrink-0 place-items-center rounded-xl text-[#64748b] hover:text-[#1f2937] focus-visible:outline-2 focus-visible:outline-[#e11d62]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
