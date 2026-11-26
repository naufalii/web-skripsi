function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatInlineMarkdownToHtml(line: string): string {
  return escapeHtml(line)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
}

export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) {
    return "<p></p>";
  }

  const lines = markdown.split(/\r?\n/);
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      htmlParts.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      htmlParts.push("</ol>");
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }

    if (trimmed.startsWith("### ")) {
      closeLists();
      htmlParts.push(
        `<h3>${formatInlineMarkdownToHtml(trimmed.slice(4))}</h3>`
      );
    } else if (trimmed.startsWith("## ")) {
      closeLists();
      htmlParts.push(
        `<h2>${formatInlineMarkdownToHtml(trimmed.slice(3))}</h2>`
      );
    } else if (trimmed.startsWith("# ")) {
      closeLists();
      htmlParts.push(
        `<h1>${formatInlineMarkdownToHtml(trimmed.slice(2))}</h1>`
      );
    } else if (trimmed.startsWith("> ")) {
      closeLists();
      htmlParts.push(
        `<blockquote><p>${formatInlineMarkdownToHtml(trimmed.slice(2))}</p></blockquote>`
      );
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      if (inOl) {
        htmlParts.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        htmlParts.push("<ul>");
        inUl = true;
      }
      htmlParts.push(
        `<li><p>${formatInlineMarkdownToHtml(trimmed.slice(2))}</p></li>`
      );
    } else if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) {
        htmlParts.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        htmlParts.push("<ol>");
        inOl = true;
      }
      const content = trimmed.replace(/^\d+\.\s+/, "");
      htmlParts.push(`<li><p>${formatInlineMarkdownToHtml(content)}</p></li>`);
    } else {
      closeLists();
      htmlParts.push(`<p>${formatInlineMarkdownToHtml(trimmed)}</p>`);
    }
  }

  closeLists();
  return htmlParts.join("");
}

function serializeInlineNode(node: ChildNode): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const inner = Array.from(el.childNodes).map(serializeInlineNode).join("");

  if (tag === "strong" || tag === "b") return `**${inner}**`;
  if (tag === "em" || tag === "i") return `*${inner}*`;
  if (tag === "code") return `\`${inner}\``;
  if (tag === "br") return "\n";
  return inner;
}

export function htmlToMarkdown(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html.replace(/<[^>]+>/g, "").trim();
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks: string[] = [];

  for (const child of Array.from(doc.body.children)) {
    const tag = child.tagName.toLowerCase();
    if (tag === "h1") {
      blocks.push(`# ${serializeInlineNode(child).trim()}`);
    } else if (tag === "h2") {
      blocks.push(`## ${serializeInlineNode(child).trim()}`);
    } else if (tag === "h3") {
      blocks.push(`### ${serializeInlineNode(child).trim()}`);
    } else if (tag === "blockquote") {
      const text = serializeInlineNode(child).trim();
      if (text) blocks.push(`> ${text}`);
    } else if (tag === "ul") {
      const items = Array.from(child.querySelectorAll(":scope > li")).map(
        (li) => `- ${serializeInlineNode(li).trim()}`
      );
      if (items.length > 0) blocks.push(items.join("\n"));
    } else if (tag === "ol") {
      const items = Array.from(child.querySelectorAll(":scope > li")).map(
        (li, idx) => `${idx + 1}. ${serializeInlineNode(li).trim()}`
      );
      if (items.length > 0) blocks.push(items.join("\n"));
    } else {
      const text = serializeInlineNode(child).trim();
      if (text) blocks.push(text);
    }
  }

  return blocks.join("\n\n");
}
