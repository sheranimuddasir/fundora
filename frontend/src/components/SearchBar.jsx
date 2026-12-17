import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function SearchBar({
  defaultValue = "",
  onSearch,
  placeholder = "Search campaigns, creators, categories…",
  size = "md",
  autoFocus = false,
  className = "",
  showButton = true,
  buttonLabel = "Search"
}) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef(null);

  useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  function submit(event) {
    event.preventDefault();
    onSearch?.(value.trim());
  }

  return (
    <form className={`search-bar search-bar--${size} ${!showButton ? "search-bar--no-button" : ""} ${className}`} onSubmit={submit} role="search">
      <Search size={size === "lg" ? 20 : 18} className="search-bar__icon" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label="Search Fundora"
        className="search-bar__input"
      />
      {value && (
        <button type="button" className="search-bar__clear" onClick={() => setValue("")} aria-label="Clear search">
          ×
        </button>
      )}
      {showButton && (
        <button type="submit" className="search-bar__button">
          {buttonLabel}
        </button>
      )}
    </form>
  );
}
