"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Modal, SelectField } from "@/components/ui";
import type { SerializedFullSnapshot } from "@/server/queries";
import {
  computeSideBySideDiff,
  type DiffRowItem,
  type DiffWorkerResponse,
} from "@/workers/diff.worker";

export interface SnapshotDiffModalProps {
  open: boolean;
  onClose: () => void;
  chapterTitle: string;
  currentDraftMarkdown: string;
  snapshots: readonly SerializedFullSnapshot[];
}

export default function SnapshotDiffModal({
  open,
  onClose,
  chapterTitle,
  currentDraftMarkdown,
  snapshots,
}: SnapshotDiffModalProps) {
  const versionOptions = useMemo(() => {
    const opts = snapshots.map((s) => ({
      value: s.id,
      label: `${s.versionLabel} (${s.wordCount} kata) · ${s.summaryNote}`,
    }));
    return [
      { value: "LIVE_DRAFT", label: "Draf Saat Ini di Editor" },
      ...opts,
    ];
  }, [snapshots]);

  const [leftId, setLeftId] = useState<string>(
    snapshots[1]?.id ?? snapshots[0]?.id ?? "LIVE_DRAFT"
  );
  const [rightId, setRightId] = useState<string>(
    snapshots[0]?.id ?? "LIVE_DRAFT"
  );
  const [diffRows, setDiffRows] = useState<DiffRowItem[]>([]);
  const [stats, setStats] = useState({
    addedLines: 0,
    removedLines: 0,
    unchangedLines: 0,
    wordDelta: 0,
  });
  const [isComputing, setIsComputing] = useState(false);

  useEffect(() => {
    if (snapshots.length >= 2) {
      setLeftId(snapshots[1]!.id);
      setRightId("LIVE_DRAFT");
    } else if (snapshots.length === 1) {
      setLeftId(snapshots[0]!.id);
      setRightId("LIVE_DRAFT");
    }
  }, [snapshots]);

  const resolveContent = (selectedId: string): string => {
    if (selectedId === "LIVE_DRAFT") return currentDraftMarkdown;
    return (
      snapshots.find((s) => s.id === selectedId)?.contentMarkdown ?? ""
    );
  };

  useEffect(() => {
    if (!open) return;

    const leftText = resolveContent(leftId);
    const rightText = resolveContent(rightId);
    const reqId = `diff-${Date.now()}`;
    setIsComputing(true);

    let worker: Worker | null = null;
    try {
      worker = new Worker(
        new URL("../../workers/diff.worker.ts", import.meta.url)
      );
      worker.onmessage = (event: MessageEvent<DiffWorkerResponse>) => {
        if (event.data.id !== reqId) return;
        setDiffRows(event.data.rows);
        setStats(event.data.stats);
        setIsComputing(false);
      };
      worker.onerror = () => {
        const fallback = computeSideBySideDiff(leftText, rightText);
        setDiffRows(fallback.rows);
        setStats(fallback.stats);
        setIsComputing(false);
      };
      worker.postMessage({ id: reqId, leftText, rightText });
    } catch {
      const fallback = computeSideBySideDiff(leftText, rightText);
      setDiffRows(fallback.rows);
      setStats(fallback.stats);
      setIsComputing(false);
    }

    return () => {
      worker?.terminate();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, leftId, rightId, currentDraftMarkdown, snapshots]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Perbandingan Versi: ${chapterTitle}`}
      maxWidthClassName="max-w-5xl"
      footer={
        <Button variant="primary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Versi Dasar (Kiri)"
            value={leftId}
            onChange={(e) => setLeftId(e.target.value)}
            options={versionOptions}
          />
          <SelectField
            label="Versi Pembanding (Kanan)"
            value={rightId}
            onChange={(e) => setRightId(e.target.value)}
            options={versionOptions}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 brutal-panel bg-surface px-4 py-2.5 text-xs">
          <Badge variant="selesai" mono>
            +{stats.addedLines} baris tambahan
          </Badge>
          <Badge variant="kritis" mono>
            -{stats.removedLines} baris dihapus
          </Badge>
          <Badge variant="netral" mono>
            Selisih kata:{" "}
            {stats.wordDelta >= 0 ? `+${stats.wordDelta}` : stats.wordDelta}
          </Badge>
          {isComputing ? (
            <span className="font-semibold text-ink-subtle">
              Membandingkan perubahan naskah…
            </span>
          ) : null}
        </div>

        <div className="max-h-96 overflow-auto brutal-panel bg-canvas">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 border-b-2 border-ink bg-surface">
              <tr>
                <th className="w-10 px-2 py-2 text-right font-mono-tabular">
                  #
                </th>
                <th className="w-1/2 border-r-2 border-ink px-3 py-2 text-left font-bold">
                  Naskah Kiri
                </th>
                <th className="w-10 px-2 py-2 text-right font-mono-tabular">
                  #
                </th>
                <th className="w-1/2 px-3 py-2 text-left font-bold">
                  Naskah Kanan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/20">
              {diffRows.map((row, idx) => {
                const leftBg =
                  row.kind === "removed" || row.kind === "modified"
                    ? "bg-burgundy/15 text-ink"
                    : "bg-canvas text-ink";
                const rightBg =
                  row.kind === "added" || row.kind === "modified"
                    ? "bg-status-ok/15 text-ink"
                    : "bg-canvas text-ink";

                return (
                  <tr key={`diff-row-${idx}`}>
                    <td className="font-mono-tabular px-2 py-1.5 text-right text-ink-subtle select-none">
                      {row.leftLineNumber ?? ""}
                    </td>
                    <td
                      className={`border-r-2 border-ink px-3 py-1.5 whitespace-pre-wrap break-words ${leftBg}`}
                    >
                      {row.leftText}
                    </td>
                    <td className="font-mono-tabular px-2 py-1.5 text-right text-ink-subtle select-none">
                      {row.rightLineNumber ?? ""}
                    </td>
                    <td
                      className={`px-3 py-1.5 whitespace-pre-wrap break-words ${rightBg}`}
                    >
                      {row.rightText}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
