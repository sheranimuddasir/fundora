import { useCallback, useEffect, useRef, useState } from "react";

export function useFetch(path, deps = []) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: null });
  const [nonce, setNonce] = useState(0);
  const controllerRef = useRef(null);

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, error: null });
      return undefined;
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    import("../lib/api").then(({ api }) =>
      api
        .get(path, { signal: controller.signal })
        .then((data) => {
          if (!controller.signal.aborted) setState({ data, loading: false, error: null });
        })
        .catch((error) => {
          if (error?.name === "AbortError") return;
          setState({ data: null, loading: false, error });
        })
    );

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, nonce, ...deps]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return {
    ...state,
    reload,
    setData: (data) =>
      setState((prev) => ({ ...prev, data: typeof data === "function" ? data(prev.data) : data }))
  };
}

export function useDebounced(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useLockBody(locked) {
  useEffect(() => {
    if (!locked) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);
}
