import { useEffect, useState } from "react";
import { isDemoMedia } from "../lib/format";
import { CategoryIcon } from "./CategoryIcon";

export function ProjectCover({ project, className = "", showCategory = false, coverOnly = false }) {
  const image = project?.media?.coverImageUrl;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  const showImage = image && !isDemoMedia(image) && !failed;

  return (
    <div className={`project-cover ${coverOnly ? "project-cover--plain" : ""} ${showImage ? "project-cover--image" : ""} ${className}`}>
      {showImage ? (
        <img
          src={image}
          alt={project?.title ? `Cover artwork for ${project.title}` : "Campaign cover"}
          className="project-cover__image"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="project-cover__art" aria-hidden="true">
          <span className="project-cover__glyph">
            <CategoryIcon category={project?.category} size={26} strokeWidth={1.6} />
          </span>
          <span className="project-cover__word">{project?.category || "Fundora"}</span>
        </div>
      )}
      {showCategory && project?.category && (
        <span className="project-cover__chip">{project.category}</span>
      )}
    </div>
  );
}
