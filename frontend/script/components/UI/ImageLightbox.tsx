"use client";
import React, { useEffect } from "react";
import { IconClose } from "@/components/Icons";
import { PLACEHOLDER_TASK_IMAGE } from "@/lib/constants";
import { normalizeSafeUrl } from "@/lib/utils";
interface ImageLightboxProps {
  image: { url: string; caption?: string } | null;
  onClose: () => void;
}
export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!image) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [image, onClose]);
  if (!image) return null;
  const safeUrl = normalizeSafeUrl(image.url) || PLACEHOLDER_TASK_IMAGE;
  return (
    <div
      className="lightbox"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="lightbox-inner">
        <div className="row-between" style={{ width: "100%", color: "#ffffff" }}>
          <p className="truncate" style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
            {image.caption || "Reference Image"}
          </p>
          <button
            type="button"
            className="icon-btn"
            style={{ background: "rgba(255,255,255,0.12)", color: "#fff" }}
            onClick={onClose}
            aria-label="Close image preview"
          >

           <IconClose />
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={safeUrl}
          alt={image.caption || "Reference image"}
          className="lightbox-img"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = PLACEHOLDER_TASK_IMAGE;
          }}
        />
      </div>
    </div>
  );
}