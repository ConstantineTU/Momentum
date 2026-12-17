import { useEffect, useState } from "react";

const prefersLessMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How many letters of the text have been typed: one more every 50 to 70 ms. */
export function useTyping(text: string): number {
  const [progress, setProgress] = useState({ text, typed: 0 });
  const [atOnce] = useState(prefersLessMotion);

  useEffect(() => {
    if (atOnce) return;
    let timer: ReturnType<typeof setTimeout>;
    const typeUpTo = (typed: number) => {
      timer = setTimeout(
        () => {
          setProgress({ text, typed });
          if (typed < text.length) typeUpTo(typed + 1);
        },
        50 + Math.random() * 20,
      );
    };
    typeUpTo(1);
    return () => clearTimeout(timer);
  }, [text, atOnce]);

  if (atOnce) return text.length;
  // A new text has not been typed at all yet.
  return progress.text === text ? progress.typed : 0;
}
