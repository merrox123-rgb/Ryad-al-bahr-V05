import { useEffect, useRef, useState } from "react";
import SignaturePad from "signature_pad";
import { Eraser, PenLine } from "lucide-react";

export default function Signature({
  en,
  update,
  labels,
}: {
  en: boolean;
  update: (png: string) => void;
  labels?: { clear: string; draw: string; short: string };
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<SignaturePad | null>(null);
  const [ink, setInk] = useState(false);
  const [short, setShort] = useState(false);
  useEffect(() => {
    const el = canvas.current!;
    const p = new SignaturePad(el, {
      penColor: "#123344",
      backgroundColor: "#fff",
      minWidth: 1,
      maxWidth: 2.6,
      minDistance: 1,
    });
    pad.current = p;
    const begin = () => {
      setInk(true);
      setShort(false);
      update("");
    };
    const end = () => {
      const valid =
        !p.isEmpty() &&
        p
          .toData()
          .some(({ points }) =>
            points.some(
              (pt) => Math.hypot(pt.x - points[0].x, pt.y - points[0].y) > 3,
            ),
          );
      setShort(!valid);
      update(valid ? p.toDataURL("image/png") : "");
    };
    p.addEventListener("beginStroke", begin);
    p.addEventListener("endStroke", end);
    let width = 0;
    const observer = new ResizeObserver(() => {
      if (!el.clientWidth) return;
      const ratio = Math.max(window.devicePixelRatio, 1);
      const scale = width ? el.clientWidth / width : 1;
      width = el.clientWidth;
      const data = p.toData();
      el.width = Math.round(width * ratio);
      el.height = Math.round(el.clientHeight * ratio);
      el.getContext("2d")!.scale(ratio, ratio);
      p.fromData(
        data.map((group) => ({
          ...group,
          points: group.points.map((pt) => ({
            ...pt,
            x: pt.x * scale,
            y: pt.y * scale,
          })),
        })),
      );
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      p.off();
      p.removeEventListener("beginStroke", begin);
      p.removeEventListener("endStroke", end);
    };
  }, [update]);
  return (
    <div className="sign">
      <div className="spread">
        <strong>Signature</strong>
        <button
          type="button"
          onClick={() => {
            pad.current?.clear();
            setInk(false);
            setShort(false);
            update("");
          }}
        >
          <Eraser size={16} />
          {labels?.clear ?? (en ? "Clear signature" : "Effacer la signature")}
        </button>
      </div>
      <div className="pad">
        <canvas
          ref={canvas}
          aria-label={labels?.draw ?? (en ? "Draw your signature" : "Tracer votre signature")}
        />
        {!ink && (
          <span>
            <PenLine size={18} />
            {labels?.draw ?? (en ? "Sign here" : "Signez ici")}
          </span>
        )}
      </div>
      {short && (
        <small role="alert">
          {labels?.short ?? (en
            ? "Draw a signature, not just a dot."
            : "Tracez votre signature. Un point seul ne suffit pas.")}
        </small>
      )}
    </div>
  );
}
