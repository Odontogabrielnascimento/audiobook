"use client";

import { useState } from "react";

// Imagem em quadro largo (16:9).
// Imagem deitada: preenche o quadro com recorte pelo centro, como sempre foi.
// Imagem em pe (video vertical): ocupa 2/3 da largura, com o recorte puxado para cima (rosto inteiro,
// com respiro), e as laterais finas mostram a propria imagem desfocada.
export function WideImage({ src, alt = "", className = "", onError }: {
  src: string; alt?: string; className?: string;
  onError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}) {
  const [tall, setTall] = useState(false);
  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-black ${className}`}>
      {tall && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" style={{ objectPosition: "50% 22%" }} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" onError={onError}
        ref={(img) => { if (img?.complete && img.naturalHeight > img.naturalWidth) setTall(true); }}
        onLoad={(e) => setTall(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
        style={tall ? { objectPosition: "50% 22%" } : undefined}
        className={`absolute inset-y-0 h-full object-cover ${tall ? "left-[17.5%] w-[65%]" : "left-0 w-full"}`} />
    </div>
  );
}
