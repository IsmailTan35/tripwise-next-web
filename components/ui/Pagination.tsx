import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

/** Page numbers in the form 1 … 4 5 [6] 7 8 … 20. */
function pageWindow(page: number, pageCount: number): Array<number | "gap"> {
  const pages = new Set<number>([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const out: Array<number | "gap"> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

const ITEM =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-md px-2 font-mono text-sm transition-colors";

/**
 * Pagination. Works with the `{ page, pageSize, totalCount }` values the API
 * returns; renders nothing if there is only one page.
 */
export function Pagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  className,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Sayfalama" className={cn("flex items-center justify-center gap-1", className)}>
      <button
        type="button"
        aria-label="Önceki sayfa"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className={cn(ITEM, "text-muted hover:bg-raised hover:text-fg disabled:opacity-40")}
      >
        <Icon name="chevronLeft" size={16} />
      </button>
      {pageWindow(page, pageCount).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-label={`Sayfa ${item}`}
            aria-current={item === page ? "page" : undefined}
            onClick={() => onPageChange(item)}
            className={cn(
              ITEM,
              item === page ? "bg-fg text-bg" : "text-muted hover:bg-raised hover:text-fg",
            )}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Sonraki sayfa"
        disabled={page >= pageCount}
        onClick={() => onPageChange(page + 1)}
        className={cn(ITEM, "text-muted hover:bg-raised hover:text-fg disabled:opacity-40")}
      >
        <Icon name="chevronRight" size={16} />
      </button>
    </nav>
  );
}
