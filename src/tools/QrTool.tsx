import {QrCode} from 'lucide-react';
import {lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {encode, renderSVG} from 'uqr';
import {ResultActions} from '../components/ResultActions';
import {Choice, Field, TEXT_INPUT, ToolCard} from '../components/ToolUi';
import {toFile} from '../utils/fileOutput';
import {canvasToBlob} from '../utils/rasterProcessor';
import type {ToolProps} from './registry';

/** Has the decoder in it, so it loads only when it is needed */
const QrScanner = lazy(() => import('./QrScanner'));

const OPTIONS = {ecc: 'M', border: 4} as const;
const PNG_SIDE = 1024;

/** Wi-Fi QR text; phones expect these characters to be escaped */
function wifiText(name: string, password: string): string {
  const escape = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');
  return password ? `WIFI:T:WPA;S:${escape(name)};P:${escape(password)};;` : `WIFI:T:nopass;S:${escape(name)};;`;
}

export default function QrTool({active, onToast}: ToolProps) {
  const [mode, setMode] = useState<'make' | 'scan'>('make');
  const [kind, setKind] = useState<'text' | 'wifi'>('text');
  const [text, setText] = useState('');
  const [wifi, setWifi] = useState({name: '', password: ''});
  const [format, setFormat] = useState<'png' | 'svg'>('png');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const content = kind === 'text' ? text.trim() : wifi.name ? wifiText(wifi.name, wifi.password) : '';
  const code = useMemo(() => {
    if (!content) return null;
    try {
      return encode(content, OPTIONS);
    } catch {
      return 'too-long' as const;
    }
  }, [content]);
  const ready = code !== null && code !== 'too-long';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !code || code === 'too-long') return;
    // Whole pixels per square keep the edges sharp for scanners
    const cell = Math.max(1, Math.floor(PNG_SIDE / code.size));
    canvas.width = canvas.height = cell * code.size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000000';
    code.data.forEach((row, y) => row.forEach((dark, x) => dark && ctx.fillRect(x * cell, y * cell, cell, cell)));
  }, [code, mode]);

  const createFile = async () => {
    if (!ready || !canvasRef.current) return [];
    const blob =
      format === 'svg' ? new Blob([renderSVG(content, OPTIONS)]) : await canvasToBlob(canvasRef.current, 'image/png');
    return [toFile(blob, kind === 'wifi' ? `wifi-${wifi.name}` : 'qr-code', format)];
  };

  return (
    <ToolCard icon={QrCode} title="QR Code" description="Make a code that never expires, or read one. Both happen on this device.">
      <div className="mt-6 w-full max-w-md space-y-4">
        <Choice label="What to do" value={mode} onChange={setMode} options={[{id: 'make', label: 'Make a code'}, {id: 'scan', label: 'Scan a code'}]} />
        {mode === 'scan' ? (
          <Suspense fallback={<p className="text-sm text-slate-600">Loading...</p>}>
            <QrScanner active={active} onToast={onToast} />
          </Suspense>
        ) : (
          <>
            <Choice label="Type" value={kind} onChange={setKind} options={[{id: 'text', label: 'Link or text'}, {id: 'wifi', label: 'Wi-Fi'}]} />
            {kind === 'text' ? (
              <Field label="Link or text">
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="https://" className={`${TEXT_INPUT} h-auto py-2.5`} />
              </Field>
            ) : (
              <>
                <Field label="Wi-Fi name">
                  <input value={wifi.name} onChange={(e) => setWifi({...wifi, name: e.target.value})} autoComplete="off" className={TEXT_INPUT} />
                </Field>
                <Field label="Password (leave empty for open Wi-Fi)">
                  <input value={wifi.password} onChange={(e) => setWifi({...wifi, password: e.target.value})} autoComplete="off" className={TEXT_INPUT} />
                </Field>
              </>
            )}
            {code === 'too-long' && <p role="alert" className="text-xs text-red-600">That text is too long for a QR code.</p>}
            {ready && (
              <>
                <canvas ref={canvasRef} aria-label="QR code" className="mx-auto w-full max-w-[260px] rounded-lg border border-slate-200" />
                <Choice label="Save as" value={format} onChange={setFormat} options={[{id: 'png', label: 'PNG'}, {id: 'svg', label: 'SVG'}]} />
                <div className="flex justify-center">
                  <ResultActions label="Save QR" extension={format} getFiles={createFile} version={JSON.stringify([content, format])} onToast={onToast} />
                </div>
              </>
            )}
          </>
        )}
      </div>
    </ToolCard>
  );
}
