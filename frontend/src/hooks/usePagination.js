import { useCallback, useMemo, useState } from "react";

/**
 * Client-side pagination for a list already in memory.
 * Clamps the page when live updates shrink the list and returns to page 1
 * when resetKey (search text or filter value) changes.
 */
export default function usePagination(items, pageSize = 5, resetKey = "") {
  const [state, setState] = useState({ page: 1, key: resetKey });

  const size = Math.max(1, pageSize);
  const totalItems = items.length;
  const pageCount = Math.max(1, Math.ceil(totalItems / size));

  const rawPage = state.key === resetKey ? state.page : 1;
  const page = Math.min(Math.max(1, rawPage), pageCount);

  const setPage = useCallback(
    (next) => {
      setState((prev) => {
        const base = prev.key === resetKey ? prev.page : 1;
        const value = typeof next === "function" ? next(base) : next;
        const target = Number.isFinite(value) ? Math.trunc(value) : 1;
        return { page: Math.min(Math.max(1, target), pageCount), key: resetKey };
      });
    },
    [resetKey, pageCount]
  );

  const pageItems = useMemo(() => {
    const start = (page - 1) * size;
    return items.slice(start, start + size);
  }, [items, page, size]);

  return { page, pageCount, pageSize: size, totalItems, setPage, pageItems };
}
