"use client";

import { useState } from "react";

// Imagem em quadro largo (16:9). Imagem deitada: recorte normal, como sempre foi.
// Imagem em pe (miniatura de video vertical): aparece inteira no centro, com uma copia
// ampliada e desfocada dela mesma nas laterais, para nao cortar o rosto.
export function WideImage({ src, alt = "", className = "", onError }: {
  src: string; alt?: string; className?: string;
  onError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}) {
  const [tall, setTall] = useState(false);
  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-black ${className}`}>
      {tall && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-xl" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" onError={onError}
        ref={(img) => { if (img?.complete && img.naturalHeight > img.naturalWidth) setTall(true); }}
        onLoad={(e) => setTall(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
        className={`absolute inset-0 h-full w-full ${tall ? "object-contain" : "object-cover"}`} />
    </div>
  );
}
