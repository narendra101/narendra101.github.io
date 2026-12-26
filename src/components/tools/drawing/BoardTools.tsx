import { useEffect, useState } from "react";
import type { VecObject } from "./types";
import { Modal } from "./StudioDialogs";
import { createBoardLink, exportBoardFile, exportBoardFrames, readBoardLibrary, writeBoardLibrary } from "./boardWorkspace";
import type { BoardLibraryItem, BoardSnapshot } from "./boardWorkspace";
import { chipBtn, smallInput, StudioSelect } from "./studioUi";
import { uid } from "./util";
import { chartObjects, flowchartObjects } from "./boardDiagrams";

export type BoardPanel = "library" | "find" | "share" | "export" | "diagram" | "incoming" | null;

interface Props {
  panel: BoardPanel;
  onClose: () => void;
  objects: VecObject[];
  selectedIds: string[];
  background: string;
  incoming: BoardSnapshot | null;
  onInsert: (objects: VecObject[]) => void;
  onFocus: (id: string) => void;
}

export function BoardTools({ panel, onClose, objects, selectedIds, background, incoming, onInsert, onFocus }: Props) {
  const [library, setLibrary] = useState<BoardLibraryItem[]>([]);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [source, setSource] = useState("");
  const [diagram, setDiagram] = useState<"flowchart" | "bar" | "line" | "radar">("flowchart");
  useEffect(() => {
    setMessage(""); setLink(""); setQuery("");
    if (panel === "library") void readBoardLibrary().then(setLibrary).catch(() => setMessage("Local library could not be loaded."));
  }, [panel]);
  async function saveLibrary(next: BoardLibraryItem[]) {
    try { await writeBoardLibrary(next); setLibrary(next); setMessage("Library saved."); }
    catch { setMessage("Library could not be saved. Check browser storage."); }
  }
  function addSelection() {
    const picked = objects.filter((o) => selectedIds.includes(o.id));
    if (!picked.length || !name.trim()) return;
    void saveLibrary([...library, { id: uid("lib"), name: name.trim(), objects: structuredClone(picked) }]);
    setName("");
  }
  async function share() {
    try { setLink(await createBoardLink({ version: 1, background, objects })); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not create a link."); }
  }
  async function exportFile(format: "png" | "svg" | "pdf") {
    setMessage("Preparing export…");
    try {
      if (format === "pdf") await exportBoardFrames(objects, background);
      else await exportBoardFile(objects, background, format);
      setMessage("Export ready.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Export failed."); }
  }
  function importDiagram() {
    try {
      const result = diagram === "flowchart" ? flowchartObjects(source) : chartObjects(source, diagram);
      onInsert(result); setSource(""); onClose();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not import diagram."); }
  }
  const title = panel === "library" ? "Studio shape library" : panel === "find" ? "Find on board" : panel === "incoming" ? "Import shared board" : panel === "export" ? "Export board" : panel === "diagram" ? "Import diagram" : "Share board";
  const matches = objects.filter((o) => [o.name, o.text, o.type].some((v) => v?.toLowerCase().includes(query.trim().toLowerCase())));
  return <Modal open={panel !== null} onClose={onClose} title={title}>
    {panel === "library" && <div className="space-y-3">
      <p className="text-xs text-white/60">Save selected objects as reusable shapes on this device.</p>
      <input className={smallInput + " w-full"} placeholder="Library item name" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="button" className={chipBtn} disabled={!selectedIds.length || !name.trim()} onClick={addSelection}>Save selection</button>
      <div className="space-y-2">{library.map((item) => <div key={item.id} className="flex items-center gap-2 rounded-lg border border-white/10 p-2">
        <span className="flex-1 text-xs text-white">{item.name} · {item.objects.length} objects</span>
        <button type="button" className={chipBtn} onClick={() => { onInsert(item.objects); onClose(); }}>Insert</button>
        <button type="button" className={chipBtn} onClick={() => void saveLibrary(library.filter((v) => v.id !== item.id))}>Remove</button>
      </div>)}</div>
      {!library.length && <p className="text-xs text-white/45">No saved shapes yet.</p>}
    </div>}
    {panel === "find" && <div className="space-y-3">
      <input autoFocus className={smallBtn()} placeholder="Search text, names or shapes" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="max-h-72 space-y-1 overflow-auto">{matches.map((o) => <button type="button" key={o.id} className={chipBtn + " w-full justify-start"} onClick={() => { onFocus(o.id); onClose(); }}>
        {o.text || o.name || o.type}
      </button>)}</div>
      {!matches.length && <p className="text-xs text-white/50">No matches.</p>}
    </div>}
    {panel === "share" && <div className="space-y-3">
      <p className="text-xs leading-relaxed text-white/60">Create a snapshot link containing the board objects and images. Anyone with the link can import a copy. Links are not encrypted.</p>
      {!link ? <button type="button" className={chipBtn} onClick={() => void share()}>Create snapshot link</button> : <>
        <textarea readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={smallInput + " h-24 w-full"} />
        <button type="button" className={chipBtn} onClick={() => { void navigator.clipboard?.writeText(link).then(() => setMessage("Link copied.")).catch(() => setMessage("Select and copy the link manually.")); }}>Copy link</button>
      </>}
    </div>}
    {panel === "export" && <div className="space-y-2">
      <p className="text-xs text-white/60">Export the full board or create a PDF with one page per frame.</p>
      {(["png", "svg", "pdf"] as const).map((format) => <button key={format} type="button" className={chipBtn + " w-full"} disabled={format === "pdf" && !objects.some((o) => o.type === "frame")} onClick={() => void exportFile(format)}>Download {format.toUpperCase()}</button>)}
    </div>}
    {panel === "diagram" && <div className="space-y-3">
      <label className="block text-xs text-white/65">Diagram type
        <StudioSelect value={diagram} onChange={(v) => setDiagram(v as typeof diagram)} ariaLabel="Diagram type" className="mt-1 w-full"
          options={[{ value: "flowchart", label: "Flowchart syntax" }, { value: "bar", label: "Bar chart" },
            { value: "line", label: "Line chart" }, { value: "radar", label: "Radar chart" }]} />
      </label>
      <textarea className={smallInput + " h-36 w-full font-mono"} value={source} onChange={(e) => setSource(e.target.value)}
        placeholder={diagram === "flowchart" ? "flowchart TD\nA[Start] --> B{Ready?}" : "Jan,12\nFeb,18\nMar,9"} />
      <button type="button" className={chipBtn} disabled={!source.trim()} onClick={importDiagram}>Insert editable objects</button>
    </div>}
    {panel === "incoming" && incoming && <div className="space-y-3">
      <p className="text-xs text-white/70">This shared board contains {incoming.objects.length} objects. Importing adds a copy to your current board.</p>
      <button type="button" className={chipBtn} onClick={() => { onInsert(incoming.objects); onClose(); }}>Import objects</button>
    </div>}
    {message && <p role="status" className="mt-3 text-xs text-orange-200">{message}</p>}
  </Modal>;
}

function smallBtn() { return smallInput + " w-full"; }
