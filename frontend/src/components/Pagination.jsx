import Icon from "./Icon";
import styles from "./Pagination.module.css";

/* Numbered buttons with ellipses so long lists never overflow horizontally. */
function pageNumbers(page, pageCount) {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const wanted = new Set([1, pageCount, page - 1, page, page + 1]);
  if (page <= 3) {
    wanted.add(2);
    wanted.add(3);
    wanted.add(4);
  }
  if (page >= pageCount - 2) {
    wanted.add(pageCount - 3);
    wanted.add(pageCount - 2);
    wanted.add(pageCount - 1);
  }

  const sorted = [...wanted]
    .filter((value) => value >= 1 && value <= pageCount)
    .sort((a, b) => a - b);

  const items = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) {
      items.push(`gap-${value}`);
    }
    items.push(value);
  });
  return items;
}

export default function Pagination({
  label = "Pagination",
  page,
  pageCount,
  pageSize,
  totalItems,
  onPageChange,
}) {
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <nav className={styles.pagination} aria-label={label}>
      <span className={styles.summary} aria-live="polite">
        Showing {start}–{end} of {totalItems}
      </span>
      <div className={styles.controls}>
        <button
          type="button"
          className={`${styles.btn} ${styles.navBtn}`}
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <Icon name="arrow-right" size={14} className={styles.prevIcon} />
          <span>Prev</span>
        </button>

        <div className={styles.pages}>
          {pageNumbers(page, pageCount).map((item) =>
            typeof item === "number" ? (
              <button
                key={item}
                type="button"
                className={`${styles.btn} ${item === page ? styles.active : ""}`}
                onClick={() => onPageChange(item)}
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
              >
                {item}
              </button>
            ) : (
              <span key={item} className={styles.ellipsis} aria-hidden="true">
                …
              </span>
            )
          )}
        </div>

        <button
          type="button"
          className={`${styles.btn} ${styles.navBtn}`}
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          aria-label="Next page"
        >
          <span>Next</span>
          <Icon name="arrow-right" size={14} />
        </button>
      </div>
    </nav>
  );
}
