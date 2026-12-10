import { useState } from "react";
import { PhotoViewerModal } from "../HRIS/hrisShared";

/**
 * Bukti (foto / PDF) dibuka dalam modal, bukan tab baru.
 * Pakai sebagai pengganti <a href target="_blank">.
 */
export function ProofLink({ url, label = "Bukti pembayaran", className, title, children }) {
  const [open, setOpen] = useState(false);
  if (!url) return null;
  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className={className}
        title={title || label}
      >
        {children}
      </button>
      <PhotoViewerModal open={open} url={url} label={label} onClose={() => setOpen(false)} />
    </>
  );
}

export default ProofLink;
