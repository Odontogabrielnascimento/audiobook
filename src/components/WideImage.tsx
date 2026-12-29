"use client";

import { useState } from "react";

// Imagem em quadro largo (16:9), sempre preenchendo o quadro.
// Imagem deitada: recorte pelo centro, como sempre foi.
// Imagem em pe (video vertical): o recorte sobe para a parte de cima, onde costuma estar o rosto,
// para nao cortar a boca de quem fala.
export function WideImage({ src, alt = "", className = "", onError }: {
  src: string; alt?: string; className?: string;
  onError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}) {
  const [tall, setTall] = useState(false);
  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-black ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" onError={onError}
        ref={(img) => { if (img?.complete && img.naturalHeight > img.naturalWidth) setTall(true); }}
        onLoad={(e) => setTall(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
        style={tall ? { objectPosition: "50% 22%" } : undefined}
        className="absolute inset-0 h-full w-full object-cover" />
    </div>
  );
}
