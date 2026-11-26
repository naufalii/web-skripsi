"use client";

import { Download, Printer, Save } from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  SelectField,
} from "@/components/ui";
import type { CampusTemplateConfig } from "@/db/schema";
import { formatBibliographyApa7, formatBibliographyIeee } from "@/lib/citations";
import type {
  SerializedChapterWithContent,
  SerializedReference,
} from "@/server/queries";
import {
  buildAcademicDocxBuffer,
  type DocxChapterInput,
  type DocxWorkerErrorResponse,
  type DocxWorkerResponse,
} from "@/workers/docx.worker";

export interface CampusExportPanelProps {
  thesisTitle: string;
  studentName: string;
  template: CampusTemplateConfig;
  dailyWordGoal: number;
  activeChapter: SerializedChapterWithContent;
  allChapters: readonly SerializedChapterWithContent[];
  references: readonly SerializedReference[];
  onSaveTemplate: (
    nextConfig: CampusTemplateConfig,
    nextDailyWordGoal: number
  ) => void;
  isSavingTemplate: boolean;
}

export default function CampusExportPanel({
  thesisTitle,
  studentName,
  template,
  dailyWordGoal,
  activeChapter,
  allChapters,
  references,
  onSaveTemplate,
  isSavingTemplate,
}: CampusExportPanelProps) {
  const [fontFamily, setFontFamily] = useState<CampusTemplateConfig["fontFamily"]>(
    template.fontFamily
  );
  const [fontSizePt, setFontSizePt] = useState(template.fontSizePt);
  const [lineSpacing, setLineSpacing] = useState<1.5 | 2.0>(
    template.lineSpacing
  );
  const [marginTopCm, setMarginTopCm] = useState(template.marginTopCm);
  const [marginLeftCm, setMarginLeftCm] = useState(template.marginLeftCm);
  const [marginBottomCm, setMarginBottomCm] = useState(template.marginBottomCm);
  const [marginRightCm, setMarginRightCm] = useState(template.marginRightCm);
  const [headingStyle, setHeadingStyle] = useState<
    CampusTemplateConfig["headingStyle"]
  >(template.headingStyle);
  const [figPrefix, setFigPrefix] = useState(template.autoCaptionPrefixFigure);
  const [tblPrefix, setTblPrefix] = useState(template.autoCaptionPrefixTable);
  const [pageNumPos, setPageNumPos] = useState<
    CampusTemplateConfig["pageNumberPosition"]
  >(template.pageNumberPosition);
  const [wordGoal, setWordGoal] = useState(dailyWordGoal);
  const [bibFormat, setBibFormat] = useState<"IEEE" | "APA_7">("IEEE");
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const currentConfig = (): CampusTemplateConfig => ({
    fontFamily,
    fontSizePt: Number(fontSizePt) || 12,
    lineSpacing,
    marginTopCm: Number(marginTopCm) || 4,
    marginLeftCm: Number(marginLeftCm) || 4,
    marginBottomCm: Number(marginBottomCm) || 3,
    marginRightCm: Number(marginRightCm) || 3,
    headingStyle,
    autoCaptionPrefixFigure: figPrefix.trim() || "Gambar",
    autoCaptionPrefixTable: tblPrefix.trim() || "Tabel",
    pageNumberPosition: pageNumPos,
  });

  const downloadBufferAsDocx = (buffer: ArrayBuffer, fileName: string) => {
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const runDocxExport = async (mode: "SINGLE" | "FULL") => {
    setIsExportingDocx(true);
    setExportStatus("Menyiapkan dokumen .docx…");

    const targetChapters: DocxChapterInput[] =
      mode === "SINGLE"
        ? [
            {
              code: activeChapter.code,
              title: activeChapter.title,
              contentMarkdown: activeChapter.contentMarkdown,
            },
          ]
        : allChapters
            .filter((ch) => ch.code !== "DAFTAR_PUSTAKA")
            .map((ch) => ({
              code: ch.code,
              title: ch.title,
              contentMarkdown: ch.contentMarkdown,
            }));

    const bibliographyLines =
      mode === "FULL"
        ? bibFormat === "APA_7"
          ? [...references]
              .sort((a, b) =>
                (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "", "id")
              )
              .map((r) => formatBibliographyApa7(r))
          : references.map((r, idx) => formatBibliographyIeee(r, idx + 1))
        : [];

    const fileName =
      mode === "SINGLE"
        ? `skripsi-${activeChapter.code.toLowerCase()}.docx`
        : "naskah-skripsi-lengkap.docx";

    const cfg = currentConfig();

    try {
      const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        let worker: Worker | null = null;
        try {
          worker = new Worker(
            new URL("../../workers/docx.worker.ts", import.meta.url)
          );
          const reqId = `docx-${Date.now()}`;
          worker.onmessage = (
            event: MessageEvent<DocxWorkerResponse | DocxWorkerErrorResponse>
          ) => {
            if (event.data.id !== reqId) return;
            worker?.terminate();
            if (event.data.ok) {
              resolve(event.data.buffer);
            } else {
              reject(new Error(event.data.error));
            }
          };
          worker.onerror = async () => {
            worker?.terminate();
            const fallbackBuf = await buildAcademicDocxBuffer({
              thesisTitle,
              studentName,
              template: cfg,
              chapters: targetChapters,
              bibliographyLines,
            });
            resolve(fallbackBuf);
          };
          worker.postMessage({
            id: reqId,
            thesisTitle,
            studentName,
            template: cfg,
            chapters: targetChapters,
            bibliographyLines,
            fileName,
          });
        } catch {
          buildAcademicDocxBuffer({
            thesisTitle,
            studentName,
            template: cfg,
            chapters: targetChapters,
            bibliographyLines,
          })
            .then(resolve)
            .catch(reject);
        }
      });

      downloadBufferAsDocx(buffer, fileName);
      setExportStatus(`Berkas ${fileName} berhasil diunduh.`);
    } catch (err) {
      setExportStatus(
        err instanceof Error ? err.message : "Gagal mengekspor berkas DOCX."
      );
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <Card surface="canvas">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Format Kampus & Ekspor Dokumen</CardTitle>
          <Badge variant="selesai" mono>
            A4 · {marginTopCm}-{marginLeftCm}-{marginBottomCm}-{marginRightCm} cm
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {exportStatus ? (
          <div
            role="status"
            className="brutal-panel bg-surface px-4 py-2.5 text-xs font-bold text-ink"
          >
            {exportStatus}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Input
            label="Margin Atas (cm)"
            type="number"
            step="0.5"
            value={marginTopCm}
            onChange={(e) => setMarginTopCm(Number(e.target.value))}
            className="font-mono-tabular"
          />
          <Input
            label="Margin Kiri (cm)"
            type="number"
            step="0.5"
            value={marginLeftCm}
            onChange={(e) => setMarginLeftCm(Number(e.target.value))}
            className="font-mono-tabular"
          />
          <Input
            label="Margin Bawah (cm)"
            type="number"
            step="0.5"
            value={marginBottomCm}
            onChange={(e) => setMarginBottomCm(Number(e.target.value))}
            className="font-mono-tabular"
          />
          <Input
            label="Margin Kanan (cm)"
            type="number"
            step="0.5"
            value={marginRightCm}
            onChange={(e) => setMarginRightCm(Number(e.target.value))}
            className="font-mono-tabular"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <SelectField
            label="Jenis Huruf"
            value={fontFamily}
            onChange={(e) =>
              setFontFamily(
                e.target.value as CampusTemplateConfig["fontFamily"]
              )
            }
            options={[
              { value: "Times New Roman", label: "Times New Roman" },
              { value: "Arial", label: "Arial" },
            ]}
          />
          <Input
            label="Ukuran Huruf (pt)"
            type="number"
            min={10}
            max={14}
            value={fontSizePt}
            onChange={(e) => setFontSizePt(Number(e.target.value))}
            className="font-mono-tabular"
          />
          <SelectField
            label="Spasi Baris"
            value={String(lineSpacing)}
            onChange={(e) =>
              setLineSpacing(Number(e.target.value) === 2.0 ? 2.0 : 1.5)
            }
            options={[
              { value: "1.5", label: "1,5 Spasi" },
              { value: "2", label: "2,0 Spasi" },
            ]}
          />
          <SelectField
            label="Penomoran Subbab"
            value={headingStyle}
            onChange={(e) =>
              setHeadingStyle(
                e.target.value as CampusTemplateConfig["headingStyle"]
              )
            }
            options={[
              { value: "ROMAWI_DESIMAL", label: "Romawi & Desimal" },
              { value: "ANGKA_BERTINGKAT", label: "Angka Bertingkat (1.1)" },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <Input
            label="Prefiks Gambar"
            value={figPrefix}
            onChange={(e) => setFigPrefix(e.target.value)}
          />
          <Input
            label="Prefiks Tabel"
            value={tblPrefix}
            onChange={(e) => setTblPrefix(e.target.value)}
          />
          <SelectField
            label="Nomor Halaman"
            value={pageNumPos}
            onChange={(e) =>
              setPageNumPos(
                e.target.value as CampusTemplateConfig["pageNumberPosition"]
              )
            }
            options={[
              {
                value: "KANAN_ATAS_BAB_LANJUTAN",
                label: "Kanan Atas Halaman",
              },
              { value: "BAWAH_TENGAH", label: "Tengah Bawah Halaman" },
            ]}
          />
          <Input
            label="Target Kata Harian"
            type="number"
            min={50}
            max={3000}
            value={wordGoal}
            onChange={(e) => setWordGoal(Number(e.target.value))}
            className="font-mono-tabular"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-ink">
              Daftar Pustaka Ekspor:
            </span>
            <Button
              size="sm"
              variant={bibFormat === "IEEE" ? "primary" : "outline"}
              onClick={() => setBibFormat("IEEE")}
            >
              IEEE
            </Button>
            <Button
              size="sm"
              variant={bibFormat === "APA_7" ? "primary" : "outline"}
              onClick={() => setBibFormat("APA_7")}
            >
              APA 7th
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              isLoading={isExportingDocx}
              onClick={() => void runDocxExport("SINGLE")}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Ekspor {activeChapter.title} (.docx)
            </Button>
            <Button
              size="sm"
              variant="primary"
              isLoading={isExportingDocx}
              onClick={() => void runDocxExport("FULL")}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Ekspor Skripsi Utuh (.docx)
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Cetak PDF
            </Button>
          </div>
        </div>
      </CardContent>

      <CardFooter>
        <span className="text-xs text-ink-subtle">
          Pengaturan format diterapkan otomatis saat mengunduh dokumen
        </span>
        <Button
          variant="outline"
          size="sm"
          isLoading={isSavingTemplate}
          onClick={() =>
            onSaveTemplate(currentConfig(), Number(wordGoal) || 350)
          }
          leftIcon={<Save className="h-4 w-4" />}
        >
          Simpan Pengaturan
        </Button>
      </CardFooter>
    </Card>
  );
}
