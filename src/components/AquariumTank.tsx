import {useEffect, useRef, useState} from 'react';
import {startAquarium} from './aquariumEngine';

/** Loaded on its own, after the page, so it never slows down opening the app. */
export default function AquariumTank() {
  const backRef = useRef<HTMLCanvasElement | null>(null);
  const frontRef = useRef<HTMLCanvasElement | null>(null);
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    if (!backRef.current || !frontRef.current) return;
    return startAquarium(backRef.current, frontRef.current, () => setPlayed(true));
  }, []);

  return (
    <button
      type="button"
      aria-label="Aquarium: tap to make the fish swim away and the ball jump"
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
  );
}
