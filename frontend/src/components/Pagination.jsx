import { ChevronLeft, ChevronRight } from "lucide-react";

function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, "ellipsis-end", pages];
  if (page >= pages - 3) return [1, "ellipsis-start", pages - 4, pages - 3, pages - 2, pages - 1, pages];
  return [1, "ellipsis-start", page - 1, page, page + 1, "ellipsis-end", pages];
}

export function Pagination({ page = 1, pages = 1, onChange, className = "" }) {
  if (pages <= 1) return null;
  const items = pageList(page, pages);
  return (
    <nav className={`pagination ${className}`} aria-label="Pagination">
      <button type="button" className="pagination__arrow" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={17} /> Previous
      </button>
      <div className="pagination__pages">
        {items.map((item) =>
          typeof item === "number" ? (
            <button
              type="button"
              key={item}
              className={`pagination__page ${item === page ? "is-active" : ""}`}
              onClick={() => onChange(item)}
              aria-current={item === page ? "page" : undefined}
            >
              {item}
            </button>
          ) : (
            <span className="pagination__ellipsis" key={item}>
              …
            </span>
          )
        )}
      </div>
      <button type="button" className="pagination__arrow" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight size={17} />
      </button>
    </nav>
  );
}
