"use client";

import { CornerDownLeft, Search, X } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  keywords?: readonly string[];
  icon?: ReactNode;
  onSelect: () => void;
}

export interface CommandBarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly CommandItem[];
  placeholder?: string;
}

export function CommandBar({
  open,
  onOpenChange,
  items,
  placeholder = "Cari halaman, bab, tiket revisi, atau aksi cepat…",
}: CommandBarProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setQuery("");
      setSelectedIndex(0);
      dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return items;

    return items.filter((item) => {
      const haystacks = [
        item.label.toLowerCase(),
        item.category.toLowerCase(),
        ...(item.keywords ?? []).map((kw) => kw.toLowerCase()),
      ];
      return haystacks.some((h) => h.includes(normalized));
    });
  }, [items, query]);

  const safeIndex =
    filteredItems.length === 0
      ? -1
      : Math.min(selectedIndex, filteredItems.length - 1);

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (filteredItems.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + filteredItems.length) % filteredItems.length
      );
    } else if (event.key === "Enter" && safeIndex >= 0) {
      event.preventDefault();
      const target = filteredItems[safeIndex];
      if (target) {
        onOpenChange(false);
        target.onSelect();
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Bilah perintah cepat SKRIPSI.OS"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onOpenChange(false);
        }
      }}
      className="brutal-dialog brutal-card fixed inset-x-0 top-16 mx-auto w-[calc(100%-2rem)] max-w-2xl bg-canvas p-0 text-ink overflow-hidden"
    >
      <div className="flex items-center gap-3 border-b-2 border-ink px-5 py-3.5">
        <Search className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelectedIndex(0);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          aria-label="Ketik perintah atau kata kunci pencarian"
          className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-muted focus-visible:outline-none"
        />
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Tutup bilah perintah"
          className="brutal-btn-flat inline-flex h-8 w-8 items-center justify-center bg-canvas text-ink hover:bg-surface cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-ink/15" role="listbox">
        {filteredItems.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="font-display text-base font-bold text-ink">
              Tidak ada hasil yang cocok
            </p>
            <p className="mt-1 text-xs text-ink-subtle">
              Gunakan kata kunci seperti bab, revisi, pustaka, atau fokus.
            </p>
          </div>
        ) : (
          filteredItems.map((item, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => {
                  onOpenChange(false);
                  item.onSelect();
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-5 py-3 text-left cursor-pointer transition-colors duration-100 ease-linear",
                  isSelected
                    ? "bg-ink text-canvas"
                    : "bg-canvas text-ink hover:bg-surface"
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  {item.icon ? (
                    <span className="shrink-0" aria-hidden="true">
                      {item.icon}
                    </span>
                  ) : null}
                  <span className="truncate text-sm font-semibold">
                    {item.label}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "text-xs font-medium",
                      isSelected ? "text-canvas/80" : "text-ink-subtle"
                    )}
                  >
                    {item.category}
                  </span>
                  {item.shortcut ? (
                    <kbd
                      className={cn(
                        "font-mono-tabular border px-1.5 py-0.5 text-xs font-semibold",
                        isSelected
                          ? "border-canvas/50 text-canvas"
                          : "border-ink bg-surface text-ink"
                      )}
                    >
                      {item.shortcut}
                    </kbd>
                  ) : isSelected ? (
                    <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                </span>
              </button>
            );
          })
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink bg-surface px-5 py-2.5 text-xs text-ink-subtle">
        <span>Panah atas/bawah untuk memilih · Enter untuk membuka</span>
        <span className="font-mono-tabular font-semibold text-ink">Esc</span>
      </footer>
    </dialog>
  );
}
