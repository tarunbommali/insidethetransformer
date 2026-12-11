import { ArrowLeftRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "../../state/appStore";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { TokenStripSelector, VectorBars, l2Distance } from "../shared/VectorBars";
import { buildPositionLabViewModel, buildSwappedSentence } from "./roomAdapters";

interface PreviousOrderSnapshot {
  sentence: string;
  tokenText: string;
  oldPosition: number;
  oldCombined: number[];
}

/**
 * M03 — Position Laboratory: Learned absolute positional embeddings [16, 8],
 * element-wise addition X₀ = E_token + E_position, and live token rearrangement
 * backed by real worker recomputation.
 */
export function PositionLabRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const activeForward = useAppStore((s) => s.activeForward);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const setSentence = useAppStore((s) => s.setSentence);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);

  const [previousSnapshot, setPreviousSnapshot] = useState<PreviousOrderSnapshot | null>(null);

  useEffect(() => {
    if (!tokenizerOutput && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [tokenizerOutput, computing, computationError, runSentenceComputation, sentence]);

  const vm = useMemo(() => {
    if (!tokenizerOutput || !activeForward) return null;
    return buildPositionLabViewModel(tokenizerOutput, activeForward, selectedTokenIndex ?? 0);
  }, [tokenizerOutput, activeForward, selectedTokenIndex]);

  if (computationError) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--accent-red)]/50 bg-[var(--bg-surface)] p-6 text-sm text-[var(--accent-red)]"
      >
        {computationError}
      </div>
    );
  }

  if (!vm) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        Computing positional embeddings…
      </div>
    );
  }

  const handleSwapAdjacent = (idxA: number, idxB: number) => {
    const trackedTok = vm.tokens[idxA];
    setPreviousSnapshot({
      sentence,
      tokenText: trackedTok.text,
      oldPosition: idxA,
      oldCombined: [...activeForward!.combinedEmbeddings[idxA]],
    });
    const swapped = buildSwappedSentence(vm.tokens, idxA, idxB);
    setSelectedTokenIndex(idxB);
    setSentence(swapped);
  };

  const handleLoadOrderPair = (target: string) => {
    if (vm.tokens.length > 0) {
      setPreviousSnapshot({
        sentence,
        tokenText: vm.selectedToken.text,
        oldPosition: vm.selectedIndex,
        oldCombined: [...vm.combinedEmbedding],
      });
    }
    setSentence(target);
  };

  const trackedShift =
    previousSnapshot && previousSnapshot.oldCombined.length === vm.combinedEmbedding.length
      ? l2Distance(previousSnapshot.oldCombined, vm.combinedEmbedding)
      : null;

  return (
    <div className="space-y-5">
      {/* Interactive Token Order & Rearrangement Bar */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Interactive Token Rearrangement &amp; Position Index Map
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Swap adjacent tokens or load an order-contrast pair to trigger a live worker
              recomputation and verify how position vectors change the combined representation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadOrderPair("The dog bites the man")}
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              &ldquo;The dog bites the man&rdquo;
            </button>
            <button
              type="button"
              onClick={() => handleLoadOrderPair("The man bites the dog")}
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              &ldquo;The man bites the dog&rdquo;
            </button>
          </div>
        </div>

        <TokenStripSelector
          tokens={vm.tokens}
          selectedIndex={vm.selectedIndex}
          onSelect={(idx) => setSelectedTokenIndex(idx)}
          label="Position Slots (0 .. S-1)"
        />

        {/* Swap Adjacent Controls */}
        {vm.tokens.length >= 2 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Swap adjacent positions:
            </span>
            {vm.tokens.slice(0, -1).map((tok, idx) => (
              <button
                key={`swap_${idx}`}
                type="button"
                disabled={computing}
                onClick={() => handleSwapAdjacent(idx, idx + 1)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-purple)] disabled:opacity-50"
              >
                <span>#{idx}</span>
                <ArrowLeftRight className="h-3 w-3 text-[var(--accent-purple)]" aria-hidden="true" />
                <span>#{idx + 1}</span>
              </button>
            ))}
          </div>
        )}

        {previousSnapshot && trackedShift !== null && (
          <div className="rounded-lg border border-[var(--accent-purple)]/40 bg-[var(--accent-purple)]/10 px-4 py-2.5 text-xs text-[var(--text-primary)] tabular-nums">
            Rearranged from <span className="font-mono">&ldquo;{previousSnapshot.sentence}&rdquo;</span>{" "}
            → <span className="font-mono">&ldquo;{sentence}&rdquo;</span> · L2 shift on inspected
            combined vector:{" "}
            <strong className="font-mono text-[var(--accent-purple)]">
              ‖ΔX₀‖₂ = {trackedShift.toFixed(4)}
            </strong>
          </div>
        )}
      </section>

      {/* Element-Wise Addition Breakdown Table & Vector Bars */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Element-Wise Addition for Position #{vm.selectedIndex} · &ldquo;
            {formatVisibleToken(vm.selectedToken.text)}&rdquo;
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Every coordinate d ∈ 0..7 sums the static token vector and the learned absolute position
            vector: X₀[{vm.selectedIndex}, d] = E_token[{vm.selectedToken.id}, d] + E_pos[
            {vm.selectedIndex}, d].
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <VectorBars
            label={`E_token[${vm.selectedToken.id}]`}
            values={vm.tokenEmbedding}
            accent="var(--accent-cyan)"
            compact
          />
          <VectorBars
            label={`+ E_pos[${vm.selectedIndex}]`}
            values={vm.positionEmbedding}
            accent="var(--accent-purple)"
            compact
          />
          <VectorBars
            label={`= X₀[${vm.selectedIndex}]`}
            values={vm.combinedEmbedding}
            accent="var(--accent-primary)"
            compact
          />
        </div>

        <div className="overflow-x-auto border-t border-[var(--border-subtle)] pt-4">
          <table className="w-full border-collapse text-right font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <th className="py-1.5 text-left">Dim</th>
                <th className="py-1.5">E_token[{vm.selectedToken.id}]</th>
                <th className="py-1.5">+ E_pos[{vm.selectedIndex}]</th>
                <th className="py-1.5">= Combined X₀[{vm.selectedIndex}]</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/60">
              {vm.additionTerms.map((row) => (
                <tr key={row.dim}>
                  <td className="py-1.5 text-left text-[var(--text-muted)]">d{row.dim}</td>
                  <td className="py-1.5 text-[var(--accent-cyan)]">
                    {row.tokenVal >= 0 ? "+" : ""}
                    {row.tokenVal.toFixed(5)}
                  </td>
                  <td className="py-1.5 text-[var(--accent-purple)]">
                    {row.posVal >= 0 ? "+" : ""}
                    {row.posVal.toFixed(5)}
                  </td>
                  <td className="py-1.5 font-semibold text-[var(--text-primary)]">
                    {row.sumVal >= 0 ? "+" : ""}
                    {row.sumVal.toFixed(5)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full S x 8 Positional Signature Matrix */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          Learned Positional Embedding Matrix Slice (E_position[0..{vm.tokens.length - 1}, 0..7])
        </h3>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Each sequence slot owns an independent 8D learned vector initialized via Mulberry32.
        </p>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-center font-mono text-[11px] tabular-nums">
            <thead>
              <tr className="text-[var(--text-muted)]">
                <th className="p-1.5 text-left">Slot</th>
                {Array.from({ length: 8 }, (_, d) => (
                  <th key={d} className="p-1.5 font-medium">
                    d{d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vm.allPositionEmbeddings.map((row, pos) => (
                <tr
                  key={`pos_row_${pos}`}
                  onClick={() => setSelectedTokenIndex(pos)}
                  className={`cursor-pointer ${
                    pos === vm.selectedIndex
                      ? "bg-[var(--accent-purple)]/14 font-semibold text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/50"
                  }`}
                >
                  <td className="p-1.5 text-left">
                    #{pos} {formatVisibleToken(vm.tokens[pos].text)}
                  </td>
                  {row.map((val, d) => (
                    <td key={`pos_${pos}_${d}`} className="p-1.5">
                      {val >= 0 ? "+" : ""}
                      {val.toFixed(3)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
