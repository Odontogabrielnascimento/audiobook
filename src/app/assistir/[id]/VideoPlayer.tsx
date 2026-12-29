"use client";

import { useEffect, useRef } from "react";
import { usePlayer } from "@/components/player/PlayerProvider";

type Props = { src: string; title: string; bookId: string; chapterId: string; startAt: number; nextChapterId: string | null; vertical?: boolean; backdrop?: string | null };

const SAVE_EVERY_MS = 15_000;

function newId() {
  try { return crypto.randomUUID(); } catch {
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
      (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));
  }
}

// Player da Bunny com retomada e progresso (player.js, como na documentacao da Bunny).
// Grava pelo mesmo caminho do audio: entra em "Continuar ouvindo", no ranking e no dashboard.
export function VideoPlayer({ src, title, bookId, chapterId, startAt, nextChapterId, vertical = false, backdrop = null }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const audio = usePlayer();

  // Ao abrir um video, o audiolivro que estava tocando para (guarda onde parou)
  useEffect(() => { if (audio.playing) audio.toggle(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const session = newId();
    let position = startAt;
    let last = -1;
    let listened = 0;
    let lastSave = Date.now();
    let current = chapterId;

    const save = (beacon = false) => {
      const sent = Math.floor(listened);
      listened -= sent;
      const body = JSON.stringify({ bookId, chapterId: current, position, session, listened: sent });
      if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/progress", new Blob([body], { type: "application/json" }));
      else fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
      lastSave = Date.now();
    };

    // O iframe nasce pelo script, depois do player.js estar ouvindo (senao o "ready" nao chega)
    const iframe = document.createElement("iframe");
    iframe.src = startAt > 5 ? `${src}&t=${Math.floor(startAt)}` : src;
    iframe.title = title;
    iframe.allow = "accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    iframe.className = "absolute inset-0 h-full w-full border-0";

    let player: import("player.js").Player | null = null;
    let cancelled = false;
    import("player.js").then(({ default: playerjs }) => {
      if (cancelled) return;
      el.append(iframe);
      player = new playerjs.Player(iframe);
      player.on("ready", () => {
        player!.on("timeupdate", (d) => {
          if (!d) return;
          const delta = d.seconds - last;
          if (last >= 0 && delta > 0 && delta < 3) listened += delta;
          last = d.seconds;
          position = d.seconds;
          if (Date.now() - lastSave > SAVE_EVERY_MS) save();
        });
        player!.on("seeked", () => { last = -1; });
        player!.on("pause", () => save());
        player!.on("ended", () => {
          if (nextChapterId) {
            // Terminou: "Continuar" passa a apontar o proximo episodio, do comeco
            save();
            current = nextChapterId; position = 0; save();
          } else {
            position = 0; save();
            fetch("/api/shelf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookId }) }).catch(() => {});
          }
        });
      });
    });

    const onHide = () => { if (document.visibilityState === "hidden") save(true); };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onHide);
      if (last >= 0) save(true);
      iframe.remove();
    };
  }, [src, title, bookId, chapterId, startAt, nextChapterId]);

  if (!vertical) return <div ref={box} className="relative aspect-video w-full overflow-hidden rounded-xl bg-black" />;
  // Video em pe: o player fica no formato dele, no centro, e as laterais mostram a imagem do proprio video desfocada
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-black sm:aspect-video">
      {backdrop && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={backdrop} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-2xl" />
      )}
      <div className="absolute inset-0 bg-black/30" aria-hidden />
      <div ref={box} className="relative mx-auto aspect-[9/16] h-full max-w-full overflow-hidden bg-black" />
    </div>
  );
}
