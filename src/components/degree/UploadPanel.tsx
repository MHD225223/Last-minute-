import { useEffect, useRef, useState } from "react";
import { FileUp, Upload } from "lucide-react";
import { DegreePdfError, MAX_PDF_MB, MAX_PDF_PAGES, readDegreePdf } from "@/lib/degree/pdf";
import { MAX_COURSES, type DegreeCourse } from "@/lib/degree/record";

interface UploadProps {
  count: number;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onRead: (courses: DegreeCourse[]) => void;
}

export function UploadPanel({ count, busy, onBusy, onRead }: UploadProps) {
  const pending = useRef<AbortController | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);

  async function read(file: File) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    onBusy(true);
    setMessage("Reading the PDF in this browser…");
    const timeout = window.setTimeout(() => controller.abort(), 35_000);
    try {
      const result = await readDegreePdf(file, controller.signal);
      if (pending.current !== controller) return;
      controller.signal.throwIfAborted();
      if (result.courses.length + count > MAX_COURSES)
        throw new DegreePdfError("This import exceeds the " + MAX_COURSES + "-entry limit. Use a shorter PDF or add the relevant courses manually.");
      if (result.courses.length) onRead(result.courses);
      const summary = result.courses.length
        ? "Added " + result.courses.length + " draft " + (result.courses.length === 1 ? "entry" : "entries") + ". Check each against the original PDF."
        : "No course entries could be identified. Enter your courses manually.";
      const scans = result.pagesWithoutText.length
        ? " No readable text on " + (result.pagesWithoutText.length === 1 ? "page " : "pages ") + result.pagesWithoutText.join(", ") + ". Enter scanned content manually."
        : "";
      const unmatched = result.courses.length && result.pagesWithoutEntries.length
        ? " Check pages " + result.pagesWithoutEntries.join(", ") + " for entries the reader missed." : "";
      setMessage(summary + scans + unmatched);
    } catch (error) {
      if (pending.current !== controller) return;
      setMessage(controller.signal.aborted ? "Reading timed out. Use a shorter PDF or enter your courses manually."
        : error instanceof DegreePdfError ? error.message : "The PDF reader could not start. Try again or enter your courses manually.");
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) { pending.current = null; onBusy(false); }
    }
  }

  return (
    <section className="panel degree-intake-card degree-upload" id="upload" aria-labelledby="degree-upload-title">
      <FileUp className="degree-intake-icon" aria-hidden="true" />
      <h2 id="degree-upload-title">Read a DegreeWorks PDF</h2>
      <p>Choose a text-based audit. Your browser reads the file locally and keeps it on your device.</p>
      <div className="degree-file-control">
        <label className="button degree-file-button">
          <Upload size={17} aria-hidden="true" /> {busy ? "Reading PDF…" : "Choose PDF"}
          <input type="file" accept=".pdf,application/pdf" aria-label="Choose DegreeWorks PDF"
            aria-describedby="degree-file-limit" disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void read(file);
            }} />
        </label>
        <span className="muted" id="degree-file-limit">Up to {MAX_PDF_MB} MB and {MAX_PDF_PAGES} pages</span>
      </div>
      <div role="status" aria-live="polite" className="degree-feedback">
        {message && <p>{message} {!busy && <a href="#manual">Manual entry</a>}</p>}
      </div>
    </section>
  );
}
