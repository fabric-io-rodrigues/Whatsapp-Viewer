import { useEffect, useRef, useState } from 'react';

/** true depois que o elemento entra (ou chega perto) da área visível — uma vez só. */
export function useInView<T extends Element>(rootMargin = '200px') {
  const ref = useRef<T>(null);
  // Sem IntersectionObserver (navegadores antigos): considera visível de imediato.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, rootMargin]);

  return { ref, inView };
}
