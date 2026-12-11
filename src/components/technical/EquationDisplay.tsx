import katex from "katex";
import { useMemo } from "react";

interface EquationDisplayProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function EquationDisplay({
  latex,
  displayMode = false,
  className = "",
}: EquationDisplayProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode]);

  return (
    <div
      className={`overflow-x-auto text-[var(--text-primary)] ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
