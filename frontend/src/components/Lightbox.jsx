import { useEffect } from 'react';
import { mediaUrl } from '../services/api';

export default function Lightbox({ images, index, onClose, onIndex }) {
  const cur = images[index];
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex((index + 1) % images.length);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [index, images.length, onClose, onIndex]);
  if (!cur) return null;
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image preview" onClick={onClose}>
      <button className="lb-close" onClick={onClose} aria-label="Close">✕</button>
      {images.length > 1 && <button className="lb-prev" onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + images.length) % images.length); }} aria-label="Previous">‹</button>}
      <img src={mediaUrl(cur.url)} alt={cur.caption || ''} onClick={(e) => e.stopPropagation()} />
      {cur.caption && <div className="cap">{cur.caption}</div>}
      {images.length > 1 && <button className="lb-next" onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % images.length); }} aria-label="Next">›</button>}
    </div>
  );
}
