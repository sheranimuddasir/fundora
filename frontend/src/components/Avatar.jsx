import { useState } from "react";
import { initials } from "../lib/format";

const COLORS = [
  ["#e0f2fe", "#0369a1"],
  ["#ede9fe", "#6d28d9"],
  ["#dcfce7", "#15803d"],
  ["#ffedd5", "#c2410c"],
  ["#fce7f3", "#be185d"],
  ["#fef3c7", "#a16207"],
  ["#e0e7ff", "#4338ca"],
  ["#ccfbf1", "#0f766e"]
];

function hash(value = "") {
  let total = 0;
  for (let i = 0; i < value.length; i += 1) total = (total * 31 + value.charCodeAt(i)) % COLORS.length;
  return total;
}

export function Avatar({ name = "Fundora", src = null, size = 40, className = "" }) {
  const [failed, setFailed] = useState(false);
  const [bg, fg] = COLORS[hash(name)];
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.34), background: bg, color: fg };

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        className={`avatar ${className}`}
        style={{ width: size, height: size }}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className={`avatar avatar--initials ${className}`} style={style} aria-label={name}>
      {initials(name) || "F"}
    </span>
  );
}
