import { Link } from "react-router-dom";

export function Logo({ variant = "dark", link = true, className = "", height = 32 }) {
  const source = variant === "light" ? "/brand/fundora-wordmark-white.png" : "/brand/fundora-wordmark.png";
  const image = (
    <img
      src={source}
      alt="Fundora"
      className={`brand-logo ${className}`}
      style={{ height }}
      width={Math.round(height * 3.57)}
      draggable="false"
    />
  );
  if (!link) return image;
  return (
    <Link to="/" className="brand-logo-link" aria-label="Fundora home">
      {image}
    </Link>
  );
}

export function BrandIcon({ variant = "blue", size = 40, className = "" }) {
  const source =
    variant === "white"
      ? "/brand/fundora-icon-white.png"
      : variant === "navy"
        ? "/brand/fundora-icon-navy.png"
        : "/brand/fundora-icon-blue.png";
  return (
    <img
      src={source}
      alt=""
      aria-hidden="true"
      className={className}
      style={{ width: size, height: "auto" }}
      draggable="false"
    />
  );
}
