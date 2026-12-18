"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { PlayerBar } from "./PlayerBar";

export type PlayerChapter = { id: string; title: string; duration: number };
export type PlayerBook = { id: string; slug: string; title: string; author: string; coverUrl: string | null; partial?: boolean };

type Queue = { book: PlayerBook; chapters: PlayerChapter[]; index: number };

type PlayerState = {
  queue: Queue | null;
  playing: boolean;
  current: number;
  duration: number;
  rate: number;
  sleepAt: number | null; // timestamp em ms
  error: string | null;
  // Aviso de conexao: sem internet (esperando) ou conexao de volta (some sozinho)
  notice: { kind: "offline" | "back"; at: number } | null;
  play: (book: PlayerBook, chapters: PlayerChapter[], index: number, startAt?: number) => void;
  toggle: () => void;
  seek: (t: number) => void;
  skip: (delta: number) => void;
  goTo: (index: number) => void;
  setRate: (r: number) => void;
  setSleep: (minutes: number | null) => void;
  close: () => void;
};

const Ctx = createContext<PlayerState | null>(null);

export function usePlayer() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlayer fora do PlayerProvider");
  return ctx;
}

const SAVE_EVERY_MS = 15_000;
const SESSION_GAP_MS = 30 * 60_000; // pausa maior que isso comeca nova sessao de escuta
const LOCAL_KEY = "player-last";

function newId() {
  try { return crypto.randomUUID(); } catch {
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
      (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));
  }
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<Queue | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRateState] = useState(1);
  const [sleepAt, setSleepAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<PlayerState["notice"]>(null);
  // Estatisticas: segundos de audio tocados desde o ultimo envio, e a sessao de escuta atual
  const listened = useRef(0);
  const lastTime = useRef<number | null>(null);
  const session = useRef<{ id: string; bookId: string; lastActive: number } | null>(null);
  // Conexao: a pessoa quer ouvir (deu play) e a posicao a retomar quando a internet voltar
  const wantPlaying = useRef(false);
  const resumeAt = useRef<number | null>(null);
  const pendingStart = useRef(0);
  const lastSaved = useRef(0);
  const queueRef = useRef<Queue | null>(null);
  queueRef.current = queue;

  // Velocidade preferida fica salva no aparelho
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("player-rate"));
      if (saved >= 0.5 && saved <= 3) setRateState(saved);
    } catch {}
  }, []);

  const saveProgress = useCallback((force = false) => {
    const q = queueRef.current;
    const a = audioRef.current;
    if (!q || !a) return;
    const now = Date.now();
    if (!force && now - lastSaved.current < SAVE_EVERY_MS) return;
    lastSaved.current = now;
    const position = Math.floor(resumeAt.current ?? a.currentTime);
    const chapterId = q.chapters[q.index].id;
    // Copia no aparelho: vale mesmo se o envio falhar por falta de internet
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ bookId: q.book.id, chapterId, position, at: now })); } catch {}
    if (!session.current || session.current.bookId !== q.book.id) session.current = { id: newId(), bookId: q.book.id, lastActive: now };
    const sent = Math.floor(listened.current);
    const body = JSON.stringify({ bookId: q.book.id, chapterId, position, session: session.current.id, listened: sent });
    if (typeof navigator !== "undefined" && navigator.onLine === false) return; // envia quando voltar
    listened.current -= sent;
    if (force && navigator.sendBeacon) {
      navigator.sendBeacon("/api/progress", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  }, []);

  const load = useCallback((q: Queue, startAt: number, autoplay: boolean) => {
    const a = audioRef.current;
    if (!a) return;
    setError(null);
    pendingStart.current = startAt;
    a.src = `/api/audio/${q.chapters[q.index].id}`;
    a.playbackRate = rate;
    if (autoplay) a.play().catch(() => setPlaying(false));
  }, [rate]);

  const play = useCallback<PlayerState["play"]>((book, chapters, index, startAt = 0) => {
    const q = { book, chapters, index };
    wantPlaying.current = true;
    resumeAt.current = null;
    setNotice(null);
    const same = queueRef.current?.book.id === book.id && queueRef.current.index === index;
    if (same && audioRef.current?.src) {
      if (startAt) audioRef.current.currentTime = startAt;
      audioRef.current.play().catch(() => {});
      return;
    }
    saveProgress(true);
    setQueue(q);
    queueRef.current = q;
    setCurrent(startAt);
    setDuration(chapters[index].duration);
    load(q, startAt, true);
  }, [load, saveProgress]);

  const goTo = useCallback((index: number) => {
    const q = queueRef.current;
    if (!q || index < 0 || index >= q.chapters.length) return;
    play(q.book, q.chapters, index, 0);
  }, [play]);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    const q = queueRef.current;
    if (!a || !q) return;
    if (resumeAt.current !== null) {
      // Estava esperando a internet: tocar de novo tenta recarregar agora; pausar desiste de retomar
      if (wantPlaying.current) { wantPlaying.current = false; setPlaying(false); return; }
      wantPlaying.current = true;
      const at = resumeAt.current; resumeAt.current = null;
      load(q, at, true);
      return;
    }
    if (a.paused) { wantPlaying.current = true; a.play().catch(() => {}); }
    else { wantPlaying.current = false; a.pause(); }
  }, [load]);

  const seek = useCallback((t: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(t, a.duration || t));
    setCurrent(a.currentTime);
  }, []);

  const skip = useCallback((delta: number) => {
    const a = audioRef.current;
    if (a) seek(a.currentTime + delta);
  }, [seek]);

  const setRate = useCallback((r: number) => {
    setRateState(r);
    if (audioRef.current) audioRef.current.playbackRate = r;
    try { localStorage.setItem("player-rate", String(r)); } catch {}
  }, []);

  const setSleep = useCallback((minutes: number | null) => {
    setSleepAt(minutes ? Date.now() + minutes * 60_000 : null);
  }, []);

  const close = useCallback(() => {
    saveProgress(true);
    wantPlaying.current = false;
    resumeAt.current = null;
    setNotice(null);
    const a = audioRef.current;
    if (a) { a.pause(); a.removeAttribute("src"); a.load(); }
    setQueue(null);
    setPlaying(false);
    setSleepAt(null);
  }, [saveProgress]);

  // Temporizador de desligamento
  useEffect(() => {
    if (!sleepAt) return;
    const id = setInterval(() => {
      if (Date.now() >= sleepAt) {
        audioRef.current?.pause();
        setSleepAt(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [sleepAt]);

  // Controles na tela de bloqueio / fones de ouvido
  useEffect(() => {
    if (!queue || !("mediaSession" in navigator)) return;
    const ch = queue.chapters[queue.index];
    navigator.mediaSession.metadata = new MediaMetadata({
      title: ch.title,
      artist: queue.book.author,
      album: queue.book.title,
      artwork: queue.book.coverUrl ? [{ src: queue.book.coverUrl, sizes: "512x512" }] : [],
    });
    const ms = navigator.mediaSession;
    ms.setActionHandler("play", () => audioRef.current?.play());
    ms.setActionHandler("pause", () => audioRef.current?.pause());
    ms.setActionHandler("seekbackward", () => skip(-15));
    ms.setActionHandler("seekforward", () => skip(30));
    ms.setActionHandler("previoustrack", queue.index > 0 ? () => goTo(queue.index - 1) : null);
    ms.setActionHandler("nexttrack", queue.index < queue.chapters.length - 1 ? () => goTo(queue.index + 1) : null);
    try {
      ms.setActionHandler("seekto", (d) => { if (d.seekTime != null) seek(d.seekTime); });
    } catch {}
  }, [queue, skip, goTo, seek]);

  // Salva ao fechar/ocultar a aba
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") saveProgress(true); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [saveProgress]);

  const retried = useRef(false);

  // Sem internet: guarda a posicao e espera, em vez de mostrar erro
  const goOffline = useCallback(() => {
    const a = audioRef.current;
    if (!a || !queueRef.current) return;
    if (resumeAt.current === null) resumeAt.current = a.currentTime || pendingStart.current || 0;
    setError(null);
    setNotice({ kind: "offline", at: resumeAt.current });
    saveProgress(true);
  }, [saveProgress]);

  // Conexao de volta: recarrega o audio e continua do mesmo segundo
  const resume = useCallback(() => {
    const q = queueRef.current;
    const a = audioRef.current;
    if (!q || !a || resumeAt.current === null) return;
    const at = resumeAt.current;
    resumeAt.current = null;
    retried.current = false;
    // O audio ja baixado seguiu tocando: nao recarrega (evitaria voltar para tras)
    if (!a.paused && a.readyState >= 3) {
      setNotice({ kind: "back", at: a.currentTime });
      saveProgress(true);
      return;
    }
    setNotice({ kind: "back", at });
    load(q, at, wantPlaying.current);
    lastSaved.current = 0;
    setTimeout(() => saveProgress(true), 1500); // envia o que ficou guardado enquanto estava sem internet
  }, [load, saveProgress]);

  useEffect(() => {
    // Ao cair a internet nada aparece de imediato: o audio ja baixado continua tocando.
    // O aviso so surge quando o som realmente para (onWaiting/onError abaixo).
    const onOnline = () => {
      if (resumeAt.current !== null) resume();
      else saveProgress(true);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [resume, saveProgress]);

  // Se o audio travar carregando por 15 s com a pessoa querendo ouvir, tenta recarregar do mesmo ponto.
  // Cobre redes que "voltam" sem o navegador avisar (comum no celular).
  useEffect(() => {
    if (!queue) return;
    let lastPos = -1, stuckSince = 0;
    const id = setInterval(() => {
      const a = audioRef.current;
      if (!a || !wantPlaying.current) { stuckSince = 0; return; }
      if (resumeAt.current !== null) {
        if (navigator.onLine !== false) resume(); // tenta de novo a cada ciclo
        return;
      }
      const moving = !a.paused && a.currentTime !== lastPos;
      lastPos = a.currentTime;
      if (moving || a.ended) { stuckSince = 0; return; }
      if (!a.paused && a.readyState < 3) {
        if (!stuckSince) stuckSince = Date.now();
        if (Date.now() - stuckSince > 15_000) { stuckSince = 0; goOffline(); if (navigator.onLine !== false) resume(); }
      }
    }, 5000);
    return () => clearInterval(id);
  }, [queue, resume, goOffline]);

  // O aviso "conexao de volta" some depois de alguns segundos
  useEffect(() => {
    if (notice?.kind !== "back") return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  return (
    <Ctx.Provider value={{ queue, playing, current, duration, rate, sleepAt, error, notice, play, toggle, seek, skip, goTo, setRate, setSleep, close }}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const a = e.currentTarget;
          if (Number.isFinite(a.duration)) setDuration(a.duration);
          if (pendingStart.current) { a.currentTime = pendingStart.current; pendingStart.current = 0; }
          a.playbackRate = rate;
          retried.current = false;
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          // Conta so o audio realmente tocado: pulos (avancar, voltar, trocar faixa) nao entram
          if (lastTime.current !== null && !e.currentTarget.paused) {
            const d = t - lastTime.current;
            if (d > 0 && d < 3) listened.current += d;
          }
          lastTime.current = t;
          // Sem internet mas ainda tocando o que ja tinha baixado: atualiza o ponto de retomada
          if (resumeAt.current !== null && !e.currentTarget.paused && e.currentTarget.readyState >= 3) resumeAt.current = t;
          setCurrent(t);
          saveProgress();
        }}
        onPlay={() => {
          setPlaying(true);
          wantPlaying.current = true;
          lastTime.current = audioRef.current?.currentTime ?? null;
          const now = Date.now();
          const q = queueRef.current;
          // Nova sessao de escuta se trocou de livro ou ficou muito tempo parado
          if (q && (!session.current || session.current.bookId !== q.book.id || now - session.current.lastActive > SESSION_GAP_MS)) {
            if (session.current && listened.current >= 1) saveProgress(true);
            session.current = { id: newId(), bookId: q.book.id, lastActive: now };
          }
        }}
        onPause={() => {
          setPlaying(false);
          lastTime.current = null;
          if (session.current) session.current.lastActive = Date.now();
          saveProgress(true);
        }}
        onSeeking={() => { lastTime.current = null; }}
        onWaiting={() => { if (navigator.onLine === false && wantPlaying.current) goOffline(); }}
        onEnded={() => {
          const q = queueRef.current;
          if (q && q.index < q.chapters.length - 1) goTo(q.index + 1);
          else if (q?.book.partial) {
            setPlaying(false);
            setError("Fim da amostra grátis. Assine para ouvir o livro completo.");
          } else {
            setPlaying(false);
            // Ultima faixa terminou: o livro vai para "Concluidos"
            if (q) fetch("/api/shelf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookId: q.book.id }) }).catch(() => {});
          }
        }}
        onError={(e) => {
          const a = e.currentTarget;
          const q = queueRef.current;
          if (!q || !a.getAttribute("src")) return;
          // Sem internet: espera a conexao voltar e retoma sozinho, sem mostrar erro
          if (navigator.onLine === false) { goOffline(); return; }
          // Link temporario expirado: recarrega uma vez no mesmo ponto
          if (!retried.current) {
            retried.current = true;
            load(q, a.currentTime || current, !a.paused || playing);
            return;
          }
          // Pode ser a rede instavel: fica esperando e tenta de novo a cada 5 s (ver vigia acima)
          if (wantPlaying.current) { goOffline(); return; }
          setPlaying(false);
          setError("Não foi possível tocar este capítulo. Verifique sua assinatura ou a conexão.");
        }}
      />
      <PlayerBar />
    </Ctx.Provider>
  );
}
