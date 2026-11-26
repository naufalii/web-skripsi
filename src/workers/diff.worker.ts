export interface DiffRowItem {
  leftLineNumber: number | null;
  rightLineNumber: number | null;
  leftText: string;
  rightText: string;
  kind: "unchanged" | "added" | "removed" | "modified";
}

export interface DiffWorkerRequest {
  id: string;
  leftText: string;
  rightText: string;
}

export interface DiffWorkerResponse {
  id: string;
  rows: DiffRowItem[];
  stats: {
    addedLines: number;
    removedLines: number;
    unchangedLines: number;
    wordDelta: number;
  };
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function computeSideBySideDiff(
  leftText: string,
  rightText: string
): Omit<DiffWorkerResponse, "id"> {
  const leftLines = leftText.split(/\r?\n/);
  const rightLines = rightText.split(/\r?\n/);
  const n = leftLines.length;
  const m = rightLines.length;

  // LCS matrix pada tingkat baris (efisien untuk bab akademik hingga ribuan baris)
  const dp: Uint16Array[] = Array.from(
    { length: n + 1 },
    () => new Uint16Array(m + 1)
  );

  for (let i = n - 1; i >= 0; i--) {
    const rowCurr = dp[i]!;
    const rowNext = dp[i + 1]!;
    for (let j = m - 1; j >= 0; j--) {
      if (leftLines[i] === rightLines[j]) {
        rowCurr[j] = (rowNext[j + 1] ?? 0) + 1;
      } else {
        const down = rowNext[j] ?? 0;
        const right = rowCurr[j + 1] ?? 0;
        rowCurr[j] = down >= right ? down : right;
      }
    }
  }

  const rawOps: Array<{
    op: "eq" | "del" | "add";
    text: string;
    leftNo: number | null;
    rightNo: number | null;
  }> = [];

  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (leftLines[i] === rightLines[j]) {
      rawOps.push({
        op: "eq",
        text: leftLines[i] ?? "",
        leftNo: i + 1,
        rightNo: j + 1,
      });
      i++;
      j++;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      rawOps.push({
        op: "del",
        text: leftLines[i] ?? "",
        leftNo: i + 1,
        rightNo: null,
      });
      i++;
    } else {
      rawOps.push({
        op: "add",
        text: rightLines[j] ?? "",
        leftNo: null,
        rightNo: j + 1,
      });
      j++;
    }
  }

  while (i < n) {
    rawOps.push({
      op: "del",
      text: leftLines[i] ?? "",
      leftNo: i + 1,
      rightNo: null,
    });
    i++;
  }

  while (j < m) {
    rawOps.push({
      op: "add",
      text: rightLines[j] ?? "",
      leftNo: null,
      rightNo: j + 1,
    });
    j++;
  }

  const rows: DiffRowItem[] = [];
  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;

  let k = 0;
  while (k < rawOps.length) {
    const current = rawOps[k]!;
    if (current.op === "eq") {
      rows.push({
        leftLineNumber: current.leftNo,
        rightLineNumber: current.rightNo,
        leftText: current.text,
        rightText: current.text,
        kind: "unchanged",
      });
      unchangedLines++;
      k++;
    } else if (current.op === "del" && rawOps[k + 1]?.op === "add") {
      const nextAdd = rawOps[k + 1]!;
      rows.push({
        leftLineNumber: current.leftNo,
        rightLineNumber: nextAdd.rightNo,
        leftText: current.text,
        rightText: nextAdd.text,
        kind: "modified",
      });
      removedLines++;
      addedLines++;
      k += 2;
    } else if (current.op === "del") {
      rows.push({
        leftLineNumber: current.leftNo,
        rightLineNumber: null,
        leftText: current.text,
        rightText: "",
        kind: "removed",
      });
      removedLines++;
      k++;
    } else {
      rows.push({
        leftLineNumber: null,
        rightLineNumber: current.rightNo,
        leftText: "",
        rightText: current.text,
        kind: "added",
      });
      addedLines++;
      k++;
    }
  }

  return {
    rows,
    stats: {
      addedLines,
      removedLines,
      unchangedLines,
      wordDelta: countWords(rightText) - countWords(leftText),
    },
  };
}

if (typeof self !== "undefined" && "onmessage" in self) {
  self.onmessage = (event: MessageEvent<DiffWorkerRequest>) => {
    const { id, leftText, rightText } = event.data;
    const computed = computeSideBySideDiff(leftText, rightText);
    const response: DiffWorkerResponse = {
      id,
      ...computed,
    };
    self.postMessage(response);
  };
}
