"use client";

import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge, Button } from "@/components/ui";
import { formatInTextApa7, formatInTextIeee } from "@/lib/citations";
import { cn } from "@/lib/cn";
import { htmlToMarkdown, markdownToHtml } from "@/lib/markdown-html";
import type { SerializedReference } from "@/server/queries";

export interface TipTapAcademicEditorProps {
  chapterId: string;
  initialMarkdown: string;
  references: readonly SerializedReference[];
  toolbarHidden: boolean;
  draftFirstMode?: boolean;
  onChange: (markdown: string, jsonDoc: Record<string, unknown>) => void;
}

interface ToolbarButtonProps {
  label: string;
  ariaLabel: string;
  active?: boolean;
  onClick: () => void;
  children?: ReactNode;
}

/** Tombol toolbar ringkas (px-2 py-1 text-xs) datar tanpa bayangan. */
function ToolbarButton({
  label,
  ariaLabel,
  active = false,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      className={cn(
        "brutal-btn-flat inline-flex min-h-7 shrink-0 items-center justify-center whitespace-nowrap px-2 py-1 text-xs font-semibold cursor-pointer",
        active
          ? "bg-burgundy text-on-accent"
          : "bg-canvas text-ink hover:bg-surface"
      )}
    >
      {children ?? label}
    </button>
  );
}

export default function TipTapAcademicEditor({
  chapterId,
  initialMarkdown,
  references,
  toolbarHidden,
  draftFirstMode = false,
  onChange,
}: TipTapAcademicEditorProps) {
  const [citationPickerOpen, setCitationPickerOpen] = useState(false);
  const [citationFormat, setCitationFormat] = useState<"APA_7" | "IEEE">("IEEE");
  const [citationSearch, setCitationSearch] = useState("");
  const lastChapterIdRef = useRef(chapterId);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder:
          "Mulai menulis naskah akademik Anda di sini. Ketik @sitasi untuk menyisipkan rujukan pustaka…",
      }),
    ],
    content: markdownToHtml(initialMarkdown),
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const md = htmlToMarkdown(html);
      const json = ed.getJSON() as Record<string, unknown>;
      onChange(md, json);

      const { state } = ed;
      const { from } = state.selection;
      const recentSlice = state.doc.textBetween(
        Math.max(0, from - 7),
        from,
        " "
      );
      if (recentSlice === "@sitasi") {
        setCitationPickerOpen(true);
      }
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (lastChapterIdRef.current !== chapterId) {
      lastChapterIdRef.current = chapterId;
      editor.commands.setContent(markdownToHtml(initialMarkdown), {
        emitUpdate: false,
      });
    }
  }, [chapterId, editor, initialMarkdown]);

  const handleInsertCitation = (ref: SerializedReference, index: number) => {
    if (!editor) return;
    const formatted =
      citationFormat === "APA_7"
        ? formatInTextApa7(ref)
        : formatInTextIeee(index + 1);

    const { from } = editor.state.selection;
    const recentSlice = editor.state.doc.textBetween(
      Math.max(0, from - 7),
      from,
      " "
    );
    if (recentSlice === "@sitasi") {
      editor
        .chain()
        .focus()
        .deleteRange({ from: from - 7, to: from })
        .insertContent(`${formatted} `)
        .run();
    } else {
      editor.chain().focus().insertContent(` ${formatted} `).run();
    }

    setCitationPickerOpen(false);
    setCitationSearch("");
  };

  const filteredRefs = references.filter((r) => {
    const q = citationSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.title.toLowerCase().includes(q) ||
      r.citationKey.toLowerCase().includes(q) ||
      r.authors.some((a) => a.toLowerCase().includes(q))
    );
  });

  if (!editor) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-ink-subtle">Menyiapkan kanvas penulisan…</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col bg-canvas",
        draftFirstMode ? "border-0" : "brutal-panel"
      )}
    >
      {!toolbarHidden ? (
        <div
          data-print-hide="true"
          className={cn(
            "flex flex-nowrap items-center gap-1 overflow-x-auto border-b-2 border-ink bg-surface px-3 py-2",
            draftFirstMode && "border-2"
          )}
        >
          <ToolbarButton
            label="H1"
            ariaLabel="Judul Bab H1"
            active={editor.isActive("heading", { level: 1 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
          />
          <ToolbarButton
            label="H2"
            ariaLabel="Subbab H2"
            active={editor.isActive("heading", { level: 2 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
          />
          <ToolbarButton
            label="H3"
            ariaLabel="Anak Subbab H3"
            active={editor.isActive("heading", { level: 3 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
          />
          <ToolbarButton
            label="B"
            ariaLabel="Teks Tebal"
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <span className="font-bold">B</span>
          </ToolbarButton>
          <ToolbarButton
            label="I"
            ariaLabel="Teks Miring"
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <span className="italic">I</span>
          </ToolbarButton>
          <ToolbarButton
            label="List"
            ariaLabel="Daftar Butir"
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          />
          <ToolbarButton
            label="1."
            ariaLabel="Daftar Bernomor"
            active={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          />
          <ToolbarButton
            label="Quote"
            ariaLabel="Kutipan Blok"
            active={editor.isActive("blockquote")}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          />
          <ToolbarButton
            label="Gambar"
            ariaLabel="Sisipkan keterangan gambar"
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertContent("<p>[Gambar: Deskripsi arsitektur sistem]</p>")
                .run()
            }
          />
          <ToolbarButton
            label="Tabel"
            ariaLabel="Sisipkan keterangan tabel"
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertContent("<p>[Tabel: Perbandingan metrik evaluasi]</p>")
                .run()
            }
          />

          <div className="ml-auto shrink-0 pl-2">
            <ToolbarButton
              label="@sitasi"
              ariaLabel="Sisipkan sitasi pustaka"
              active={citationPickerOpen}
              onClick={() => setCitationPickerOpen((prev) => !prev)}
            />
          </div>
        </div>
      ) : null}

      {citationPickerOpen ? (
        <div
          data-print-hide="true"
          className={cn(
            "border-b-2 border-ink bg-surface p-4 flex flex-col gap-3",
            draftFirstMode && "border-2"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-ink">
              Sisipkan Sitasi Pustaka
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={citationFormat === "IEEE" ? "primary" : "outline"}
                onClick={() => setCitationFormat("IEEE")}
              >
                IEEE [1]
              </Button>
              <Button
                size="sm"
                variant={citationFormat === "APA_7" ? "primary" : "outline"}
                onClick={() => setCitationFormat("APA_7")}
              >
                APA 7th
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setCitationPickerOpen(false)}
              >
                Tutup
              </Button>
            </div>
          </div>

          <input
            type="text"
            value={citationSearch}
            onChange={(e) => setCitationSearch(e.target.value)}
            placeholder="Cari penulis, tahun, atau judul jurnal…"
            aria-label="Cari referensi sitasi"
            className="brutal-input min-h-9 px-3 py-1.5 text-xs text-ink"
          />

          {filteredRefs.length === 0 ? (
            <p className="text-xs text-ink-subtle">
              Belum ada referensi. Tambahkan jurnal pertama Anda di halaman Pustaka.
            </p>
          ) : (
            <div className="max-h-44 overflow-y-auto divide-y divide-ink/20 bg-canvas border-2 border-ink">
              {filteredRefs.map((ref) => {
                const globalIndex = references.findIndex(
                  (r) => r.id === ref.id
                );
                return (
                  <button
                    key={ref.id}
                    type="button"
                    onClick={() =>
                      handleInsertCitation(ref, Math.max(0, globalIndex))
                    }
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-surface cursor-pointer transition-colors duration-100 ease-linear"
                  >
                    <span className="font-semibold text-ink truncate">
                      {ref.authors[0]} ({ref.publicationYear}) · {ref.title}
                    </span>
                    <Badge variant="netral" mono>
                      {citationFormat === "IEEE"
                        ? `[${globalIndex + 1}]`
                        : ref.citationKey}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      <div
        data-print-manuscript="true"
        className={cn(
          "skripsi-editor",
          draftFirstMode
            ? "py-8 sm:py-12"
            : "px-8 py-10 sm:px-14 sm:py-12"
        )}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
