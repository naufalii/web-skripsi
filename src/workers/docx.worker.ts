import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  TextRun,
  convertMillimetersToTwip,
} from "docx";
import type { CampusTemplateConfig } from "@/db/schema";

export interface DocxChapterInput {
  code: string;
  title: string;
  contentMarkdown: string;
}

export interface DocxWorkerRequest {
  id: string;
  thesisTitle: string;
  studentName: string;
  template: CampusTemplateConfig;
  chapters: DocxChapterInput[];
  bibliographyLines: string[];
  fileName: string;
}

export interface DocxWorkerResponse {
  id: string;
  ok: true;
  buffer: ArrayBuffer;
  fileName: string;
}

export interface DocxWorkerErrorResponse {
  id: string;
  ok: false;
  error: string;
}

function stripInlineMarkdown(line: string): string {
  return line
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .trim();
}

export async function buildAcademicDocxBuffer(
  req: Omit<DocxWorkerRequest, "id" | "fileName">
): Promise<ArrayBuffer> {
  const { thesisTitle, studentName, template, chapters, bibliographyLines } =
    req;

  const fontName = template.fontFamily;
  const bodySizeHalfPt = (template.fontSizePt || 12) * 2;
  const lineSpacingTwips = template.lineSpacing === 2.0 ? 480 : 360;

  const topTwip = convertMillimetersToTwip(template.marginTopCm * 10);
  const leftTwip = convertMillimetersToTwip(template.marginLeftCm * 10);
  const bottomTwip = convertMillimetersToTwip(template.marginBottomCm * 10);
  const rightTwip = convertMillimetersToTwip(template.marginRightCm * 10);

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240, line: lineSpacingTwips },
      children: [
        new TextRun({
          text: thesisTitle.toUpperCase(),
          bold: true,
          font: fontName,
          size: bodySizeHalfPt + 4,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 480, line: lineSpacingTwips },
      children: [
        new TextRun({
          text: `Disusun oleh: ${studentName}`,
          font: fontName,
          size: bodySizeHalfPt,
        }),
      ],
    }),
  ];

  let figureCounter = 0;
  let tableCounter = 0;

  chapters.forEach((chapter, chapterIdx) => {
    if (chapterIdx > 0 || chapters.length > 1) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 280, line: lineSpacingTwips },
        children: [
          new TextRun({
            text: chapter.title.toUpperCase(),
            bold: true,
            font: fontName,
            size: bodySizeHalfPt + 4,
          }),
        ],
      })
    );

    const rawLines = chapter.contentMarkdown.split(/\r?\n/);
    let subHeadingIdx = 0;

    for (const rawLine of rawLines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      if (trimmed.startsWith("# ")) {
        // Lewati jika duplikat dengan judul bab utama
        const h1Text = stripInlineMarkdown(trimmed.slice(2));
        if (
          h1Text.toLowerCase() === chapter.title.toLowerCase() ||
          chapter.title.toLowerCase().includes(h1Text.toLowerCase())
        ) {
          continue;
        }
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 240, after: 160, line: lineSpacingTwips },
            children: [
              new TextRun({
                text: h1Text,
                bold: true,
                font: fontName,
                size: bodySizeHalfPt + 2,
              }),
            ],
          })
        );
      } else if (trimmed.startsWith("## ")) {
        subHeadingIdx++;
        const rawH2 = stripInlineMarkdown(trimmed.slice(3));
        const chapterNum = chapterIdx + 1;
        const numberedH2 =
          template.headingStyle === "ANGKA_BERTINGKAT" &&
          !/^\d+\.\d+/.test(rawH2)
            ? `${chapterNum}.${subHeadingIdx} ${rawH2}`
            : rawH2;

        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 120, line: lineSpacingTwips },
            children: [
              new TextRun({
                text: numberedH2,
                bold: true,
                font: fontName,
                size: bodySizeHalfPt,
              }),
            ],
          })
        );
      } else if (trimmed.startsWith("### ")) {
        const rawH3 = stripInlineMarkdown(trimmed.slice(4));
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            spacing: { before: 180, after: 100, line: lineSpacingTwips },
            children: [
              new TextRun({
                text: rawH3,
                bold: true,
                font: fontName,
                size: bodySizeHalfPt,
              }),
            ],
          })
        );
      } else if (
        /^\[?gambar\s*:/i.test(trimmed) ||
        /^gambar\s+\d+/i.test(trimmed)
      ) {
        figureCounter++;
        const cleanCaption = stripInlineMarkdown(
          trimmed.replace(/^\[?gambar\s*:\s*/i, "").replace(/\]$/, "")
        );
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 140, after: 180, line: 240 },
            children: [
              new TextRun({
                text: `${template.autoCaptionPrefixFigure} ${figureCounter}. ${cleanCaption}`,
                italics: true,
                font: fontName,
                size: bodySizeHalfPt - 2,
              }),
            ],
          })
        );
      } else if (
        /^\[?tabel\s*:/i.test(trimmed) ||
        /^tabel\s+\d+/i.test(trimmed)
      ) {
        tableCounter++;
        const cleanCaption = stripInlineMarkdown(
          trimmed.replace(/^\[?tabel\s*:\s*/i, "").replace(/\]$/, "")
        );
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 180, after: 120, line: 240 },
            children: [
              new TextRun({
                text: `${template.autoCaptionPrefixTable} ${tableCounter}. ${cleanCaption}`,
                bold: true,
                font: fontName,
                size: bodySizeHalfPt - 2,
              }),
            ],
          })
        );
      } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 80, line: lineSpacingTwips },
            children: [
              new TextRun({
                text: stripInlineMarkdown(trimmed.slice(2)),
                font: fontName,
                size: bodySizeHalfPt,
              }),
            ],
          })
        );
      } else {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            indent: { firstLine: convertMillimetersToTwip(12.5) },
            spacing: { after: 120, line: lineSpacingTwips },
            children: [
              new TextRun({
                text: stripInlineMarkdown(trimmed),
                font: fontName,
                size: bodySizeHalfPt,
              }),
            ],
          })
        );
      }
    }
  });

  if (bibliographyLines.length > 0) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 280, line: lineSpacingTwips },
        children: [
          new TextRun({
            text: "DAFTAR PUSTAKA",
            bold: true,
            font: fontName,
            size: bodySizeHalfPt + 4,
          }),
        ],
      })
    );

    for (const bibLine of bibliographyLines) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          indent: {
            left: convertMillimetersToTwip(10),
            hanging: convertMillimetersToTwip(10),
          },
          spacing: { after: 140, line: 240 },
          children: [
            new TextRun({
              text: bibLine,
              font: fontName,
              size: bodySizeHalfPt,
            }),
          ],
        })
      );
    }
  }

  const pageNumberRun = new TextRun({
    children: [PageNumber.CURRENT],
    font: fontName,
    size: bodySizeHalfPt - 2,
  });

  const isTopRight =
    template.pageNumberPosition === "KANAN_ATAS_BAB_LANJUTAN";

  const doc = new Document({
    creator: "SKRIPSI.OS",
    title: thesisTitle,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: topTwip,
              left: leftTwip,
              bottom: bottomTwip,
              right: rightTwip,
            },
          },
        },
        headers: isTopRight
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [pageNumberRun],
                  }),
                ],
              }),
            }
          : undefined,
        footers: !isTopRight
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [pageNumberRun],
                  }),
                ],
              }),
            }
          : undefined,
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return blob.arrayBuffer();
}

interface WorkerTransferScope {
  postMessage(message: unknown, transfer: Transferable[]): void;
}

if (typeof self !== "undefined" && "onmessage" in self) {
  self.onmessage = async (event: MessageEvent<DocxWorkerRequest>) => {
    const { id, fileName, ...rest } = event.data;
    try {
      const buffer = await buildAcademicDocxBuffer(rest);
      const response: DocxWorkerResponse = {
        id,
        ok: true,
        buffer,
        fileName,
      };
      (self as unknown as WorkerTransferScope).postMessage(response, [
        buffer,
      ]);
    } catch (err) {
      const errResponse: DocxWorkerErrorResponse = {
        id,
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengompilasi berkas DOCX.",
      };
      self.postMessage(errResponse);
    }
  };
}
