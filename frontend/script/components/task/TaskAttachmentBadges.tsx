import React from "react";
import { IconImage, IconLink } from "@/components/Icons";
import { Task } from "@/types";
export function TaskAttachmentBadges({ task }: { task: Task }) {
  const linkCount = task.referenceLinks?.length ?? task.linkCount ?? 0;
  const imgCount = task.images?.length ?? task.imageCount ?? 0;
  if (linkCount === 0 && imgCount === 0) return null;
  return (
    <div className="badge-attach-row">
      {linkCount > 0 && (
        <span className="badge-attach badge-attach-link">
          <IconLink className="icon-xs" /> {linkCount} link{linkCount > 1 ? "s" : ""}
        </span>
      )}
      {imgCount > 0 && (
        <span className="badge-attach badge-attach-img">
          <IconImage className="icon-xs" /> {imgCount} file{imgCount > 1 ? "s" : ""}
        </span>
      )}
    </div>
  );
}