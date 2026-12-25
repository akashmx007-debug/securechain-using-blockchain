import { useLayoutEffect, useRef, useState } from "react";

export function useWidth() {
  const ref = useRef(null), [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element); setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
