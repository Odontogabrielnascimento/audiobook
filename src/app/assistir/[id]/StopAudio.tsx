"use client";

import { useEffect } from "react";
import { usePlayer } from "@/components/player/PlayerProvider";

// Ao abrir um video, o audiolivro que estava tocando para (guarda onde parou)
export function StopAudio() {
  const p = usePlayer();
  useEffect(() => { if (p.playing) p.toggle(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
