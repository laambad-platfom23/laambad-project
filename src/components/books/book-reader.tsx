"use client";

/**
 * A12 (Phase 2 test): the in-app book reader — read only, never downloaded.
 *
 * pdf.js (legacy build, for older Android phones) draws each page on a <canvas>; the PDF is fetched in
 * parts (HTTP Range) with the sign-in token, only for the pages being read (A77: no name watermark on the
 * pages any more). There is no download / print / right-click; text is not selectable.
 * Toolbar (like the reference): back · title + % read · search · bookmark · contents · text size · Listen
 * (the device voice reads the page aloud, then goes on to the next page). Progress and bookmarks are
 * saved per reader.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Headphones,
  List,
  Loader2,
  Lock,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  Send,
  SkipBack,
  Sparkles,
  SkipForward,
  Square,
  Type,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { booksApi, type AiStatus } from "@/services/api/student-features";
import { detectLang, type TtsLang } from "@/lib/tts-lang";
import { cn, getApiErrorMessage } from "@/lib/utils";

type ReaderBook = { id: string; title: string; slug: string; page_count?: number | null };
type Panel = null | "contents" | "bookmarks" | "search" | "size" | "listen" | "ai";
type OutlineRow = { title: string; page: number; depth: number };

const ZOOMS = [0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2];
const GAP = 16;

let pdfjsPromise: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => {
      m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      return m;
    });
  }
  return pdfjsPromise;
}

/** Page text for search and for reading aloud. */
async function pageText(pdf: PDFDocumentProxy, n: number, cache: Map<number, string>) {
  const hit = cache.get(n);
  if (hit !== undefined) return hit;
  const page = await pdf.getPage(n);
  const content = await page.getTextContent();
  let out = "";
  for (const item of content.items as { str?: string; hasEOL?: boolean }[]) {
    if (typeof item.str !== "string") continue;
    out += item.str + (item.hasEOL ? "\n" : " ");
  }
  const text = out.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  cache.set(n, text);
  return text;
}

/**
 * A41 — how natural a device voice sounds, for reading aloud in clear American English. Neural voices
 * ("… Online (Natural)" in Edge, "Google US English" in Chrome, Enhanced / Premium / Siri on Apple) first;
 * the old robotic ones last. -1 = not English.
 */
function voiceScore(v: SpeechSynthesisVoice) {
  const n = v.name.toLowerCase();
  const lang = v.lang.toLowerCase().replace("_", "-");
  if (!lang.startsWith("en")) return -1;
  let s = lang === "en-us" ? 50 : 20;
  if (/natural|neural/.test(n)) s += 40;
  if (/online/.test(n)) s += 15;
  if (/google us english/.test(n)) s += 35;
  if (/enhanced|premium|siri/.test(n)) s += 30;
  if (/\b(aria|jenny|ava|samantha|guy|michelle|emma|andrew|brian|ana|christopher|eric|steffan|roger)\b/.test(n)) s += 10;
  if (!v.localService) s += 5;
  if (/compact|espeak|zira|david|mark|novelty|whisper|bad news|bells|boing|bubbles|cellos|jester|organ|trinoids|zarvox|albert|fred|junior|ralph|kathy/.test(n)) s -= 30;
  return s;
}
/** A42: only American ("us") and British ("gb") English voices are offered */
function accentOf(v: SpeechSynthesisVoice): "us" | "gb" | null {
  const lang = v.lang.toLowerCase().replace("_", "-");
  return lang === "en-us" ? "us" : lang === "en-gb" ? "gb" : null;
}
/** "Microsoft Aria Online (Natural) - English (United States)" → "Aria (Natural)" */
function voiceLabel(v: SpeechSynthesisVoice) {
  return (
    v.name
      .replace(/^(Microsoft|Google)\s+/i, "")
      .replace(/\s*-\s*English.*$/i, "")
      .replace(/\s*Online\s*/i, " ")
      .replace(/\s+/g, " ")
      .trim() || v.name
  );
}
function bestVoice(voices: SpeechSynthesisVoice[]) {
  let best: SpeechSynthesisVoice | null = null;
  for (const v of voices) if (accentOf(v) && (!best || voiceScore(v) > voiceScore(best))) best = v;
  return best;
}

/** A76: where a piece of text sits on its page, as fractions of the page (0–1), for the highlight and taps. */
type SpeechRect = { x: number; y: number; w: number; h: number };
type SpeechSentence = { text: string; start: number; end: number; rects: SpeechRect[] };
type PageSpeech = { raw: string; sentences: SpeechSentence[]; items: { start: number; end: number; rect: SpeechRect }[] };

const speechCache = new WeakMap<PDFDocumentProxy, Map<number, Promise<PageSpeech>>>();

/** what the voice says: words broken at a line end joined, links and bullets left out */
function cleanForSpeech(s: string) {
  return s
    .replace(/(\w)-\s*\n\s*(\w)/g, "$1$2") // a word broken at the end of a line: "ener-\ngy"
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[•▪●◦■□►]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** sentence-sized pieces of a text, as [start, end) offsets: sentences, a long one cut at commas, short ones joined */
function sentenceRanges(raw: string): [number, number][] {
  const flat = raw.replace(/\n/g, " ");
  const parts: [number, number][] = [];
  const re = /[^.!?؟]+[.!?؟]*\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(flat))) {
    if (!m[0]) {
      re.lastIndex++;
      continue;
    }
    let s = m.index;
    const e = m.index + m[0].length;
    // a sentence longer than ~180 characters is cut at its commas, then at spaces
    while (e - s > 180) {
      const head = flat.slice(s, s + 180);
      const cut = Math.max(head.lastIndexOf(", "), head.lastIndexOf("، "), head.lastIndexOf("; "));
      const at = cut > 60 ? cut + 1 : head.lastIndexOf(" ") > 60 ? head.lastIndexOf(" ") : 180;
      parts.push([s, s + at]);
      s += at;
    }
    if (flat.slice(s, e).trim()) parts.push([s, e]);
  }
  // a very short piece (a heading, "Fig. 2.") joins the next one, so the voice flows
  const out: [number, number][] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && p[1] - last[0] <= 200 && last[1] - last[0] < 20) last[1] = p[1];
    else out.push([p[0], p[1]]);
  }
  return out;
}

/** the page's text in reading pieces, each with the places of its words on the page */
function pageSpeech(pdf: PDFDocumentProxy, n: number): Promise<PageSpeech> {
  let byPage = speechCache.get(pdf);
  if (!byPage) speechCache.set(pdf, (byPage = new Map()));
  const hit = byPage.get(n);
  if (hit) return hit;
  const job = (async () => {
    const page = await pdf.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    let raw = "";
    const items: PageSpeech["items"] = [];
    for (const it of content.items as { str?: string; hasEOL?: boolean; transform?: number[]; width?: number; height?: number }[]) {
      if (typeof it.str !== "string") continue;
      const start = raw.length;
      raw += it.str;
      const end = raw.length;
      raw += it.hasEOL ? "\n" : " ";
      if (!it.str.trim() || !it.transform) continue;
      const t = it.transform;
      const size = Math.hypot(t[2], t[3]) || it.height || 10;
      const [ax, ay] = vp.convertToViewportPoint(t[4], t[5]);
      const [bx] = vp.convertToViewportPoint(t[4] + (it.width ?? 0), t[5]);
      items.push({
        start,
        end,
        rect: { x: Math.min(ax, bx) / vp.width, y: (ay - size * 0.92) / vp.height, w: Math.max(Math.abs(bx - ax), size * 0.5) / vp.width, h: (size * 1.18) / vp.height },
      });
    }
    const sentences: SpeechSentence[] = [];
    for (const [start, end] of sentenceRanges(raw)) {
      const text = cleanForSpeech(raw.slice(start, end));
      if (!text) continue;
      // a line only partly in this sentence: only that part (by its letters) is highlighted
      const rects = items
        .filter((i) => i.end > start && i.start < end)
        .map((i) => {
          const len = Math.max(1, i.end - i.start);
          const from = (Math.max(start, i.start) - i.start) / len;
          const to = (Math.min(end, i.end) - i.start) / len;
          return { ...i.rect, x: i.rect.x + i.rect.w * from, w: i.rect.w * Math.max(0.02, to - from) };
        });
      sentences.push({ text, start, end, rects });
    }
    return { raw, sentences, items };
  })();
  byPage.set(n, job);
  job.catch(() => byPage!.delete(n));
  return job;
}

/** the piece of the page under a tap (x, y = fractions of the page); the nearest line when the tap is between lines */
function sentenceAt(speech: PageSpeech, x: number, y: number) {
  if (!speech.sentences.length) return 0;
  let best: { start: number; d: number } | null = null;
  for (const it of speech.items) {
    const r = it.rect;
    const dx = x < r.x ? r.x - x : x > r.x + r.w ? x - (r.x + r.w) : 0;
    const dy = y < r.y ? r.y - y : y > r.y + r.h ? y - (r.y + r.h) : 0;
    const d = dy * 4 + dx; // the line counts more than the side
    if (!best || d < best.d) best = { start: it.start, d };
  }
  if (!best) return 0;
  const i = speech.sentences.findIndex((s) => best!.start >= s.start && best!.start < s.end);
  if (i >= 0) return i;
  const after = speech.sentences.findIndex((s) => s.start >= best!.start);
  return after >= 0 ? after : speech.sentences.length - 1;
}

/**
 * Phones (iPhone above all) only let sound start from a tap. One audio element is "opened" with a silent
 * sound during the tap and then used for every sentence; the device voice gets an empty word the same way.
 */
let sharedPlayer: HTMLAudioElement | null = null;
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
function speechPlayer() {
  if (!sharedPlayer) sharedPlayer = new Audio();
  return sharedPlayer;
}
function unlockSpeech() {
  if (typeof window === "undefined") return;
  try {
    const a = speechPlayer();
    if (a.paused) {
      a.src = SILENT_WAV;
      void a.play().catch(() => undefined);
    }
  } catch {
    /* no audio */
  }
  try {
    if ("speechSynthesis" in window && !window.speechSynthesis.speaking) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }
  } catch {
    /* no device voice */
  }
}

/** the server's error code of a failed voice request (the answer is a Blob, as the request asked for audio) */
async function ttsErrorCode(e: unknown): Promise<string> {
  const data = (e as { response?: { data?: unknown } })?.response?.data;
  try {
    const text = data instanceof Blob ? await data.text() : typeof data === "string" ? data : JSON.stringify(data ?? {});
    const j = JSON.parse(text) as { error?: { code?: string }; code?: string };
    return String(j?.error?.code ?? j?.code ?? "");
  } catch {
    return "";
  }
}

/** what the reader asks of the Listen bar */
type ListenControl = { startAt: (page: number, x?: number, y?: number) => void };
type Speaking = { page: number; rects: SpeechRect[] } | null;

export function BookReader({
  book,
  onClose,
  startListening,
  startPage,
}: {
  book: ReaderBook;
  onClose: () => void;
  /** opened with "Listen": show the listen controls first */
  startListening?: boolean;
  /** A17 exam prep: open at this page (a quiz answer reference) instead of the last page read */
  startPage?: number;
}) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const canvases = useRef(new Map<number, HTMLCanvasElement>());
  const tasks = useRef(new Map<number, RenderTask>());
  const drawn = useRef(new Map<number, number>()); // page → zoom it was drawn at
  const texts = useRef(new Map<number, string>());
  const [numPages, setNumPages] = useState(0);
  const [ratio, setRatio] = useState(1.414); // page height / width (from page 1)
  const [width, setWidth] = useState(800); // fit-to-screen page width (css px)
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<{ code: number; message: string } | null>(null);
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  const [panel, setPanel] = useState<Panel>(startListening ? "listen" : null);
  // A76: Listen starts at once; the sentence being read is highlighted and followed; a tap on a line reads from there
  const [listenAuto, setListenAuto] = useState(!!startListening);
  const [speaking, setSpeaking] = useState<Speaking>(null);
  const listenCtl = useRef<ListenControl | null>(null);
  const [outline, setOutline] = useState<OutlineRow[] | null>(null);
  const [visible, setVisible] = useState<Set<number>>(new Set([1, 2]));
  // A40: the "Ask AI" button shows only when the server has an AI service switched on
  const [aiOn, setAiOn] = useState(false);
  // A73: the AI voice for Listen (Somali / English / Arabic), when the server has it
  const [ttsVoices, setTtsVoices] = useState<AiStatus["tts_voices"]>(null);
  useEffect(() => {
    booksApi
      .aiStatus()
      .then((r) => {
        setAiOn(!!r.data?.available);
        setTtsVoices(r.data?.tts ? (r.data.tts_voices ?? null) : null);
      })
      .catch(() => setAiOn(false));
  }, []);
  const saved = useRef({ page: 0, at: 0 });
  const pendingJump = useRef<number | null>(null);
  const live = useRef({ page: 1, numPages: 0 });
  live.current = { page, numPages };

  const pageW = Math.round(width * zoom);
  const pageH = Math.round(pageW * ratio);
  const slot = pageH + GAP;

  // ── open the PDF (fresh token first: the progress call refreshes an expired one) ──
  useEffect(() => {
    let cancelled = false;
    let doc: PDFDocumentProxy | null = null;
    (async () => {
      let start = 1;
      try {
        const p = (await booksApi.progress(book.id)).data;
        start = p.last_page || 1;
        setBookmarks(p.bookmarks ?? []);
      } catch (e) {
        const status = (e as { response?: { status?: number } })?.response?.status ?? 0;
        if (status === 402 || status === 403) {
          if (!cancelled) setError({ code: 402, message: "Buy this book to read it." });
          return;
        }
      }
      try {
        const pdfjs = await loadPdfjs();
        const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
        doc = await pdfjs.getDocument({
          url: booksApi.fileUrl(book.id),
          httpHeaders: token ? { Authorization: `Bearer ${token}` } : undefined,
          withCredentials: false,
          disableAutoFetch: true,
          disableStream: true,
          rangeChunkSize: 256 * 1024,
        }).promise;
        if (cancelled) {
          void doc.destroy();
          return;
        }
        pdfRef.current = doc;
        const first = await doc.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        setRatio(vp.height / vp.width);
        setNumPages(doc.numPages);
        if (!book.page_count || book.page_count !== doc.numPages) {
          booksApi.saveProgress(book.id, { page_count: doc.numPages }).catch(() => undefined);
        }
        doc
          .getOutline()
          .then(async (items) => {
            const rows: OutlineRow[] = [];
            const walk = async (list: typeof items, depth: number) => {
              for (const it of list ?? []) {
                let pageNo = 0;
                try {
                  const dest = typeof it.dest === "string" ? await doc!.getDestination(it.dest) : it.dest;
                  const ref = Array.isArray(dest) ? dest[0] : null;
                  if (ref && typeof ref === "object") pageNo = (await doc!.getPageIndex(ref as never)) + 1;
                  else if (typeof ref === "number") pageNo = ref + 1;
                } catch {
                  pageNo = 0;
                }
                if (pageNo > 0) rows.push({ title: it.title, page: pageNo, depth });
                if (it.items?.length && depth < 3) await walk(it.items, depth + 1);
              }
            };
            await walk(items, 0);
            if (!cancelled) setOutline(rows);
          })
          .catch(() => setOutline([]));
        if (startPage && startPage >= 1 && startPage <= doc.numPages) {
          if (startPage > 1) pendingJump.current = startPage;
          toast.message(`Opened at page ${startPage}`);
        } else if (start > 1 && start <= doc.numPages) {
          pendingJump.current = start;
          toast.message(`Continuing from page ${start}`);
        }
      } catch (e) {
        if (cancelled) return;
        const msg = String((e as Error)?.message ?? "");
        setError({ code: /402|payment/i.test(msg) ? 402 : 500, message: /402|payment/i.test(msg) ? "Buy this book to read it." : "Could not open the book. Check your connection and try again." });
      }
    })();
    return () => {
      cancelled = true;
      tasks.current.forEach((t) => t.cancel());
      if (doc) void doc.destroy();
      pdfRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  // ── fit the page to the screen ──
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const fit = () => setWidth(Math.max(260, Math.min(900, el.clientWidth - 24)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── which pages are on (or near) the screen; the current page ──
  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el || !numPages) return;
    const top = el.scrollTop;
    const current = Math.min(numPages, Math.max(1, Math.floor((top + el.clientHeight / 3) / slot) + 1));
    setPage(current);
    const from = Math.max(1, Math.floor(top / slot) + 1 - 2);
    const to = Math.min(numPages, Math.ceil((top + el.clientHeight) / slot) + 2);
    setVisible((prev) => {
      const next = new Set<number>();
      for (let i = from; i <= to; i++) next.add(i);
      if (next.size === prev.size && [...next].every((x) => prev.has(x))) return prev;
      return next;
    });
  }, [numPages, slot]);
  useEffect(() => {
    onScroll();
  }, [onScroll, zoom, width]);
  // the scroll event fires many times a frame on phones: handle it once per frame
  const frame = useRef(0);
  const onScrollFrame = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      onScroll();
    });
  }, [onScroll]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const jumpTo = useCallback(
    (n: number, smooth = true) => {
      const el = scroller.current;
      if (!el) return;
      el.scrollTo({ top: (n - 1) * slot, behavior: smooth ? "smooth" : "auto" });
    },
    [slot]
  );

  // A76: the page scrolls with the voice — the sentence being read stays in view, on to the next page
  useEffect(() => {
    const el = scroller.current;
    if (!speaking || !el) return;
    const pad = 12; // the top padding of the page list (py-3)
    const first = speaking.rects[0];
    const last = speaking.rects[speaking.rects.length - 1];
    const top = pad + (speaking.page - 1) * slot + (first ? first.y * pageH : 0);
    const bottom = first && last ? pad + (speaking.page - 1) * slot + (last.y + last.h) * pageH : top + 48;
    const viewTop = el.scrollTop;
    const viewBottom = viewTop + el.clientHeight;
    if (top < viewTop + 24 || bottom > viewBottom - 48) el.scrollTo({ top: Math.max(0, top - el.clientHeight * 0.3), behavior: "smooth" });
  }, [speaking, slot, pageH]);

  // the saved page once the book is open; the same page stays in view when the size changes
  const lastSlot = useRef(0);
  useEffect(() => {
    if (!numPages) return;
    const el = scroller.current;
    if (!el) return;
    if (pendingJump.current) {
      const n = pendingJump.current;
      pendingJump.current = null;
      requestAnimationFrame(() => el.scrollTo({ top: (n - 1) * slot }));
    } else if (lastSlot.current && lastSlot.current !== slot) {
      const n = live.current.page;
      requestAnimationFrame(() => el.scrollTo({ top: (n - 1) * slot }));
    }
    lastSlot.current = slot;
  }, [numPages, slot]);

  // ── draw the visible pages (again when the size changes); free the far ones ──
  useEffect(() => {
    const pdf = pdfRef.current;
    if (!pdf || !numPages) return;
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    for (const n of visible) {
      const canvas = canvases.current.get(n);
      if (!canvas || drawn.current.get(n) === pageW) continue;
      tasks.current.get(n)?.cancel();
      drawn.current.set(n, pageW);
      void (async () => {
        try {
          const p = await pdf.getPage(n);
          const base = p.getViewport({ scale: 1 });
          const vp = p.getViewport({ scale: (pageW / base.width) * dpr });
          canvas.width = Math.floor(vp.width);
          canvas.height = Math.floor(vp.height);
          canvas.style.height = `${Math.round(pageW * (base.height / base.width))}px`;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          const task = p.render({ canvasContext: ctx, viewport: vp });
          tasks.current.set(n, task);
          await task.promise;
        } catch (e) {
          if ((e as Error)?.name !== "RenderingCancelledException") drawn.current.delete(n);
        }
      })();
    }
    // forget pages far from the screen so a long book does not fill the phone's memory
    for (const [n, canvas] of canvases.current) {
      if (Math.abs(n - page) > 6 && drawn.current.has(n)) {
        tasks.current.get(n)?.cancel();
        drawn.current.delete(n);
        canvas.width = 1;
        canvas.height = 1;
      }
    }
  }, [visible, pageW, numPages, page]);

  // ── save where the reader is ──
  const save = useCallback(
    (data: { last_page?: number; bookmarks?: number[] }) => booksApi.saveProgress(book.id, { ...data, page_count: numPages || undefined }).catch(() => undefined),
    [book.id, numPages]
  );
  useEffect(() => {
    if (!numPages) return;
    const t = setTimeout(() => {
      if (saved.current.page !== page) {
        saved.current = { page, at: Date.now() };
        void save({ last_page: page });
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [page, numPages, save]);
  // leaving (tab closed, app hidden, back): save the page once, even if the 2.5 s wait did not end
  useEffect(() => {
    const flush = () => {
      const { page: pg, numPages: total } = live.current;
      if (!total || saved.current.page === pg) return;
      const token = localStorage.getItem("access_token");
      void fetch(booksApi.fileUrl(book.id).replace(/\/file$/, "/progress"), {
        method: "PUT",
        keepalive: true,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ last_page: pg, page_count: total }),
      }).catch(() => undefined);
      saved.current.page = pg;
    };
    const hidden = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      flush();
    };
  }, [book.id]);

  // ── read only: no save / print / right-click ──
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === "s" || k === "p")) {
        e.preventDefault();
        toast.message("Books are read here — saving and printing are turned off.");
      }
      if (e.key === "Escape" && panel) setPanel(null);
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea, select");
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const { page: pg, numPages: total } = live.current;
        if ((e.key === "ArrowRight" || e.key === "PageDown") && pg < total) {
          e.preventDefault();
          jumpTo(pg + 1);
        } else if ((e.key === "ArrowLeft" || e.key === "PageUp") && pg > 1) {
          e.preventDefault();
          jumpTo(pg - 1);
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [panel, jumpTo]);

  const marked = bookmarks.includes(page);
  const toggleMark = () => {
    const next = marked ? bookmarks.filter((x) => x !== page) : [...bookmarks, page].sort((a, b) => a - b);
    setBookmarks(next);
    void save({ bookmarks: next });
    toast.success(marked ? `Bookmark removed (page ${page})` : `Page ${page} bookmarked`);
  };

  const percent = numPages ? Math.round((page / numPages) * 100) : 0;

  if (error) {
    return (
      <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <Lock className="h-9 w-9 text-muted-foreground" />
        <p className="font-semibold">{error.message}</p>
        <div className="flex gap-2">
          {error.code === 402 ? (
            <Button asChild>
              <a href={`/checkout?book=${encodeURIComponent(book.slug)}`}>Buy the book</a>
            </Button>
          ) : null}
          <Button variant="outline" onClick={onClose}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="book-reader fixed inset-0 z-[60] flex flex-col bg-[#f3f4f6] dark:bg-[#0b1220]" onContextMenu={(e) => e.preventDefault()}>
      <style>{`@media print { .book-reader { display: none !important; } }`}</style>
      {/* toolbar */}
      <div className="flex items-center gap-1 border-b bg-background px-2 py-2 shadow-sm sm:gap-2 sm:px-4">
        <Button size="icon" variant="ghost" onClick={onClose} aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold sm:text-base">{book.title}</p>
          <p className="text-xs text-muted-foreground">{numPages ? `${percent}% · page ${page} of ${numPages}` : "Opening…"}</p>
        </div>
        <ToolButton label="Search" active={panel === "search"} onClick={() => setPanel(panel === "search" ? null : "search")}>
          <Search className="h-5 w-5" />
        </ToolButton>
        <ToolButton label={marked ? "Remove bookmark" : "Bookmark this page"} active={marked} onClick={toggleMark} disabled={!numPages}>
          {marked ? <BookmarkCheck className="h-5 w-5 text-brand" /> : <Bookmark className="h-5 w-5" />}
        </ToolButton>
        <ToolButton label="Contents and bookmarks" active={panel === "contents" || panel === "bookmarks"} onClick={() => setPanel(panel === "contents" ? null : "contents")}>
          <List className="h-5 w-5" />
        </ToolButton>
        <ToolButton label="Text size" active={panel === "size"} onClick={() => setPanel(panel === "size" ? null : "size")}>
          <Type className="h-5 w-5" />
        </ToolButton>
        {aiOn ? (
          <ToolButton label="Ask AI about this page" active={panel === "ai"} onClick={() => setPanel(panel === "ai" ? null : "ai")} disabled={!numPages}>
            <Sparkles className={cn("h-5 w-5", panel !== "ai" && "text-brand")} />
          </ToolButton>
        ) : null}
        <Button
          variant="outline"
          className={cn("ml-1 h-10 gap-1.5 rounded-full px-3 sm:px-4", panel === "listen" && "border-brand text-brand")}
          onClick={() => {
            if (panel === "listen") return setPanel(null);
            // the tap opens the sound on phones, then reading starts from the page on the screen
            unlockSpeech();
            setListenAuto(true);
            setPanel("listen");
          }}
        >
          <Headphones className="h-4 w-4" /> <span className="hidden sm:inline">Listen</span>
        </Button>
      </div>
      <div className="h-1 bg-muted">
        <div className="h-full bg-brand transition-all" style={{ width: `${percent}%` }} />
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* pages */}
        <div ref={scroller} onScroll={onScrollFrame} className="scroll-visible min-h-0 flex-1 select-none overflow-auto overscroll-contain py-3" style={{ WebkitUserSelect: "none" }}>
          {!numPages ? (
            <div className="flex h-full items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Opening the book…
            </div>
          ) : (
            <div className="mx-auto flex flex-col items-center" style={{ width: Math.max(pageW, 1), gap: GAP }}>
              {Array.from({ length: numPages }, (_, i) => i + 1).map((n) => (
                <div
                  key={n}
                  className={cn("relative bg-white shadow-md", panel === "listen" && "cursor-pointer")}
                  style={{ width: pageW, height: pageH }}
                  data-page={n}
                  onClick={
                    panel === "listen"
                      ? (e) => {
                          const b = e.currentTarget.getBoundingClientRect();
                          unlockSpeech();
                          listenCtl.current?.startAt(n, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
                        }
                      : undefined
                  }
                >
                  {/* under the canvas: shows until the page is drawn (a drawn page is opaque) */}
                  <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">Page {n}</span>
                  {visible.has(n) || Math.abs(n - page) <= 6 ? (
                    <canvas
                      ref={(el) => {
                        if (el) canvases.current.set(n, el);
                        else canvases.current.delete(n);
                      }}
                      className="relative block w-full"
                      draggable={false}
                    />
                  ) : null}
                  {speaking?.page === n
                    ? speaking.rects.map((r, i) => (
                        <span
                          key={i}
                          className="pointer-events-none absolute rounded-[3px] bg-amber-300/45 mix-blend-multiply"
                          style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}
                          aria-hidden
                        />
                      ))
                    : null}
                  {bookmarks.includes(n) ? <BookmarkCheck className="absolute right-2 top-0 h-6 w-6 fill-brand text-brand" aria-label="Bookmarked" /> : null}
                </div>
              ))}
            </div>
          )}
        </div>

        {numPages ? <PageNav page={page} numPages={numPages} onJump={(n) => jumpTo(n)} /> : null}

        {/* side panel */}
        {panel && panel !== "listen" ? (
          <div className="absolute inset-x-0 bottom-0 top-0 z-10 flex flex-col border-l bg-background shadow-xl sm:inset-x-auto sm:right-0 sm:w-[360px]">
            {panel === "size" ? (
              <SizePanel zoom={zoom} setZoom={setZoom} onClose={() => setPanel(null)} />
            ) : panel === "ai" ? (
              <AskAiPanel bookId={book.id} page={page} pageImage={(n) => pageImage(pdfRef.current, n)} onClose={() => setPanel(null)} />
            ) : panel === "search" ? (
              <SearchPanel pdf={pdfRef.current} numPages={numPages} texts={texts.current} onJump={(n) => { jumpTo(n); }} onClose={() => setPanel(null)} />
            ) : (
              <ContentsPanel
                tab={panel === "bookmarks" ? "bookmarks" : "contents"}
                setTab={(t) => setPanel(t)}
                outline={outline}
                bookmarks={bookmarks}
                numPages={numPages}
                onJump={(n) => {
                  jumpTo(n);
                  if (window.innerWidth < 640) setPanel(null);
                }}
                onRemove={(n) => {
                  const next = bookmarks.filter((x) => x !== n);
                  setBookmarks(next);
                  void save({ bookmarks: next });
                }}
                onClose={() => setPanel(null)}
              />
            )}
          </div>
        ) : null}
      </div>

      {panel === "listen" ? (
        <ListenBar
          pdf={pdfRef.current}
          page={page}
          numPages={numPages}
          bookId={book.id}
          aiVoices={ttsVoices}
          autoStart={listenAuto}
          control={listenCtl}
          onSpeaking={setSpeaking}
          onClose={() => {
            setListenAuto(false);
            setPanel(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** ‹ 12 / 206 › — the page before / after; tap the number to type a page. */
function PageNav({ page, numPages, onJump }: { page: number; numPages: number; onJump: (n: number) => void }) {
  const [typing, setTyping] = useState(false);
  const [value, setValue] = useState(String(page));
  useEffect(() => {
    if (!typing) setValue(String(page));
  }, [page, typing]);
  const go = () => {
    const n = Math.round(Number(value));
    if (Number.isFinite(n) && n >= 1 && n <= numPages) onJump(n);
    setTyping(false);
  };
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[5] flex justify-center">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border bg-background/95 px-1.5 py-1 shadow-lg backdrop-blur">
        <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" disabled={page <= 1} onClick={() => onJump(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {typing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go();
            }}
            className="flex items-center gap-1 text-sm"
          >
            <input
              autoFocus
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 5))}
              onBlur={go}
              className="h-7 w-14 rounded-md border bg-background text-center text-sm tabular-nums"
              aria-label="Go to page"
            />
            <span className="text-muted-foreground">/ {numPages}</span>
          </form>
        ) : (
          <button type="button" onClick={() => setTyping(true)} className="rounded-full px-2 py-1 text-sm font-semibold tabular-nums hover:bg-muted" title="Go to a page">
            {page} <span className="font-normal text-muted-foreground">/ {numPages}</span>
          </button>
        )}
        <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" disabled={page >= numPages} onClick={() => onJump(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ToolButton({ label, active, onClick, disabled, children }: { label: string; active?: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Button size="icon" variant="ghost" className={cn("h-10 w-10", active && "bg-muted")} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  );
}

function PanelHead({ title, onClose, children }: { title: string; onClose: () => void; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b px-4 py-3">
      <p className="flex-1 font-semibold">{title}</p>
      {children}
      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onClose} aria-label="Close">
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

/**
 * A page as a JPEG for the AI (a scanned page has no text: a vision model reads the picture). Drawn fresh from
 * the PDF, so no personal details go to the AI service.
 */
async function pageImage(pdf: PDFDocumentProxy | null, n: number): Promise<string | null> {
  if (!pdf) return null;
  try {
    const p = await pdf.getPage(n);
    const base = p.getViewport({ scale: 1 });
    const vp = p.getViewport({ scale: Math.min(2.5, 1400 / base.width) });
    const out = document.createElement("canvas");
    out.width = Math.floor(vp.width);
    out.height = Math.floor(vp.height);
    const g = out.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, out.width, out.height);
    await p.render({ canvasContext: g, viewport: vp }).promise;
    return out.toDataURL("image/jpeg", 0.75);
  } catch {
    return null;
  }
}

/** the AI answer: light markdown (headings, **bold**, lists) shown as plain readable text */
function AiAnswer({ text }: { text: string }) {
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {text.split("\n").map((line, i) => {
        const t = line.replace(/^#{1,6}\s*/, "").trimEnd();
        if (!t.trim()) return <div key={i} className="h-1" />;
        const bullet = /^\s*([-*•]|\d+[.)])\s+/.test(t);
        const body = t.replace(/^\s*[-*•]\s+/, "");
        const parts = body.split(/\*\*(.+?)\*\*/g);
        return (
          <p key={i} className={cn(bullet && "pl-4 -indent-3", /^#{1,6}\s/.test(line) && "pt-1 font-semibold")}>
            {bullet && /^\s*[-*•]/.test(t) ? "• " : null}
            {parts.map((p, j) => (j % 2 ? <strong key={j}>{p}</strong> : p))}
          </p>
        );
      })}
    </div>
  );
}

type AiTurn = { q: string; page: number; answer?: string; error?: string };

function AskAiPanel({ bookId, page, pageImage, onClose }: { bookId: string; page: number; pageImage: (n: number) => Promise<string | null>; onClose: () => void }) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<AiTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const ask = async (q: string) => {
    if (busy) return;
    const at = page;
    setBusy(true);
    setTurns((t) => [...t, { q: q || `Explain page ${at}`, page: at }]);
    setQuestion("");
    const finish = (patch: Partial<AiTurn>) => setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, ...patch } : x)));
    try {
      let r;
      try {
        r = await booksApi.askAi(bookId, { page: at, question: q || undefined });
      } catch (e) {
        // a scanned page has no text: send the page picture (a vision model reads it)
        const code = (e as { response?: { data?: { error?: { code?: string } } } }).response?.data?.error?.code;
        const image = code === "no_text" ? await pageImage(at) : null;
        if (!image) throw e;
        r = await booksApi.askAi(bookId, { page: at, question: q || undefined, image });
      }
      finish({ answer: r.data.answer });
    } catch (e) {
      finish({ error: getApiErrorMessage(e, "The AI could not answer — try again.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PanelHead title="Ask AI" onClose={onClose} />
      <div className="scroll-visible min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {!turns.length ? (
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              The AI reads <span className="font-medium text-foreground">page {page}</span> and explains it, or answers your question about it. Ask in Somali, English or Arabic.
            </p>
            <Button className="w-full gap-2" onClick={() => void ask("")} disabled={busy}>
              <Sparkles className="h-4 w-4" /> Explain page {page}
            </Button>
            <div className="flex flex-wrap gap-2">
              {["Soo koob boggan", "Summarize this page", "Give me 3 practice questions on this page"].map((s) => (
                <button key={s} type="button" className="rounded-full border px-3 py-1 text-xs hover:border-brand hover:text-brand" onClick={() => void ask(s)} disabled={busy}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <p className="ml-6 rounded-lg bg-muted px-3 py-2 text-sm">
              {t.q} <span className="text-xs text-muted-foreground">· p. {t.page}</span>
            </p>
            {t.answer ? (
              <div className="rounded-lg border px-3 py-2">
                <AiAnswer text={t.answer} />
              </div>
            ) : t.error ? (
              <p className="rounded-lg border border-destructive/40 px-3 py-2 text-sm text-destructive">{t.error}</p>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Reading page {t.page}…
              </p>
            )}
          </div>
        ))}
        <div ref={end} />
        <p className="text-[11px] text-muted-foreground">AI answers can be wrong — check them against the book.</p>
      </div>
      <form
        className="flex gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) void ask(question.trim());
        }}
      >
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={`Ask about page ${page}…`} maxLength={1000} disabled={busy} />
        <Button type="submit" size="icon" disabled={busy || !question.trim()} aria-label="Ask">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </>
  );
}

function SizePanel({ zoom, setZoom, onClose }: { zoom: number; setZoom: (z: number) => void; onClose: () => void }) {
  const i = ZOOMS.indexOf(zoom);
  return (
    <>
      <PanelHead title="Text size" onClose={onClose} />
      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" size="icon" onClick={() => setZoom(ZOOMS[Math.max(0, i - 1)])} disabled={i <= 0} aria-label="Smaller">
            <Minus className="h-4 w-4" />
          </Button>
          <p className="text-2xl font-bold tabular-nums">{Math.round(zoom * 100)}%</p>
          <Button variant="outline" size="icon" onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, i + 1)])} disabled={i >= ZOOMS.length - 1} aria-label="Larger">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <Button variant="ghost" className="w-full" onClick={() => setZoom(1)} disabled={zoom === 1}>
          Fit to screen
        </Button>
      </div>
    </>
  );
}

function ContentsPanel({
  tab,
  setTab,
  outline,
  bookmarks,
  numPages,
  onJump,
  onRemove,
  onClose,
}: {
  tab: "contents" | "bookmarks";
  setTab: (t: "contents" | "bookmarks") => void;
  outline: OutlineRow[] | null;
  bookmarks: number[];
  numPages: number;
  onJump: (n: number) => void;
  onRemove: (n: number) => void;
  onClose: () => void;
}) {
  const [go, setGo] = useState("");
  return (
    <>
      <PanelHead title={tab === "contents" ? "Contents" : "Bookmarks"} onClose={onClose} />
      <div className="flex gap-1 border-b p-2">
        {(["contents", "bookmarks"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn("flex-1 rounded-md px-3 py-1.5 text-sm font-medium", tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
          >
            {t === "contents" ? "Contents" : `Bookmarks (${bookmarks.length})`}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2 border-b p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Math.round(Number(go));
          if (n >= 1 && n <= numPages) onJump(n);
        }}
      >
        <Input value={go} onChange={(e) => setGo(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder={`Go to page (1–${numPages || "…"})`} className="h-9" />
        <Button type="submit" variant="secondary" className="h-9">
          Go
        </Button>
      </form>
      <div className="scroll-visible min-h-0 flex-1 overflow-y-auto p-2">
        {tab === "contents" ? (
          outline === null ? (
            <p className="p-3 text-sm text-muted-foreground">Loading…</p>
          ) : !outline.length ? (
            <p className="p-3 text-sm text-muted-foreground">This book has no table of contents. Use “Go to page”, search or bookmarks.</p>
          ) : (
            outline.map((o, i) => (
              <button
                key={`${o.page}-${i}`}
                type="button"
                onClick={() => onJump(o.page)}
                className="flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                style={{ paddingLeft: 8 + o.depth * 14 }}
              >
                <span className={cn("min-w-0 flex-1", o.depth === 0 && "font-medium")}>{o.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{o.page}</span>
              </button>
            ))
          )
        ) : !bookmarks.length ? (
          <p className="p-3 text-sm text-muted-foreground">No bookmarks yet. Tap the bookmark at the top to keep a page.</p>
        ) : (
          bookmarks.map((n) => (
            <div key={n} className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
              <button type="button" className="flex flex-1 items-center gap-2 py-1 text-left text-sm" onClick={() => onJump(n)}>
                <BookmarkCheck className="h-4 w-4 text-brand" /> Page {n}
              </button>
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onRemove(n)} aria-label={`Remove the bookmark on page ${n}`}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function SearchPanel({
  pdf,
  numPages,
  texts,
  onJump,
  onClose,
}: {
  pdf: PDFDocumentProxy | null;
  numPages: number;
  texts: Map<number, string>;
  onJump: (n: number) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<{ at: number } | null>(null);
  const [hits, setHits] = useState<{ page: number; before: string; match: string; after: string }[] | null>(null);
  const run = useRef(0);

  const search = async (term: string) => {
    const want = term.trim().toLowerCase();
    if (!pdf || want.length < 2) return;
    const me = ++run.current;
    const found: { page: number; before: string; match: string; after: string }[] = [];
    setHits([]);
    for (let n = 1; n <= numPages; n++) {
      if (run.current !== me) return;
      if (n % 5 === 1) setBusy({ at: n });
      const text = await pageText(pdf, n, texts).catch(() => "");
      const low = text.toLowerCase();
      let from = 0;
      let i: number;
      let perPage = 0;
      while ((i = low.indexOf(want, from)) >= 0 && perPage < 3) {
        found.push({ page: n, before: text.slice(Math.max(0, i - 40), i), match: text.slice(i, i + want.length), after: text.slice(i + want.length, i + want.length + 60) });
        from = i + want.length;
        perPage++;
      }
      if (found.length >= 200) break;
      if (n % 10 === 0) setHits([...found]);
    }
    if (run.current === me) {
      setHits(found);
      setBusy(null);
    }
  };
  useEffect(() => () => void (run.current += 1), []);

  return (
    <>
      <PanelHead title="Search in the book" onClose={onClose} />
      <form
        className="flex gap-2 border-b p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void search(q);
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Word or phrase…" className="h-9" autoFocus />
        <Button type="submit" className="h-9" disabled={q.trim().length < 2 || !pdf}>
          <Search className="h-4 w-4" />
        </Button>
      </form>
      <div className="scroll-visible min-h-0 flex-1 overflow-y-auto p-2">
        {busy ? (
          <p className="flex items-center gap-2 p-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching page {busy.at} of {numPages}…
          </p>
        ) : null}
        {hits === null ? (
          <p className="p-3 text-sm text-muted-foreground">Type at least 2 letters and press search.</p>
        ) : !hits.length && !busy ? (
          <p className="p-3 text-sm text-muted-foreground">Not found in this book.</p>
        ) : (
          hits.map((h, i) => (
            <button key={i} type="button" onClick={() => onJump(h.page)} className="block w-full rounded-md px-2 py-2 text-left text-sm hover:bg-muted">
              <span className="mb-0.5 block text-xs font-semibold text-muted-foreground">Page {h.page}</span>
              <span className="text-foreground/80">
                …{h.before}
                <mark className="rounded bg-amber-200 px-0.5 text-foreground dark:bg-amber-500/40">{h.match}</mark>
                {h.after}…
              </span>
            </button>
          ))
        )}
      </div>
    </>
  );
}

/**
 * Listen: the book is read aloud, sentence by sentence, page after page.
 * A73/A74 — two voices: the AI voice (OpenRouter or Azure: Somali and English) when the server has it, else the
 * device's own voice (English). The AI voice gets each sentence as audio; the next one is fetched while the
 * current one plays, so there is no gap.
 * A76 — it starts as soon as the reader presses Listen; a tap on a line of the page reads from that line; the
 * sentence being read is highlighted and the page scrolls with it, on to the next page. The choices (voice,
 * speed) are behind the ⚙ button, so the bar stays small.
 * Our own position (page + sentence) drives it — pause / resume, speed and voice changes and skipping work
 * the same on every phone (the browser's own pause / resume is unreliable, and on Android it stops the voice).
 */
type Engine = "ai" | "device";
type Gender = "female" | "male";
const LANG_NAME: Record<TtsLang, string> = { so: "Somali", en: "English", ar: "Arabic" };

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
}

function ListenBar({
  pdf,
  page,
  numPages,
  bookId,
  aiVoices,
  autoStart,
  control,
  onSpeaking,
  onClose,
}: {
  pdf: PDFDocumentProxy | null;
  page: number;
  numPages: number;
  bookId: string;
  aiVoices: AiStatus["tts_voices"];
  /** start reading at once (the reader pressed Listen) */
  autoStart: boolean;
  /** the reader's handle: a tap on the page starts reading there */
  control: React.MutableRefObject<ListenControl | null>;
  /** the sentence being read (for the highlight and the scrolling), null = nothing */
  onSpeaking: (s: Speaking) => void;
  onClose: () => void;
}) {
  const deviceOk = typeof window !== "undefined" && "speechSynthesis" in window;
  const aiOk = !!aiVoices;
  const [engine, setEngine] = useState<Engine>(() => readStored("laambad-tts-engine", ["ai", "device"] as const, "ai"));
  const useAi = aiOk && engine === "ai";
  const [gender, setGender] = useState<Gender>(() => readStored("laambad-tts-gender", ["female", "male"] as const, "female"));
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState<string>(() => {
    try {
      return localStorage.getItem("laambad-tts-voice") ?? "";
    } catch {
      return "";
    }
  });
  const [rate, setRate] = useState<number>(() => {
    try {
      // A42: the device voice is slow and clear by default (0.75×); A73: the AI voice is natural at 0.9×
      return Number(localStorage.getItem(aiOk && engine === "ai" ? "laambad-tts-ai-rate" : "laambad-tts-rate")) || (aiOk && engine === "ai" ? 0.9 : 0.75);
    } catch {
      return 0.75;
    }
  });
  const [state, setState] = useState<"idle" | "playing" | "paused" | "loading">("idle");
  const [pos, setPos] = useState<{ page: number; index: number; total: number; text: string; lang: TtsLang } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** a message for a few seconds, then the sentence being read shows again */
  const noticeTimer = useRef(0);
  const flash = (msg: string) => {
    setNotice(msg);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 6000);
  };
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
  /** when the AI voice last failed (0 = never) */
  const aiDownAt = useRef(0);
  const [showSettings, setShowSettings] = useState(false);
  /** A78: the book's language — found once from its first pages (or chosen in ⚙), then every page is read in it */
  const langKey = `laambad-tts-lang-${bookId}`;
  const [langChoice, setLangChoice] = useState<"auto" | TtsLang>(() => {
    try {
      const v = localStorage.getItem(`laambad-tts-lang-${bookId}`);
      return v === "so" || v === "en" || v === "ar" ? v : "auto";
    } catch {
      return "auto";
    }
  });
  const [bookLang, setBookLang] = useState<TtsLang | null>(null);
  const bookLangRef = useRef<Promise<TtsLang> | null>(null);
  const langChoiceRef = useRef(langChoice);
  langChoiceRef.current = langChoice;
  /** a new number stops the reading loop that is running */
  const run = useRef(0);
  /** where the voice is: page + sentence */
  const cursor = useRef({ page, index: 0 });
  const settings = useRef({ rate, voice, gender, useAi });
  settings.current = { rate, voice, gender, useAi };
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  voicesRef.current = voices;
  const pageRef = useRef(page);
  pageRef.current = page;
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  /** stops the AI voice's audio that is playing (resolves its sentence as "interrupted") */
  const stopAudio = useRef<(() => void) | null>(null);
  /** AI voice: sentence audio already fetched (object URLs), so the next one starts at once */
  const audioCache = useRef(new Map<string, Promise<{ url: string; clientRate: boolean }>>());
  const speakingRef = useRef(onSpeaking);
  speakingRef.current = onSpeaking;

  const releaseWake = () => {
    void wake.current?.release().catch(() => undefined);
    wake.current = null;
  };
  // keep the screen on while listening (a sleeping phone stops the voice)
  const keepAwake = async () => {
    const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (!wl || wake.current) return;
    try {
      wake.current = await wl.request("screen");
    } catch {
      wake.current = null;
    }
  };
  const silence = () => {
    if (deviceOk) window.speechSynthesis.cancel();
    stopAudio.current?.();
    stopAudio.current = null;
  };

  useEffect(() => {
    const cache = audioCache.current;
    const load = () => deviceOk && setVoices(window.speechSynthesis.getVoices());
    load();
    if (deviceOk) window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => {
      if (deviceOk) window.speechSynthesis.removeEventListener?.("voiceschanged", load);
      run.current++;
      silence();
      releaseWake();
      speakingRef.current(null);
      cache.forEach((p) => void p.then((a) => URL.revokeObjectURL(a.url)).catch(() => undefined));
      cache.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  }, [deviceOk]);

  // A41/A42: the most natural American / British device voices first
  const sortedVoices = useMemo(
    () => voices.filter((v) => accentOf(v)).sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name)),
    [voices]
  );
  const chosen = sortedVoices.find((v) => v.voiceURI === voice);
  const current = chosen ?? bestVoice(voices);

  /** device voice: one sentence; true = finished, false = interrupted. A Somali / Arabic page uses the device's
   *  own Somali / Arabic voice when it has one (Microsoft Edge has Ubax and Muuse), else the English voice. */
  const speakDevice = (text: string, lang: TtsLang = "en") =>
    new Promise<boolean>((resolve) => {
      if (!deviceOk) return resolve(false);
      const u = new SpeechSynthesisUtterance(text);
      const native =
        lang === "en"
          ? null
          : voicesRef.current
              .filter((x) => x.lang.toLowerCase().startsWith(lang))
              .sort((a, b) => Number(/natural|online/i.test(b.name)) - Number(/natural|online/i.test(a.name)))[0] ?? null;
      const v = native ?? voicesRef.current.find((x) => x.voiceURI === settings.current.voice && accentOf(x)) ?? bestVoice(voicesRef.current);
      if (v) {
        u.voice = v;
        u.lang = v.lang;
      } else u.lang = "en-US";
      u.rate = settings.current.rate;
      u.pitch = 1;
      u.onend = () => resolve(true);
      u.onerror = (e) => resolve(!(e.error === "interrupted" || e.error === "canceled"));
      window.speechSynthesis.speak(u);
    });

  /** AI voice: the audio of one sentence (fetched once, kept for a while) */
  const fetchAudio = (text: string, lang: TtsLang, page: number) => {
    const { gender: g, rate: r } = settings.current;
    const key = `${g}|${r}|${lang}|${page}|${text}`;
    let p = audioCache.current.get(key);
    if (!p) {
      p = booksApi.tts(bookId, { page, text, gender: g, rate: r, lang }).then((res) => ({
        url: URL.createObjectURL(res.data),
        // A74: some voice services cannot change speed — then the reader plays faster / slower itself
        clientRate: String(res.headers["x-tts-rate-applied"] ?? "1") === "0",
      }));
      p.catch(() => audioCache.current.delete(key));
      audioCache.current.set(key, p);
      // keep the last ~40 sentences
      if (audioCache.current.size > 40) {
        const first = audioCache.current.keys().next().value as string;
        const old = audioCache.current.get(first);
        audioCache.current.delete(first);
        void old?.then((a) => URL.revokeObjectURL(a.url)).catch(() => undefined);
      }
    }
    return p;
  };

  /** AI voice: one sentence; true = finished, false = interrupted; throws when the voice service fails */
  const speakAi = async (text: string, lang: TtsLang, page: number, my: number) => {
    const got = await fetchAudio(text, lang, page);
    if (run.current !== my) return false;
    return new Promise<boolean>((resolve) => {
      const a = speechPlayer();
      let settled = false;
      const end = (v: boolean) => {
        if (settled) return;
        settled = true;
        stopAudio.current = null;
        a.onended = null;
        a.onerror = null;
        resolve(v);
      };
      stopAudio.current = () => {
        a.pause();
        end(false);
      };
      a.onended = () => end(true);
      a.onerror = () => end(true);
      a.src = got.url;
      a.playbackRate = got.clientRate ? settings.current.rate : 1;
      void a.play().then(
        () => run.current === my && setState("playing"),
        () => {
          // the phone did not allow sound without a tap: stop here and wait for ▶ (same sentence)
          if (run.current !== my) return;
          run.current++;
          releaseWake();
          setState("paused");
          setNotice("Tap ▶ to start the voice.");
          end(false);
        }
      );
    });
  };

  /** the language of the whole book: the text of its first pages (up to ~15 pages / 8000 letters), looked at once */
  const findBookLang = () => {
    if (!pdf) return Promise.resolve<TtsLang>("en");
    if (!bookLangRef.current) {
      bookLangRef.current = (async () => {
        let text = "";
        const last = Math.min(numPages || pdf.numPages, 15);
        for (let n = 1; n <= last && text.length < 8000; n++) {
          const sp = await pageSpeech(pdf, n).catch(() => null);
          if (sp?.raw) text += " " + sp.raw;
        }
        const l = text.trim() ? detectLang(text) : "en";
        setBookLang(l);
        return l;
      })();
    }
    return bookLangRef.current;
  };
  /** the language a page is read in: the book's language (a page in Arabic letters stays Arabic) */
  const langFor = async (raw: string): Promise<TtsLang> => {
    const choice = langChoiceRef.current;
    const book = choice === "auto" ? await findBookLang() : choice;
    if (book !== "ar" && detectLang(raw) === "ar") return "ar";
    return book;
  };

  const loop = async (my: number) => {
    let empty = 0;
    let warned = false;
    while (run.current === my && pdf) {
      const n = cursor.current.page;
      if (n > numPages) {
        setState("idle");
        setPos(null);
        speakingRef.current(null);
        releaseWake();
        return;
      }
      const speech = await pageSpeech(pdf, n).catch(() => null);
      const parts = speech?.sentences ?? [];
      if (run.current !== my) return;
      if (!parts.length) {
        // scanned pages are pictures: nothing to read
        speakingRef.current({ page: n, rects: [] });
        // A77: a picture page (cover, photo) is skipped; only a long run of them (a scanned book) stops the voice
        if (++empty >= 8) {
          setNotice("These pages are pictures (scanned), so there is no text to read aloud.");
          setState("idle");
          setPos(null);
          speakingRef.current(null);
          releaseWake();
          return;
        }
        cursor.current = { page: n + 1, index: 0 };
        continue;
      }
      empty = 0;
      // A78: one language for the whole book (found once), so the voice does not change from page to page
      const lang = await langFor(speech!.raw);
      if (run.current !== my) return;
      while (run.current === my && cursor.current.page === n && cursor.current.index < parts.length) {
        const i = Math.max(0, cursor.current.index);
        const part = parts[i];
        setPos({ page: n, index: i, total: parts.length, text: part.text, lang });
        speakingRef.current({ page: n, rects: part.rects });
        let done: boolean;
        // A77: after the AI voice fails, the device voice reads for 2 minutes before the AI voice is tried again —
        // the reading never stops in the middle of the book
        const aiReady = settings.current.useAi && Date.now() - aiDownAt.current > 120_000;
        if (aiReady) {
          // fetch the next sentence while this one plays
          if (parts[i + 1]) void fetchAudio(parts[i + 1].text, lang, n).catch(() => undefined);
          try {
            setState((s) => (s === "playing" ? s : "loading"));
            done = await speakAi(part.text, lang, n, my);
          } catch (e) {
            if (run.current !== my) return;
            aiDownAt.current = Date.now();
            const why = await ttsErrorCode(e);
            flash(
              why === "tts_credits"
                ? "The AI voice is paused (no credits) — the device voice goes on reading."
                : "The AI voice is not answering — the device voice goes on reading."
            );
            setState("playing");
            done = await speakDevice(part.text, lang);
          }
        } else {
          if (lang === "so" && !warned && !settings.current.useAi) {
            warned = true;
            flash(aiOk ? "This page is in Somali — choose the AI voice (⚙) to hear it in Somali." : "Somali is read best in Microsoft Edge (Somali voice).");
          }
          setState("playing");
          done = await speakDevice(part.text, lang);
        }
        if (run.current !== my) return;
        if (done) {
          cursor.current = { page: n, index: i + 1 };
          // a short breath between sentences, like a person reading (the AI voice has its own pause)
          if (!aiReady) await new Promise((r) => setTimeout(r, 220));
          if (run.current !== my) return;
        }
      }
      if (run.current !== my) return;
      if (cursor.current.page === n) cursor.current = { page: n + 1, index: 0 };
    }
  };

  const start = () => {
    const my = ++run.current;
    silence();
    setNotice(null);
    setState(settings.current.useAi ? "loading" : "playing");
    void keepAwake();
    void loop(my);
  };
  const play = () => {
    if (!pdf || (!deviceOk && !useAi)) return;
    unlockSpeech();
    // from the page on the screen, or (paused) from the same sentence
    if (state === "idle" || (cursor.current.page !== pageRef.current && state !== "paused")) cursor.current = { page: pageRef.current, index: 0 };
    start();
  };
  const pause = () => {
    run.current++;
    silence();
    setState("paused");
    releaseWake();
  };
  const halt = () => {
    run.current++;
    silence();
    setState("idle");
    setPos(null);
    speakingRef.current(null);
    releaseWake();
  };
  /** one sentence back / forward (back from the first sentence = the start of the page before) */
  const skip = (d: 1 | -1) => {
    unlockSpeech();
    const c = cursor.current;
    cursor.current = c.index + d < 0 ? { page: Math.max(1, c.page - 1), index: 0 } : { page: c.page, index: c.index + d };
    if (state === "playing" || state === "loading") start();
  };

  // the reader's handle: a tap on a line of a page reads from that line
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    control.current = {
      startAt: (n, x, y) => {
        if (!pdf) return;
        const my = ++run.current; // stops what is playing while the line is found
        silence();
        void pageSpeech(pdf, n)
          .then((sp) => (x == null || y == null ? 0 : sentenceAt(sp, x, y)))
          .catch(() => 0)
          .then((index) => {
            if (run.current !== my) return;
            cursor.current = { page: n, index };
            startRef.current();
          });
      },
    };
    return () => {
      control.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the handle reads the latest values through refs
  }, [pdf, control]);

  // A76: pressing Listen starts reading at once (from the page on the screen)
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStarted.current || !pdf || !numPages) return;
    autoStarted.current = true;
    cursor.current = { page: pageRef.current, index: 0 };
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the book is open
  }, [autoStart, pdf, numPages]);

  const restartIfPlaying = () => {
    if (state === "playing" || state === "loading") start();
  };
  // a new speed / voice applies at once (the sentence starts again)
  const changeRate = (r: number) => {
    setRate(r);
    settings.current = { ...settings.current, rate: r };
    store(useAi ? "laambad-tts-ai-rate" : "laambad-tts-rate", String(r));
    restartIfPlaying();
  };
  const changeVoice = (v: string) => {
    setVoice(v);
    settings.current = { ...settings.current, voice: v };
    store("laambad-tts-voice", v);
    restartIfPlaying();
  };
  const changeGender = (g: Gender) => {
    setGender(g);
    settings.current = { ...settings.current, gender: g };
    store("laambad-tts-gender", g);
    restartIfPlaying();
  };
  const changeLang = (l: "auto" | TtsLang) => {
    setLangChoice(l);
    langChoiceRef.current = l;
    store(langKey, l);
    restartIfPlaying();
  };
  const changeEngine = (e: Engine) => {
    setEngine(e);
    store("laambad-tts-engine", e);
    const ai = aiOk && e === "ai";
    let r = ai ? 0.9 : 0.75;
    try {
      r = Number(localStorage.getItem(ai ? "laambad-tts-ai-rate" : "laambad-tts-rate")) || r;
    } catch {
      /* private mode */
    }
    setRate(r);
    settings.current = { ...settings.current, useAi: ai, rate: r };
    restartIfPlaying();
  };

  const aiName = (g: Gender) => (aiVoices ? (aiVoices[g].so === aiVoices[g].en ? aiVoices[g].so : `${aiVoices[g].so} / ${aiVoices[g].en}`) : "");
  const busy = state === "playing" || state === "loading";
  const status =
    notice ??
    (pos
      ? pos.text
      : state === "idle"
        ? "Press ▶ or tap a line on the page — reading starts there."
        : state === "loading"
          ? "Getting the voice ready…"
          : "…");

  return (
    <div className="border-t bg-background px-3 py-2.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] sm:px-5">
      {!deviceOk && !aiOk ? (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm text-muted-foreground">This browser cannot read aloud. Try Chrome or the phone&apos;s main browser.</p>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-full" onClick={() => skip(-1)} disabled={!pdf || state === "idle"} aria-label="Previous sentence" title="Previous sentence">
              <SkipBack className="h-4 w-4" />
            </Button>
            {busy ? (
              <Button className="h-11 w-11 shrink-0 rounded-full" size="icon" onClick={pause} aria-label="Pause">
                {state === "loading" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Pause className="h-5 w-5" />}
              </Button>
            ) : (
              <Button className="h-11 w-11 shrink-0 rounded-full" size="icon" onClick={play} disabled={!pdf} aria-label={state === "paused" ? "Resume" : "Read aloud"}>
                <Play className="h-5 w-5" />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-full" onClick={() => skip(1)} disabled={!pdf || state === "idle"} aria-label="Next sentence" title="Next sentence">
              <SkipForward className="h-4 w-4" />
            </Button>

            {/* what is being read */}
            <div className="min-w-0 flex-1 px-1">
              <p className="line-clamp-2 text-[13px] leading-5 text-foreground/90">{status}</p>
              {pos ? (
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  Page {pos.page} · {pos.index + 1}/{pos.total}
                  {` · ${LANG_NAME[pos.lang]}`}
                </p>
              ) : null}
            </div>

            <Button
              variant="ghost"
              size="icon"
              className={cn("h-9 w-9 shrink-0 rounded-full", showSettings && "bg-muted")}
              onClick={() => setShowSettings((v) => !v)}
              aria-label="Voice and speed"
              title="Voice and speed"
              aria-expanded={showSettings}
            >
              <Settings2 className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-full" onClick={() => (halt(), onClose())} aria-label="Close" title="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>

          {showSettings ? (
            <div className="flex flex-wrap items-center gap-2 border-t pt-2">
              {aiOk ? (
                <select value={useAi ? "ai" : "device"} onChange={(e) => changeEngine(e.target.value as Engine)} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Voice type">
                  <option value="ai">AI voice (Somali · English)</option>
                  {deviceOk ? <option value="device">Device voice (English)</option> : null}
                </select>
              ) : null}
              <select value={langChoice} onChange={(e) => changeLang(e.target.value as "auto" | TtsLang)} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Book language">
                <option value="auto">Language: auto{bookLang ? ` (${LANG_NAME[bookLang]})` : ""}</option>
                <option value="so">Somali</option>
                <option value="en">English</option>
                <option value="ar">Arabic</option>
              </select>
              <select value={rate} onChange={(e) => changeRate(Number(e.target.value))} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Speed">
                {[0.75, 0.9, 1, 1.25, 1.5].map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
              {useAi ? (
                <select value={gender} onChange={(e) => changeGender(e.target.value as Gender)} className="h-9 max-w-[220px] rounded-md border bg-background px-2 text-sm" aria-label="Voice">
                  <option value="female">♀ {aiName("female")}</option>
                  <option value="male">♂ {aiName("male")}</option>
                </select>
              ) : (
                <select value={chosen ? voice : ""} onChange={(e) => changeVoice(e.target.value)} className="h-9 max-w-[220px] rounded-md border bg-background px-2 text-sm" aria-label="Voice">
                  <option value="">{current ? `Auto — ${voiceLabel(current)}` : "Best American voice (auto)"}</option>
                  {(["us", "gb"] as const).map((a) => {
                    const list = sortedVoices.filter((v) => accentOf(v) === a);
                    return list.length ? (
                      <optgroup key={a} label={a === "us" ? "American English" : "British English"}>
                        {list.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {voiceScore(v) >= 80 ? "★ " : ""}
                            {voiceLabel(v)}
                          </option>
                        ))}
                      </optgroup>
                    ) : null;
                  })}
                </select>
              )}
              <Button variant="outline" size="sm" className="h-9" onClick={halt} disabled={state === "idle"}>
                <Square className="h-3.5 w-3.5" /> Stop
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
