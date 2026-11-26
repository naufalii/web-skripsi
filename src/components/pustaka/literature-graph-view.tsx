"use client";

import { Link2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  SelectField,
} from "@/components/ui";
import type {
  ReferenceRelationType,
  SerializedReference,
  SerializedReferenceLink,
} from "@/server/queries";

const RELATION_LABELS: Record<ReferenceRelationType, string> = {
  METODE_SERUPA: "Metode Serupa",
  TOPIK_SERUPA: "Mendukung Topik",
  KONTRADIKSI: "Bertentangan",
  MEMPERLUAS: "Memperluas",
  BENCHMARK_DASAR: "Benchmark Dasar",
};

export interface LiteratureGraphViewProps {
  references: readonly SerializedReference[];
  links: readonly SerializedReferenceLink[];
  onCreateLink: (payload: {
    sourceReferenceId: string;
    targetReferenceId: string;
    relationType: ReferenceRelationType;
    sharedTopicOrMethod: string;
    gapSynthesisNote: string | null;
  }) => void;
  onDeleteLink: (id: string) => void;
  isCreatingLink: boolean;
}

export default function LiteratureGraphView({
  references,
  links,
  onCreateLink,
  onDeleteLink,
  isCreatingLink,
}: LiteratureGraphViewProps) {
  const [selectedRefId, setSelectedRefId] = useState<string>(
    references[0]?.id ?? ""
  );
  const [sourceId, setSourceId] = useState(references[0]?.id ?? "");
  const [targetId, setTargetId] = useState(references[1]?.id ?? "");
  const [relationType, setRelationType] =
    useState<ReferenceRelationType>("MEMPERLUAS");
  const [sharedTopic, setSharedTopic] = useState("");
  const [gapNote, setGapNote] = useState("");

  const currentYear = new Date().getFullYear();

  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const total = references.length;
    if (total === 0) return map;

    const centerX = 480;
    const centerY = 280;
    const radiusX = Math.min(370, 190 + total * 20);
    const radiusY = Math.min(200, 110 + total * 12);

    references.forEach((ref, idx) => {
      if (total === 1) {
        map.set(ref.id, { x: centerX, y: centerY });
        return;
      }
      const angle = (2 * Math.PI * idx) / total - Math.PI / 2;
      map.set(ref.id, {
        x: Math.round(centerX + radiusX * Math.cos(angle)),
        y: Math.round(centerY + radiusY * Math.sin(angle)),
      });
    });

    return map;
  }, [references]);

  const activeReference = useMemo(
    () =>
      references.find((r) => r.id === selectedRefId) ?? references[0] ?? null,
    [references, selectedRefId]
  );

  const connectedLinks = useMemo(() => {
    if (!activeReference) return [];
    return links.filter(
      (l) =>
        l.sourceReferenceId === activeReference.id ||
        l.targetReferenceId === activeReference.id
    );
  }, [activeReference, links]);

  const refMap = useMemo(
    () => new Map(references.map((r) => [r.id, r])),
    [references]
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="lg:col-span-8 flex flex-col gap-5">
        <div className="brutal-panel bg-canvas p-4 overflow-x-auto">
          {references.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-lg font-bold text-ink">
                Belum ada referensi untuk divisualisasikan
              </p>
              <p className="mt-1 text-sm text-ink-subtle">
                Tambahkan minimal dua artikel ilmiah di tab Matriks Literatur.
              </p>
            </div>
          ) : (
            <svg
              viewBox="0 0 960 560"
              role="img"
              aria-label="Diagram keterkaitan referensi ilmiah"
              className="diagram-peta-pustaka w-full min-w-[760px] h-[520px] bg-canvas"
            >
              {/* Garis penghubung digambar lebih dulu agar label tidak tertimpa */}
              {links.map((edge) => {
                const from = nodePositions.get(edge.sourceReferenceId);
                const to = nodePositions.get(edge.targetReferenceId);
                if (!from || !to) return null;
                const isContradiction = edge.relationType === "KONTRADIKSI";

                return (
                  <line
                    key={`line-${edge.id}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={
                      isContradiction
                        ? "var(--accent-burgundy)"
                        : "var(--ink-primary)"
                    }
                    strokeWidth={2}
                    strokeDasharray={isContradiction ? "6 4" : undefined}
                  />
                );
              })}

              {/* Label relasi digeser tegak lurus dari garis agar tidak menimpa garis maupun node */}
              {links.map((edge, edgeIdx) => {
                const from = nodePositions.get(edge.sourceReferenceId);
                const to = nodePositions.get(edge.targetReferenceId);
                if (!from || !to) return null;

                const dx = to.x - from.x;
                const dy = to.y - from.y;
                const length = Math.hypot(dx, dy) || 1;
                const normalX = -dy / length;
                const normalY = dx / length;
                const along = 0.34 + ((edgeIdx * 3) % 5) * 0.08;
                const side = edgeIdx % 2 === 0 ? 1 : -1;
                const clearance =
                  Math.abs(normalX) * 56 + Math.abs(normalY) * 12 + 8;
                const labelX = Math.min(
                  900,
                  Math.max(60, from.x + dx * along + normalX * clearance * side)
                );
                const labelY = Math.min(
                  544,
                  Math.max(16, from.y + dy * along + normalY * clearance * side)
                );

                return (
                  <g key={`label-${edge.id}`}>
                    <rect
                      x={labelX - 54}
                      y={labelY - 11}
                      width={108}
                      height={22}
                      fill="var(--bg-surface)"
                      stroke="var(--ink-primary)"
                      strokeWidth={1.5}
                    />
                    <text
                      x={labelX}
                      y={labelY + 4}
                      textAnchor="middle"
                      fill="var(--ink-primary)"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {RELATION_LABELS[edge.relationType]}
                    </text>
                  </g>
                );
              })}

              {references.map((ref) => {
                const pos = nodePositions.get(ref.id);
                if (!pos) return null;
                const isSelected = activeReference?.id === ref.id;
                const isRecent = currentYear - ref.publicationYear <= 5;
                const firstAuthor = (ref.authors[0] ?? "Anonim").split(",")[0];
                const shortLabel = `${firstAuthor} (${ref.publicationYear})`;

                return (
                  <g
                    key={ref.id}
                    onClick={() => setSelectedRefId(ref.id)}
                    className="cursor-pointer"
                  >
                    {isSelected ? (
                      <rect
                        x={pos.x - 74 + 3}
                        y={pos.y - 24 + 3}
                        width={148}
                        height={48}
                        fill="var(--ink-primary)"
                      />
                    ) : null}
                    <rect
                      x={pos.x - 74}
                      y={pos.y - 24}
                      width={148}
                      height={48}
                      fill={
                        isSelected
                          ? "var(--accent-burgundy)"
                          : isRecent
                            ? "var(--bg-surface)"
                            : "var(--bg-canvas)"
                      }
                      stroke="var(--ink-primary)"
                      strokeWidth={2}
                    />
                    <text
                      x={pos.x}
                      y={pos.y - 4}
                      textAnchor="middle"
                      fill={
                        isSelected ? "var(--bg-canvas)" : "var(--ink-primary)"
                      }
                      fontSize="11"
                      fontWeight="700"
                    >
                      {shortLabel.slice(0, 20)}
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y + 12}
                      textAnchor="middle"
                      fill={
                        isSelected ? "var(--bg-canvas)" : "var(--ink-subtle)"
                      }
                      fontSize="9.5"
                    >
                      {ref.citationKey.slice(0, 20)}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Form Tautkan Dua Jurnal */}
        {references.length >= 2 ? (
          <div className="brutal-panel bg-surface p-5 flex flex-col gap-4">
            <p className="text-sm font-bold text-ink">
              Tautkan Dua Referensi
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SelectField
                label="Jurnal Sumber"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                options={references.map((r) => ({
                  value: r.id,
                  label: `${r.citationKey} (${r.publicationYear})`,
                }))}
              />
              <SelectField
                label="Tipe Relasi"
                value={relationType}
                onChange={(e) =>
                  setRelationType(e.target.value as ReferenceRelationType)
                }
                options={[
                  { value: "MEMPERLUAS", label: "Memperluas" },
                  { value: "TOPIK_SERUPA", label: "Mendukung Topik" },
                  { value: "METODE_SERUPA", label: "Metode Serupa" },
                  { value: "KONTRADIKSI", label: "Bertentangan" },
                  { value: "BENCHMARK_DASAR", label: "Benchmark Dasar" },
                ]}
              />
              <SelectField
                label="Jurnal Tujuan"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                options={references.map((r) => ({
                  value: r.id,
                  label: `${r.citationKey} (${r.publicationYear})`,
                }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Topik atau Metode Penghubung"
                value={sharedTopic}
                onChange={(e) => setSharedTopic(e.target.value)}
                placeholder="Contoh: Kuantisasi 4-bit tanpa pelatihan ulang"
              />
              <Input
                label="Catatan Sintesis Celah Riset"
                value={gapNote}
                onChange={(e) => setGapNote(e.target.value)}
                placeholder="Contoh: Belum diuji pada morfologi Bahasa Indonesia"
              />
            </div>

            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                disabled={
                  !sourceId ||
                  !targetId ||
                  sourceId === targetId ||
                  !sharedTopic.trim()
                }
                isLoading={isCreatingLink}
                onClick={() => {
                  onCreateLink({
                    sourceReferenceId: sourceId,
                    targetReferenceId: targetId,
                    relationType,
                    sharedTopicOrMethod: sharedTopic.trim(),
                    gapSynthesisNote: gapNote.trim() || null,
                  });
                  setSharedTopic("");
                  setGapNote("");
                }}
                leftIcon={<Link2 className="h-3.5 w-3.5" />}
              >
                Tautkan Jurnal
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Panel Inspeksi Samping tanpa kotak bersarang */}
      <Card surface="canvas" className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Inspeksi Jurnal</CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-0 text-sm">
          {!activeReference ? (
            <p className="p-6 text-xs text-ink-subtle">
              Pilih salah satu kotak jurnal pada peta.
            </p>
          ) : (
            <div className="divide-y-2 divide-ink">
              <div className="px-6 py-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="netral" mono>
                    {activeReference.publicationYear}
                  </Badge>
                  {currentYear - activeReference.publicationYear <= 5 ? (
                    <Badge variant="selesai">≤ 5 Thn</Badge>
                  ) : (
                    <Badge variant="draf">Klasik</Badge>
                  )}
                </div>
                <p className="font-bold leading-snug text-ink">
                  {activeReference.title}
                </p>
                <p className="text-xs text-ink-subtle">
                  {activeReference.authors.join("; ")}
                </p>
              </div>

              <div className="px-6 py-4 space-y-3 text-xs">
                <div>
                  <p className="font-bold text-ink">Metode</p>
                  <p className="mt-0.5 leading-relaxed text-ink-subtle">
                    {activeReference.methodology ?? "Belum dicatat."}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-ink">Temuan Utama</p>
                  <p className="mt-0.5 leading-relaxed text-ink-subtle">
                    {activeReference.keyFindings ?? "Belum dicatat."}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-burgundy">Celah Riset</p>
                  <p className="mt-0.5 leading-relaxed font-medium text-ink">
                    {activeReference.researchGap ?? "Belum dicatat."}
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 space-y-2.5">
                <p className="text-xs font-bold text-ink">
                  Relasi Terhubung ({connectedLinks.length})
                </p>
                {connectedLinks.length === 0 ? (
                  <p className="text-xs text-ink-subtle">
                    Belum ditautkan dengan referensi lain.
                  </p>
                ) : (
                  <ul className="divide-y divide-ink/20">
                    {connectedLinks.map((lnk) => {
                      const otherId =
                        lnk.sourceReferenceId === activeReference.id
                          ? lnk.targetReferenceId
                          : lnk.sourceReferenceId;
                      const other = refMap.get(otherId);
                      return (
                        <li
                          key={lnk.id}
                          className="flex items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                        >
                          <div className="space-y-1">
                            <Badge variant="draf">
                              {RELATION_LABELS[lnk.relationType]}
                            </Badge>
                            <p className="font-semibold text-ink">
                              {other?.citationKey ?? "Referensi"}:{" "}
                              {lnk.sharedTopicOrMethod}
                            </p>
                            {lnk.gapSynthesisNote ? (
                              <p className="text-ink-subtle">
                                {lnk.gapSynthesisNote}
                              </p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteLink(lnk.id)}
                            aria-label="Hapus tautan jurnal"
                            className="p-1 text-ink-subtle hover:text-burgundy cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
