// Imagem em quadro largo (16:9) sem cortar: a imagem inteira no centro e, atras dela,
// uma copia ampliada e desfocada preenchendo as laterais. Para imagem ja larga, fica igual a um recorte normal;
// para video em pe (miniatura vertical), o rosto nao e cortado.
export function WideImage({ src, alt = "", className = "", imgClassName = "", onError }: {
  src: string; alt?: string; className?: string; imgClassName?: string;
  onError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}) {
  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-black ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-xl" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" onError={onError} className={`absolute inset-0 h-full w-full object-contain ${imgClassName}`} />
    </div>
  );
}
