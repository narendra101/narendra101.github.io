export interface HistoryEntry {
  label: string;
  undo: () => void;
  redo: () => void;
}

export class History {
  undoStack: HistoryEntry[] = [];
  redoStack: HistoryEntry[] = [];
  limit = 60;

  push(entry: HistoryEntry) {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }

  undo(): string | null {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    entry.undo();
    this.redoStack.push(entry);
    return entry.label;
  }

  redo(): string | null {
    const entry = this.redoStack.pop();
    if (!entry) return null;
    entry.redo();
    this.undoStack.push(entry);
    return entry.label;
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }
}
