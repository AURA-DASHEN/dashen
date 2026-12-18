import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Brush,
  Check,
  Download,
  FilePlus2,
  FileText,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Upload,
  Wand2,
} from "lucide-react";
import { getAccentInk } from "../constants";
import type { ChatAttachment, ThemeTokens } from "../types";
import {
  createStyledPdfBytes,
  downloadBytes,
  downloadDataUrl,
  draftPdfWithBlaze,
  editExistingPdfBytes,
  editPhotoWithBlaze,
  fileToChatAttachment,
  generateStudioArtwork,
  inspectPdfBytes,
  streamBlaze,
  uid,
  uint8ArrayToDataUrl,
  type InspectedPdfMeta,
  type PdfSectionDraft,
} from "../utils";
import { BentoSurface } from "./BentoKit";
import { triggerSparkFromEvent } from "./SparkBurstCanvas";

export type StudioMode = "image" | "pdf";

interface DrawStroke {
  color: string;
  size: number;
  points: Array<{ x: number; y: number }>;
}

const IMAGE_STYLES = [
  "Photorealistic",
  "Cinematic Artwork",
  "Digital Illustration",
  "Anime / Illustrated",
  "Dark Bento Editorial",
  "Neon Cyber HUD",
  "Minimal Swiss Poster",
  "Geometric Emblem",
  "Strategic Blueprint",
];

const ASPECT_RATIOS: Array<"1:1" | "16:9" | "9:16" | "4:3" | "3:4"> = [
  "1:1",
  "16:9",
  "9:16",
  "4:3",
  "3:4",
];

const SWATCHES = ["#FFB020", "#FF3B30", "#00AAFF", "#22CC77", "#FFFFFF", "#05070E"];

export function MediaStudioPane({
  T,
  isDesktop,
  initialMode = "image",
  incomingAttachment,
  onClearIncoming,
  onSendAttachmentToChat,
  proReceiptToken,
  isPro,
  showToast,
}: {
  T: ThemeTokens;
  isDesktop: boolean;
  initialMode?: StudioMode;
  incomingAttachment?: ChatAttachment | null;
  onClearIncoming?: () => void;
  onSendAttachmentToChat: (att: ChatAttachment, prompt?: string) => void;
  proReceiptToken?: string;
  isPro?: boolean;
  showToast: (msg: string) => void;
}) {
  const accentInk = getAccentInk(T);
  const [mode, setMode] = useState<StudioMode>(initialMode);

  // ── IMAGE STUDIO STATE ──
  const [imgPrompt, setImgPrompt] = useState("");
  const [imgStyle, setImgStyle] = useState(IMAGE_STYLES[0]);
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "16:9" | "9:16" | "4:3" | "3:4">("1:1");
  const [imgBusy, setImgBusy] = useState(false);
  const [imgTitle, setImgTitle] = useState("Blaze Canvas");
  const [imgSummary, setImgSummary] = useState("");
  const [baseImageUrl, setBaseImageUrl] = useState<string | null>(null);
  const [generatedSvg, setGeneratedSvg] = useState<string | null>(null);

  // Canvas adjustments & overlays
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [blurPx, setBlurPx] = useState(0);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [overlayCaption, setOverlayCaption] = useState("");
  const [overlayPos, setOverlayPos] = useState<"top" | "center" | "bottom">("bottom");
  const [overlayColor, setOverlayColor] = useState("#FFFFFF");
  const [overlaySize, setOverlaySize] = useState(34);

  // Freehand draw
  const [drawEnabled, setDrawEnabled] = useState(false);
  const [brushColor, setBrushColor] = useState("#FFB020");
  const [brushSize, setBrushSize] = useState(6);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const drawingRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  // ── PDF STUDIO STATE ──
  const [pdfSubMode, setPdfSubMode] = useState<"create" | "edit">("create");
  const [pdfPrompt, setPdfPrompt] = useState("");
  const [pdfTitle, setPdfTitle] = useState("Execution Blueprint");
  const [pdfSubtitle, setPdfSubtitle] = useState("Crafted in Blaze Studio");
  const [pdfAuthor, setPdfAuthor] = useState("Blaze by Aura");
  const [pdfSections, setPdfSections] = useState<PdfSectionDraft[]>([
    {
      id: "sec-1",
      heading: "Core Objective",
      body: "Define the target, strip away noise, and lock in the daily execution sequence.",
      bullets: ["Ship one measurable outcome before noon", "Audit progress every evening"],
    },
  ]);
  const [pdfEmbedCurrentImg, setPdfEmbedCurrentImg] = useState(false);
  const [pdfExtraImgUrl, setPdfExtraImgUrl] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  // Existing PDF Editor state
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfFileName, setPdfFileName] = useState("document.pdf");
  const [pdfMeta, setPdfMeta] = useState<InspectedPdfMeta | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [watermarkText, setWatermarkText] = useState("");
  const [pdfOverlayText, setPdfOverlayText] = useState("");
  const [pdfOverlayPage, setPdfOverlayPage] = useState(0); // 0 = All
  const [pdfOverlayPos, setPdfOverlayPos] = useState<"top" | "center" | "bottom">("top");
  const [pdfOverlayColor, setPdfOverlayColor] = useState("#FF5500");
  const [pdfOverlaySize, setPdfOverlaySize] = useState(13);
  const [appendHeading, setAppendHeading] = useState("");
  const [appendBody, setAppendBody] = useState("");
  const [embedImgOnPdf, setEmbedImgOnPdf] = useState(false);
  const [embedImgPage, setEmbedImgPage] = useState(1);
  const [deletePages, setDeletePages] = useState<number[]>([]);
  const [pdfQuestion, setPdfQuestion] = useState("");
  const [pdfAnswer, setPdfAnswer] = useState("");
  const [pdfAskBusy, setPdfAskBusy] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const pdfImgInputRef = useRef<HTMLInputElement | null>(null);

  const resetAdjustments = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setBlurPx(0);
    setRotationDeg(0);
    setFlipX(false);
    setFlipY(false);
    setOverlayCaption("");
    setStrokes([]);
  };

  // Load incoming attachment from Chat if user clicked "Edit in Studio"
  useEffect(() => {
    if (!incomingAttachment) return;
    if (incomingAttachment.kind === "image" && incomingAttachment.dataUrl) {
      setMode("image");
      setBaseImageUrl(incomingAttachment.dataUrl);
      setGeneratedSvg(null);
      setImgTitle(incomingAttachment.name || "Chat Image");
      setImgSummary("Loaded from Chat");
      resetAdjustments();
    } else if (incomingAttachment.kind === "pdf" && incomingAttachment.dataUrl) {
      setMode("pdf");
      setPdfSubMode("edit");
      void loadPdfFromDataUrl(incomingAttachment.dataUrl, incomingAttachment.name || "document.pdf");
    }
    onClearIncoming?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingAttachment?.id]);

  // Clean up preview blob URL
  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const setPreviewFromBytes = (bytes: Uint8Array) => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    setPdfPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  };

  const loadPdfFromDataUrl = async (dataUrl: string, fileName: string) => {
    try {
      const idx = dataUrl.indexOf(",");
      const b64 = idx === -1 ? dataUrl : dataUrl.slice(idx + 1);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const meta = await inspectPdfBytes(bytes);
      setPdfBytes(bytes);
      setPdfFileName(fileName);
      setPdfMeta(meta);
      setEditTitle(meta.title || fileName.replace(/\.pdf$/i, ""));
      setEditAuthor(meta.author || "");
      setDeletePages([]);
      setPdfAnswer("");
      setPreviewFromBytes(bytes);
    } catch {
      showToast("Could not read PDF file. Make sure it is a valid .pdf.");
    }
  };

  // Render HTML5 Canvas whenever image or edit controls change
  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = loadedImgRef.current;
    const rotRad = (rotationDeg * Math.PI) / 180;
    const swapped = Math.abs(rotationDeg % 180) === 90;

    let baseW = 900;
    let baseH = 900;
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const maxSide = 960;
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      baseW = Math.max(320, Math.round(img.naturalWidth * scale));
      baseH = Math.max(320, Math.round(img.naturalHeight * scale));
    }

    const outW = swapped ? baseH : baseW;
    const outH = swapped ? baseW : baseH;
    if (canvas.width !== outW || canvas.height !== outH) {
      canvas.width = outW;
      canvas.height = outH;
    }

    ctx.clearRect(0, 0, outW, outH);

    // Background if no image loaded
    if (!img) {
      const grad = ctx.createLinearGradient(0, 0, outW, outH);
      grad.addColorStop(0, "#090B1A");
      grad.addColorStop(1, "#180A14");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outW, outH);
    } else {
      ctx.save();
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) blur(${blurPx}px)`;
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate(rotRad);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(img, -baseW / 2, -baseH / 2, baseW, baseH);
      ctx.restore();
    }

    // Freehand strokes (stored in normalized 0..1 coordinates)
    for (const st of strokes) {
      if (st.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(st.points[0].x * outW, st.points[0].y * outH);
      for (let i = 1; i < st.points.length; i++) {
        ctx.lineTo(st.points[i].x * outW, st.points[i].y * outH);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Caption overlay
    if (overlayCaption.trim()) {
      ctx.save();
      const fontPx = Math.max(16, Math.round((overlaySize * outW) / 800));
      ctx.font = `800 ${fontPx}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const y =
        overlayPos === "top"
          ? fontPx * 1.4
          : overlayPos === "center"
          ? outH / 2
          : outH - fontPx * 1.4;
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = overlayColor;
      ctx.fillText(overlayCaption.trim(), outW / 2, y, outW - 48);
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!baseImageUrl) {
      loadedImgRef.current = null;
      redrawCanvas();
      return;
    }
    const img = new Image();
    img.onload = () => {
      loadedImgRef.current = img;
      redrawCanvas();
    };
    img.src = baseImageUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseImageUrl]);

  useEffect(() => {
    redrawCanvas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    brightness,
    contrast,
    saturation,
    blurPx,
    rotationDeg,
    flipX,
    flipY,
    overlayCaption,
    overlayPos,
    overlayColor,
    overlaySize,
    strokes,
  ]);

  const exportCanvasPng = (): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return baseImageUrl;
    return canvas.toDataURL("image/png");
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawEnabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    setStrokes((prev) => [...prev, { color: brushColor, size: brushSize, points: [pt] }]);
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawEnabled || !drawingRef.current) return;
    const pt = getCanvasPoint(e);
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const last = copy[copy.length - 1];
      copy[copy.length - 1] = { ...last, points: [...last.points, pt] };
      return copy;
    });
  };

  const onCanvasPointerUp = () => {
    drawingRef.current = false;
  };

  const handleGenerateArtwork = async (withBaseImage: boolean) => {
    if (!imgPrompt.trim() || imgBusy) return;
    setImgBusy(true);
    try {
      const currentCanvasUrl = withBaseImage ? exportCanvasPng() : null;
      const res = await generateStudioArtwork({
        prompt: imgPrompt.trim(),
        aspectRatio,
        style: imgStyle,
        baseImage: currentCanvasUrl
          ? { mimeType: "image/png", dataUrl: currentCanvasUrl, name: imgTitle }
          : null,
        proReceiptToken,
      });
      setBaseImageUrl(res.pngDataUrl);
      setGeneratedSvg(res.svg || null);
      setImgTitle(res.title);
      setImgSummary(res.summary);
      resetAdjustments();
      showToast(withBaseImage ? "Remixed image ready" : "Image created");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not generate image.");
    } finally {
      setImgBusy(false);
    }
  };

  const handleSmartPhotoEdit = async () => {
    const currentCanvasUrl = exportCanvasPng();
    if (!imgPrompt.trim() || !currentCanvasUrl || imgBusy) return;
    setImgBusy(true);
    try {
      const res = await editPhotoWithBlaze({
        prompt: imgPrompt.trim(),
        baseImage: { mimeType: "image/png", dataUrl: currentCanvasUrl, name: imgTitle },
        proReceiptToken,
      });
      setBaseImageUrl(res.pngDataUrl);
      setGeneratedSvg(null);
      setImgSummary(res.summary);
      resetAdjustments();
      showToast("Smart photo edit applied");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not edit photo.");
    } finally {
      setImgBusy(false);
    }
  };

  const handleUploadImage = async (file: File) => {
    try {
      const att = await fileToChatAttachment(file);
      if (att.kind !== "image") {
        showToast("Choose a PNG, JPG, WEBP, or GIF image.");
        return;
      }
      setBaseImageUrl(att.dataUrl);
      setGeneratedSvg(null);
      setImgTitle(att.name.replace(/\.[^.]+$/, ""));
      setImgSummary(`${Math.round((att.sizeBytes || 0) / 1024)} KB image loaded`);
      resetAdjustments();
      showToast("Image loaded into Editor");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load image.");
    }
  };

  const handleSendCurrentImageToChat = () => {
    const png = exportCanvasPng();
    if (!png) {
      showToast("Create or upload an image first.");
      return;
    }
    const att: ChatAttachment = {
      id: uid(),
      kind: "image",
      name: `${imgTitle.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 32) || "studio-image"}.png`,
      mimeType: "image/png",
      dataUrl: png,
    };
    onSendAttachmentToChat(att, imgPrompt.trim() || "Analyze this image and give your take.");
  };

  // ── PDF HANDLERS ──
  const handleDraftPdfWithBlaze = async () => {
    if ((!pdfPrompt.trim() && !pdfBytes) || pdfBusy) return;
    setPdfBusy(true);
    try {
      const attList: ChatAttachment[] = [];
      if (pdfBytes && pdfBytes.byteLength < 9 * 1024 * 1024) {
        attList.push({
          id: uid(),
          kind: "pdf",
          name: pdfFileName,
          mimeType: "application/pdf",
          dataUrl: uint8ArrayToDataUrl(pdfBytes, "application/pdf"),
        });
      }
      const drafted = await draftPdfWithBlaze({
        prompt: pdfPrompt.trim(),
        attachments: attList,
        proReceiptToken,
      });
      setPdfTitle(drafted.title);
      setPdfSubtitle(drafted.subtitle);
      setPdfSections(drafted.sections.length > 0 ? drafted.sections : pdfSections);
      showToast("Blaze drafted PDF structure");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not draft PDF.");
    } finally {
      setPdfBusy(false);
    }
  };

  const buildCreatedPdfBytes = async (): Promise<Uint8Array> => {
    const studioPng = pdfEmbedCurrentImg ? exportCanvasPng() : null;
    return createStyledPdfBytes({
      title: pdfTitle,
      subtitle: pdfSubtitle,
      author: pdfAuthor,
      sections: pdfSections,
      embeddedImageDataUrl: pdfExtraImgUrl || studioPng,
      accentHex: T.p,
    });
  };

  const handleDownloadCreatedPdf = async (e: React.MouseEvent<HTMLElement>) => {
    setPdfBusy(true);
    try {
      const bytes = await buildCreatedPdfBytes();
      const slug = pdfTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "blaze-document";
      downloadBytes(bytes, `${slug}.pdf`, "application/pdf");
      triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 18 });
      showToast("PDF downloaded");
    } catch {
      showToast("Could not generate PDF.");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleOpenCreatedInEditor = async () => {
    setPdfBusy(true);
    try {
      const bytes = await buildCreatedPdfBytes();
      const meta = await inspectPdfBytes(bytes);
      const slug = pdfTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "blaze-document";
      setPdfBytes(bytes);
      setPdfFileName(`${slug}.pdf`);
      setPdfMeta(meta);
      setEditTitle(meta.title || pdfTitle);
      setEditAuthor(meta.author || pdfAuthor);
      setDeletePages([]);
      setPreviewFromBytes(bytes);
      setPdfSubMode("edit");
      showToast("Opened in PDF Editor");
    } catch {
      showToast("Could not open PDF in Editor.");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleUploadPdfFile = async (file: File) => {
    try {
      const att = await fileToChatAttachment(file);
      if (att.kind !== "pdf") {
        showToast("Select a .pdf document.");
        return;
      }
      await loadPdfFromDataUrl(att.dataUrl, att.name);
      setPdfSubMode("edit");
      showToast(`Loaded ${att.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not read PDF.");
    }
  };

  const applyPdfEdits = async (downloadAfter: boolean, e?: React.MouseEvent<HTMLElement>) => {
    if (!pdfBytes) return;
    setPdfBusy(true);
    try {
      const studioPng = embedImgOnPdf ? pdfExtraImgUrl || exportCanvasPng() : null;
      const updated = await editExistingPdfBytes({
        sourceBytes: pdfBytes,
        title: editTitle,
        author: editAuthor,
        watermarkText,
        overlayText: pdfOverlayText,
        overlayPageNumber: pdfOverlayPage,
        overlayPosition: pdfOverlayPos,
        overlayColorHex: pdfOverlayColor,
        overlayFontSize: pdfOverlaySize,
        deletePagesZeroBased: deletePages,
        appendPageHeading: appendHeading,
        appendPageBody: appendBody,
        embedImageDataUrl: studioPng,
        embedImagePageNumber: embedImgPage,
        accentHex: T.p,
      });
      const meta = await inspectPdfBytes(updated);
      setPdfBytes(updated);
      setPdfMeta(meta);
      setDeletePages([]);
      setWatermarkText("");
      setPdfOverlayText("");
      setAppendHeading("");
      setAppendBody("");
      setEmbedImgOnPdf(false);
      setPreviewFromBytes(updated);

      if (downloadAfter) {
        const outName = pdfFileName.replace(/\.pdf$/i, "") + "-edited.pdf";
        downloadBytes(updated, outName, "application/pdf");
        if (e) triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 20 });
        showToast("Saved & downloaded edited PDF");
      } else {
        showToast("PDF edits applied to preview");
      }
    } catch {
      showToast("Could not edit this PDF. Some encrypted PDFs restrict modification.");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleAskBlazeAboutPdf = async (presetQ?: string) => {
    const q = (presetQ || pdfQuestion).trim();
    if (!pdfBytes || !q || pdfAskBusy) return;
    setPdfAskBusy(true);
    setPdfAnswer("");
    try {
      const att: ChatAttachment = {
        id: uid(),
        kind: "pdf",
        name: pdfFileName,
        mimeType: "application/pdf",
        dataUrl: uint8ArrayToDataUrl(pdfBytes, "application/pdf"),
        sizeBytes: pdfBytes.byteLength,
      };
      const reply = await streamBlaze(
        null,
        [{ role: "user", content: q, attachments: [att] }],
        "en",
        (partial) => setPdfAnswer(partial),
        { mode: "coach", isPro, proReceiptToken }
      );
      setPdfAnswer(reply);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not analyze PDF.");
    } finally {
      setPdfAskBusy(false);
    }
  };

  const activeCanvasImage = useMemo(() => Boolean(baseImageUrl || strokes.length > 0 || overlayCaption.trim()), [baseImageUrl, strokes.length, overlayCaption]);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: isDesktop ? "22px 26px 36px" : "14px 12px 28px" }}>
      <div style={{ maxWidth: 1080, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Header Bento Banner */}
        <BentoSurface T={T} spotlight hud style={{ padding: isDesktop ? "18px 22px" : "14px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Layers size={18} style={{ color: T.p }} />
                <span className="font-display" style={{ fontSize: 18, fontWeight: 800, color: T.white }}>
                  Media &amp; PDF Studio
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: T.gray, marginTop: 3 }}>
                Create &amp; edit images, analyze uploaded visuals or PDFs, and build or modify real PDF files.
              </div>
            </div>

            <div
              style={{
                display: "inline-flex",
                background: T.surface,
                border: `1px solid ${T.border}`,
                borderRadius: 11,
                padding: 4,
                gap: 4,
              }}
            >
              {[
                { id: "image" as const, label: "Image Studio", icon: <ImageIcon size={14} /> },
                { id: "pdf" as const, label: "PDF Studio", icon: <FileText size={14} /> },
              ].map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setMode(item.id)}
                    style={{
                      position: "relative",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      padding: "8px 14px",
                      borderRadius: 8,
                      border: "none",
                      background: "transparent",
                      color: active ? accentInk : T.gray,
                      fontWeight: active ? 800 : 600,
                      fontSize: 12.5,
                    }}
                  >
                    {active && (
                      <motion.div
                        layoutId="studio-mode-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 30 }}
                        style={{
                          position: "absolute",
                          inset: 0,
                          borderRadius: 8,
                          background: T.p,
                          zIndex: 0,
                        }}
                      />
                    )}
                    <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: 6 }}>
                      {item.icon}
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </BentoSurface>

        <AnimatePresence mode="wait">
          {mode === "image" ? (
            <motion.div
              key="studio-image"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              style={{
                display: "grid",
                gridTemplateColumns: isDesktop ? "1.15fr 0.85fr" : "1fr",
                gap: 16,
                alignItems: "start",
              }}
            >
              {/* Left: Canvas Preview & Direct Markup */}
              <BentoSurface T={T} accentBorder={activeCanvasImage} style={{ padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
                  <div>
                    <div className="font-display" style={{ fontSize: 14, fontWeight: 800, color: T.white }}>
                      {imgTitle}
                    </div>
                    <div style={{ fontSize: 11.5, color: T.dim }}>
                      {imgSummary || "Upload an image, draw freehand, or generate vector-to-PNG artwork"}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      ref={imgInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadImage(f);
                        e.target.value = "";
                      }}
                    />
                    <button
                      onClick={() => imgInputRef.current?.click()}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "7px 11px",
                        borderRadius: 8,
                        background: T.surface,
                        border: `1px solid ${T.border}`,
                        color: T.white,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      <Upload size={13} style={{ color: T.p }} /> Upload Image
                    </button>
                    {baseImageUrl && (
                      <button
                        onClick={() => {
                          setBaseImageUrl(null);
                          setGeneratedSvg(null);
                          setImgTitle("Blank Canvas");
                          setImgSummary("");
                          resetAdjustments();
                        }}
                        title="Clear canvas"
                        style={{
                          padding: "7px 9px",
                          borderRadius: 8,
                          background: T.surface,
                          border: `1px solid ${T.border}`,
                          color: T.dim,
                          display: "inline-flex",
                          alignItems: "center",
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    position: "relative",
                    borderRadius: 12,
                    border: `1px solid ${drawEnabled ? T.p : T.border}`,
                    background: "#050711",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: isDesktop ? 380 : 280,
                    maxHeight: 520,
                    overflow: "hidden",
                  }}
                >
                  <canvas
                    ref={canvasRef}
                    onPointerDown={onCanvasPointerDown}
                    onPointerMove={onCanvasPointerMove}
                    onPointerUp={onCanvasPointerUp}
                    onPointerLeave={onCanvasPointerUp}
                    style={{
                      maxWidth: "100%",
                      maxHeight: 500,
                      objectFit: "contain",
                      cursor: drawEnabled ? "crosshair" : "default",
                      touchAction: drawEnabled ? "none" : "auto",
                    }}
                  />
                  {!activeCanvasImage && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 10,
                        pointerEvents: "none",
                        padding: 20,
                        textAlign: "center",
                      }}
                    >
                      <ImageIcon size={34} style={{ color: T.p, opacity: 0.7 }} />
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: T.white }}>
                        Describe an artwork on the right or upload any image
                      </div>
                      <div style={{ fontSize: 11.5, color: T.dim, maxWidth: 320 }}>
                        Adjust colors, rotate, crop/flip, sketch with brush, stamp text, or send straight to Chat &amp; PDF Studio.
                      </div>
                    </div>
                  )}
                </div>

                {/* Export / Hand-off Bar */}
                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={(e) => {
                      const png = exportCanvasPng();
                      if (!png) return;
                      const slug = imgTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36) || "blaze-image";
                      downloadDataUrl(png, `${slug}.png`);
                      triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 16 });
                      showToast("Downloaded PNG");
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "9px 14px",
                      borderRadius: 9,
                      border: "none",
                      background: T.p,
                      color: accentInk,
                      fontWeight: 800,
                      fontSize: 12.5,
                    }}
                  >
                    <Download size={14} /> Download PNG
                  </motion.button>

                  {generatedSvg && (
                    <button
                      onClick={() => {
                        const blob = new Blob([generatedSvg], { type: "image/svg+xml;charset=utf-8" });
                        const url = URL.createObjectURL(blob);
                        downloadDataUrl(url, `${imgTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36) || "blaze-art"}.svg`);
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                        showToast("Downloaded SVG vector");
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "9px 13px",
                        borderRadius: 9,
                        background: T.surface,
                        border: `1px solid ${T.border}`,
                        color: T.white,
                        fontWeight: 700,
                        fontSize: 12,
                      }}
                    >
                      <Download size={13} style={{ color: T.p }} /> SVG
                    </button>
                  )}

                  <button
                    onClick={handleSendCurrentImageToChat}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "9px 13px",
                      borderRadius: 9,
                      background: T.surface,
                      border: `1px solid ${T.border}`,
                      color: T.white,
                      fontWeight: 700,
                      fontSize: 12,
                    }}
                  >
                    <MessageSquare size={13} style={{ color: T.p }} /> Ask Blaze
                  </button>

                  <button
                    onClick={() => {
                      const png = exportCanvasPng();
                      if (png) {
                        setPdfExtraImgUrl(png);
                        setPdfEmbedCurrentImg(true);
                        setEmbedImgOnPdf(true);
                        setMode("pdf");
                        showToast("Image queued for PDF Studio");
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "9px 13px",
                      borderRadius: 9,
                      background: T.surface,
                      border: `1px solid ${T.border}`,
                      color: T.gray,
                      fontWeight: 700,
                      fontSize: 12,
                    }}
                  >
                    <FilePlus2 size={13} style={{ color: T.p }} /> Use in PDF
                  </button>
                </div>
              </BentoSurface>

              {/* Right: Prompt Compose + Canvas Edit Controls */}
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <BentoSurface T={T} spotlight style={{ padding: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
                    <Wand2 size={15} style={{ color: T.p }} />
                    <span className="font-display" style={{ fontSize: 13.5, fontWeight: 800, color: T.white }}>
                      Create or Remix Artwork
                    </span>
                  </div>
                  <textarea
                    value={imgPrompt}
                    onChange={(e) => setImgPrompt(e.target.value)}
                    placeholder="Describe any real image to create (e.g. 'medieval stone castle at sunset') or describe an edit for your uploaded photo…"
                    rows={3}
                    style={{
                      width: "100%",
                      background: T.surface,
                      border: `1px solid ${T.border}`,
                      borderRadius: 10,
                      color: T.white,
                      padding: "10px 12px",
                      fontSize: 13,
                      resize: "vertical",
                      outline: "none",
                      marginBottom: 10,
                    }}
                  />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                    <select
                      value={imgStyle}
                      onChange={(e) => setImgStyle(e.target.value)}
                      style={{
                        background: T.surface,
                        border: `1px solid ${T.border}`,
                        borderRadius: 8,
                        padding: "8px 10px",
                        color: T.white,
                        fontSize: 12,
                      }}
                    >
                      {IMAGE_STYLES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                      style={{
                        background: T.surface,
                        border: `1px solid ${T.border}`,
                        borderRadius: 8,
                        padding: "8px 10px",
                        color: T.white,
                        fontSize: 12,
                      }}
                    >
                      {ASPECT_RATIOS.map((r) => (
                        <option key={r} value={r}>
                          Ratio {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      disabled={imgBusy || !imgPrompt.trim()}
                      onClick={() => void handleGenerateArtwork(false)}
                      style={{
                        flex: 1,
                        minWidth: 120,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        padding: "10px 12px",
                        borderRadius: 9,
                        border: "none",
                        background: T.p,
                        color: accentInk,
                        fontWeight: 800,
                        fontSize: 12.5,
                        opacity: imgBusy || !imgPrompt.trim() ? 0.55 : 1,
                      }}
                    >
                      <Sparkles size={14} />
                      {imgBusy ? "Working…" : "Create Image"}
                    </button>
                    {baseImageUrl && (
                      <button
                        disabled={imgBusy || !imgPrompt.trim()}
                        onClick={() => void handleSmartPhotoEdit()}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "10px 12px",
                          borderRadius: 9,
                          background: `${T.p}1D`,
                          border: `1px solid ${T.p}`,
                          color: T.p,
                          fontWeight: 800,
                          fontSize: 12,
                          opacity: imgBusy || !imgPrompt.trim() ? 0.55 : 1,
                        }}
                      >
                        <Wand2 size={13} /> Smart Edit
                      </button>
                    )}
                    {baseImageUrl && (
                      <button
                        disabled={imgBusy || !imgPrompt.trim()}
                        onClick={() => void handleGenerateArtwork(true)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "10px 12px",
                          borderRadius: 9,
                          background: T.surface,
                          border: `1px solid ${T.border}`,
                          color: T.white,
                          fontWeight: 700,
                          fontSize: 12,
                          opacity: imgBusy || !imgPrompt.trim() ? 0.55 : 1,
                        }}
                      >
                        Remix Vector
                      </button>
                    )}
                  </div>
                </BentoSurface>

                {/* Canvas Adjustments, Transform, Draw & Text */}
                <BentoSurface T={T} style={{ padding: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 800, color: T.white }}>
                      <Sliders size={14} style={{ color: T.p }} /> Edit Controls
                    </span>
                    <button
                      onClick={resetAdjustments}
                      style={{ background: "none", border: "none", color: T.dim, fontSize: 11.5, display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      <RotateCcw size={12} /> Reset
                    </button>
                  </div>

                  {/* Rotate / Flip */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 12 }}>
                    <button
                      onClick={() => setRotationDeg((d) => (d - 90 + 360) % 360)}
                      style={{ padding: "8px 6px", borderRadius: 8, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 11.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}
                    >
                      <RotateCcw size={12} /> -90°
                    </button>
                    <button
                      onClick={() => setRotationDeg((d) => (d + 90) % 360)}
                      style={{ padding: "8px 6px", borderRadius: 8, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 11.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}
                    >
                      <RotateCw size={12} /> +90°
                    </button>
                    <button
                      onClick={() => setFlipX((v) => !v)}
                      style={{ padding: "8px 6px", borderRadius: 8, background: flipX ? `${T.p}22` : T.surface, border: `1px solid ${flipX ? T.p : T.border}`, color: flipX ? T.p : T.white, fontSize: 11.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}
                    >
                      <FlipHorizontal2 size={12} /> Flip X
                    </button>
                    <button
                      onClick={() => setFlipY((v) => !v)}
                      style={{ padding: "8px 6px", borderRadius: 8, background: flipY ? `${T.p}22` : T.surface, border: `1px solid ${flipY ? T.p : T.border}`, color: flipY ? T.p : T.white, fontSize: 11.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}
                    >
                      <FlipVertical2 size={12} /> Flip Y
                    </button>
                  </div>

                  {/* Sliders */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
                    {[
                      { label: "Brightness", val: brightness, min: 50, max: 160, set: setBrightness, unit: "%" },
                      { label: "Contrast", val: contrast, min: 50, max: 170, set: setContrast, unit: "%" },
                      { label: "Saturation", val: saturation, min: 0, max: 200, set: setSaturation, unit: "%" },
                      { label: "Blur", val: blurPx, min: 0, max: 8, set: setBlurPx, unit: "px" },
                    ].map((s) => (
                      <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ width: 76, fontSize: 11.5, color: T.gray }}>{s.label}</span>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          value={s.val}
                          onChange={(e) => s.set(Number(e.target.value))}
                          style={{ flex: 1, accentColor: T.p }}
                        />
                        <span className="font-mono-num" style={{ width: 42, textAlign: "right", fontSize: 11, color: T.dim }}>
                          {s.val}
                          {s.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Draw Brush */}
                  <div style={{ paddingTop: 10, borderTop: `1px solid ${T.border}`, marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <button
                        onClick={() => setDrawEnabled((v) => !v)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "6px 11px",
                          borderRadius: 8,
                          background: drawEnabled ? T.p : T.surface,
                          border: `1px solid ${drawEnabled ? T.p : T.border}`,
                          color: drawEnabled ? accentInk : T.white,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        <Brush size={13} /> {drawEnabled ? "Drawing Active" : "Draw on Image"}
                      </button>
                      {strokes.length > 0 && (
                        <button
                          onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                          style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", color: T.gray, fontSize: 11.5 }}
                        >
                          <Undo2 size={12} /> Undo
                        </button>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      {SWATCHES.map((sw) => (
                        <button
                          key={sw}
                          onClick={() => setBrushColor(sw)}
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: "50%",
                            background: sw,
                            border: brushColor === sw ? "2px solid #fff" : "1px solid rgba(255,255,255,0.25)",
                          }}
                        />
                      ))}
                      <input
                        type="range"
                        min={2}
                        max={22}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        style={{ flex: 1, minWidth: 70, accentColor: T.p }}
                      />
                    </div>
                  </div>

                  {/* Text Stamp */}
                  <div style={{ paddingTop: 10, borderTop: `1px solid ${T.border}` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 7, fontSize: 12, fontWeight: 700, color: T.white }}>
                      <TypeIcon size={13} style={{ color: T.p }} /> Text Overlay
                    </div>
                    <input
                      value={overlayCaption}
                      onChange={(e) => setOverlayCaption(e.target.value)}
                      placeholder="Add bold caption onto image…"
                      style={{
                        width: "100%",
                        background: T.surface,
                        border: `1px solid ${T.border}`,
                        borderRadius: 8,
                        padding: "8px 10px",
                        color: T.white,
                        fontSize: 12.5,
                        marginBottom: 8,
                      }}
                    />
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <select
                        value={overlayPos}
                        onChange={(e) => setOverlayPos(e.target.value as typeof overlayPos)}
                        style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 7, padding: "6px 8px", color: T.white, fontSize: 11.5 }}
                      >
                        <option value="top">Top</option>
                        <option value="center">Center</option>
                        <option value="bottom">Bottom</option>
                      </select>
                      <input
                        type="color"
                        value={overlayColor}
                        onChange={(e) => setOverlayColor(e.target.value)}
                        style={{ width: 32, height: 28, borderRadius: 6, border: `1px solid ${T.border}`, background: T.surface, padding: 2 }}
                      />
                      <input
                        type="range"
                        min={18}
                        max={68}
                        value={overlaySize}
                        onChange={(e) => setOverlaySize(Number(e.target.value))}
                        style={{ flex: 1, accentColor: T.p }}
                      />
                    </div>
                  </div>
                </BentoSurface>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="studio-pdf"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              {/* Sub-mode Toggle */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <div style={{ display: "inline-flex", background: T.surface, border: `1px solid ${T.border}`, borderRadius: 10, padding: 3, gap: 4 }}>
                  {[
                    { id: "create" as const, label: "Create New PDF" },
                    { id: "edit" as const, label: "Upload & Edit PDF" },
                  ].map((item) => {
                    const active = pdfSubMode === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setPdfSubMode(item.id)}
                        style={{
                          position: "relative",
                          padding: "7px 14px",
                          borderRadius: 7,
                          border: "none",
                          background: "transparent",
                          color: active ? T.white : T.gray,
                          fontWeight: active ? 800 : 600,
                          fontSize: 12.5,
                        }}
                      >
                        {active && (
                          <motion.div
                            layoutId="pdf-submode-pill"
                            transition={{ type: "spring", stiffness: 420, damping: 30 }}
                            style={{ position: "absolute", inset: 0, borderRadius: 7, background: `${T.p}24`, border: `1px solid ${T.p}55`, zIndex: 0 }}
                          />
                        )}
                        <span style={{ position: "relative", zIndex: 1 }}>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadPdfFile(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    onClick={() => pdfInputRef.current?.click()}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      padding: "8px 14px",
                      borderRadius: 9,
                      background: T.surface,
                      border: `1px solid ${T.p}66`,
                      color: T.white,
                      fontWeight: 700,
                      fontSize: 12.5,
                    }}
                  >
                    <Upload size={14} style={{ color: T.p }} /> Upload PDF File
                  </button>
                </div>
              </div>

              {pdfSubMode === "create" ? (
                <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1.1fr 0.9fr" : "1fr", gap: 16, alignItems: "start" }}>
                  {/* Left: Document Builder */}
                  <BentoSurface T={T} accentBorder style={{ padding: 18 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
                      <span className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white }}>
                        PDF Document Builder
                      </span>
                      <button
                        onClick={() =>
                          setPdfSections((prev) => [
                            ...prev,
                            { id: uid(), heading: `Section ${prev.length + 1}`, body: "", bullets: [] },
                          ])
                        }
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "6px 10px",
                          borderRadius: 8,
                          background: `${T.p}20`,
                          border: `1px solid ${T.p}55`,
                          color: T.p,
                          fontSize: 11.5,
                          fontWeight: 700,
                        }}
                      >
                        <Plus size={12} /> Add Section
                      </button>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                      <input
                        value={pdfTitle}
                        onChange={(e) => setPdfTitle(e.target.value)}
                        placeholder="Document Title"
                        style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "9px 11px", color: T.white, fontSize: 13, fontWeight: 700 }}
                      />
                      <input
                        value={pdfAuthor}
                        onChange={(e) => setPdfAuthor(e.target.value)}
                        placeholder="Author"
                        style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "9px 11px", color: T.white, fontSize: 12.5 }}
                      />
                    </div>
                    <input
                      value={pdfSubtitle}
                      onChange={(e) => setPdfSubtitle(e.target.value)}
                      placeholder="Subtitle or brief context"
                      style={{ width: "100%", background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "8px 11px", color: T.gray, fontSize: 12.5, marginBottom: 12 }}
                    />

                    {/* Optional image embed in created PDF */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 10px", borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, marginBottom: 12, flexWrap: "wrap" }}>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, color: T.white, cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={pdfEmbedCurrentImg || Boolean(pdfExtraImgUrl)}
                          onChange={(e) => {
                            setPdfEmbedCurrentImg(e.target.checked);
                            if (!e.target.checked) setPdfExtraImgUrl(null);
                          }}
                          style={{ accentColor: T.p }}
                        />
                        <span>Include cover image in PDF</span>
                      </label>
                      <div>
                        <input
                          ref={pdfImgInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          style={{ display: "none" }}
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const att = await fileToChatAttachment(f);
                              if (att.kind === "image") {
                                setPdfExtraImgUrl(att.dataUrl);
                                setPdfEmbedCurrentImg(true);
                                showToast("Cover image attached to PDF");
                              }
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : "Could not attach image.");
                            }
                            e.target.value = "";
                          }}
                        />
                        <button
                          onClick={() => pdfImgInputRef.current?.click()}
                          style={{ padding: "5px 10px", borderRadius: 7, background: T.card, border: `1px solid ${T.border}`, color: T.p, fontSize: 11.5, fontWeight: 700 }}
                        >
                          Upload Image
                        </button>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {pdfSections.map((sec, idx) => (
                        <div key={sec.id} style={{ padding: 12, borderRadius: 11, background: T.surface, border: `1px solid ${T.border}` }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                            <input
                              value={sec.heading}
                              onChange={(e) =>
                                setPdfSections((prev) =>
                                  prev.map((s) => (s.id === sec.id ? { ...s, heading: e.target.value } : s))
                                )
                              }
                              placeholder={`Section ${idx + 1} Heading`}
                              style={{ flex: 1, background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "7px 10px", color: T.white, fontSize: 12.5, fontWeight: 700 }}
                            />
                            {pdfSections.length > 1 && (
                              <button
                                onClick={() => setPdfSections((prev) => prev.filter((s) => s.id !== sec.id))}
                                style={{ background: "none", border: "none", color: T.muted, padding: 4 }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                          <textarea
                            value={sec.body}
                            onChange={(e) =>
                              setPdfSections((prev) =>
                                prev.map((s) => (s.id === sec.id ? { ...s, body: e.target.value } : s))
                              )
                            }
                            placeholder="Paragraph body text…"
                            rows={3}
                            style={{ width: "100%", background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "8px 10px", color: T.gray, fontSize: 12.5, resize: "vertical", marginBottom: 6 }}
                          />
                          <input
                            value={sec.bullets.join(" | ")}
                            onChange={(e) =>
                              setPdfSections((prev) =>
                                prev.map((s) =>
                                  s.id === sec.id
                                    ? {
                                        ...s,
                                        bullets: e.target.value
                                          .split("|")
                                          .map((b) => b.trim())
                                          .filter(Boolean),
                                      }
                                    : s
                                )
                              )
                            }
                            placeholder="Bullets separated by | (optional)"
                            style={{ width: "100%", background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "6px 10px", color: T.dim, fontSize: 11.5 }}
                          />
                        </div>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        disabled={pdfBusy}
                        onClick={(e) => void handleDownloadCreatedPdf(e)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "10px 16px",
                          borderRadius: 9,
                          border: "none",
                          background: T.p,
                          color: accentInk,
                          fontWeight: 800,
                          fontSize: 13,
                        }}
                      >
                        <Download size={14} /> {pdfBusy ? "Building…" : "Generate & Download PDF"}
                      </motion.button>
                      <button
                        disabled={pdfBusy}
                        onClick={() => void handleOpenCreatedInEditor()}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "10px 14px",
                          borderRadius: 9,
                          background: T.surface,
                          border: `1px solid ${T.border}`,
                          color: T.white,
                          fontWeight: 700,
                          fontSize: 12.5,
                        }}
                      >
                        Preview &amp; Edit Pages →
                      </button>
                    </div>
                  </BentoSurface>

                  {/* Right: Blaze PDF Writer */}
                  <BentoSurface T={T} spotlight style={{ padding: 18 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
                      <Sparkles size={15} style={{ color: T.p }} />
                      <span className="font-display" style={{ fontSize: 14, fontWeight: 800, color: T.white }}>
                        Draft Entire PDF with Blaze
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: T.dim, lineHeight: 1.55, marginBottom: 10 }}>
                      Describe a business plan, workout protocol, pitch brief, study guide, or report — Blaze structures every section cleanly so you can tweak and download.
                    </div>
                    <textarea
                      value={pdfPrompt}
                      onChange={(e) => setPdfPrompt(e.target.value)}
                      placeholder="e.g. Create a 30-day faceless YouTube Shorts launch plan with monetization targets and weekly milestones…"
                      rows={5}
                      style={{
                        width: "100%",
                        background: T.surface,
                        border: `1px solid ${T.border}`,
                        borderRadius: 10,
                        padding: "10px 12px",
                        color: T.white,
                        fontSize: 13,
                        resize: "vertical",
                        marginBottom: 10,
                      }}
                    />
                    <button
                      disabled={pdfBusy || !pdfPrompt.trim()}
                      onClick={() => void handleDraftPdfWithBlaze()}
                      style={{
                        width: "100%",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 7,
                        padding: "10px 14px",
                        borderRadius: 9,
                        border: "none",
                        background: T.p,
                        color: accentInk,
                        fontWeight: 800,
                        fontSize: 13,
                        opacity: pdfBusy || !pdfPrompt.trim() ? 0.55 : 1,
                      }}
                    >
                      <Wand2 size={14} /> {pdfBusy ? "Drafting…" : "Draft PDF Structure"}
                    </button>
                  </BentoSurface>
                </div>
              ) : (
                /* UPLOAD & EDIT PDF MODE */
                <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1.1fr 0.9fr" : "1fr", gap: 16, alignItems: "start" }}>
                  {/* Left: Live PDF Preview + Ask Blaze About PDF */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <BentoSurface T={T} accentBorder={Boolean(pdfBytes)} style={{ padding: 16 }}>
                      {!pdfBytes ? (
                        <div
                          onClick={() => pdfInputRef.current?.click()}
                          style={{
                            border: `1.5px dashed ${T.p}55`,
                            borderRadius: 12,
                            padding: "46px 20px",
                            textAlign: "center",
                            cursor: "pointer",
                            background: T.surface,
                          }}
                        >
                          <Upload size={30} style={{ color: T.p, margin: "0 auto 10px" }} />
                          <div className="font-display" style={{ fontSize: 15, fontWeight: 800, color: T.white }}>
                            Upload a PDF to Inspect, Ask Questions, or Edit
                          </div>
                          <div style={{ fontSize: 12, color: T.dim, marginTop: 4 }}>
                            Stamp text, add watermarks, embed images, append or delete pages, and download modified .pdf
                          </div>
                        </div>
                      ) : (
                        <>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
                            <div>
                              <div className="font-display" style={{ fontSize: 14, fontWeight: 800, color: T.white }}>
                                {pdfFileName}
                              </div>
                              {pdfMeta && (
                                <div className="font-mono-num" style={{ fontSize: 11.5, color: T.p }}>
                                  {pdfMeta.pageCount} {pdfMeta.pageCount === 1 ? "page" : "pages"} · {pdfMeta.pages[0]?.width}×{pdfMeta.pages[0]?.height}pt
                                </div>
                              )}
                            </div>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                onClick={() => {
                                  const att: ChatAttachment = {
                                    id: uid(),
                                    kind: "pdf",
                                    name: pdfFileName,
                                    mimeType: "application/pdf",
                                    dataUrl: uint8ArrayToDataUrl(pdfBytes, "application/pdf"),
                                    sizeBytes: pdfBytes.byteLength,
                                  };
                                  onSendAttachmentToChat(att, "Summarize this PDF and extract key action items.");
                                }}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  padding: "7px 11px",
                                  borderRadius: 8,
                                  background: T.surface,
                                  border: `1px solid ${T.border}`,
                                  color: T.white,
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                }}
                              >
                                <MessageSquare size={12} style={{ color: T.p }} /> Send to Chat
                              </button>
                              <button
                                onClick={(e) => {
                                  downloadBytes(pdfBytes, pdfFileName, "application/pdf");
                                  triggerSparkFromEvent(e, { color: T.p, secondary: T.gold, count: 14 });
                                  showToast("Downloaded PDF");
                                }}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  padding: "7px 12px",
                                  borderRadius: 8,
                                  background: T.p,
                                  border: "none",
                                  color: accentInk,
                                  fontSize: 11.5,
                                  fontWeight: 800,
                                }}
                              >
                                <Download size={12} /> Download
                              </button>
                            </div>
                          </div>

                          {pdfPreviewUrl && (
                            <iframe
                              title={pdfFileName}
                              src={pdfPreviewUrl}
                              style={{
                                width: "100%",
                                height: isDesktop ? 420 : 300,
                                borderRadius: 10,
                                border: `1px solid ${T.border}`,
                                background: "#0B0D18",
                              }}
                            />
                          )}
                        </>
                      )}
                    </BentoSurface>

                    {/* Ask Blaze About This PDF */}
                    {pdfBytes && (
                      <BentoSurface T={T} spotlight style={{ padding: 16 }}>
                        <div style={{ fontSize: 13, fontWeight: 800, color: T.white, marginBottom: 8 }}>
                          Ask Blaze About This PDF
                        </div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                          {[
                            "Summarize key takeaways",
                            "Extract action items",
                            "Highlight risks or gaps",
                          ].map((q) => (
                            <button
                              key={q}
                              onClick={() => void handleAskBlazeAboutPdf(q)}
                              disabled={pdfAskBusy}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 7,
                                background: T.surface,
                                border: `1px solid ${T.border}`,
                                color: T.p,
                                fontSize: 11.5,
                                fontWeight: 600,
                              }}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <input
                            value={pdfQuestion}
                            onChange={(e) => setPdfQuestion(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void handleAskBlazeAboutPdf();
                            }}
                            placeholder="Ask any question about the uploaded PDF…"
                            style={{ flex: 1, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "9px 11px", color: T.white, fontSize: 12.5 }}
                          />
                          <button
                            disabled={pdfAskBusy || !pdfQuestion.trim()}
                            onClick={() => void handleAskBlazeAboutPdf()}
                            style={{ padding: "0 14px", borderRadius: 8, border: "none", background: T.p, color: accentInk, fontWeight: 800, fontSize: 12.5, display: "inline-flex", alignItems: "center", gap: 5 }}
                          >
                            <Send size={13} /> {pdfAskBusy ? "Reading…" : "Ask"}
                          </button>
                        </div>
                        {pdfAnswer && (
                          <div style={{ marginTop: 10, padding: 12, borderRadius: 9, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 12.5, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
                            {pdfAnswer}
                          </div>
                        )}
                      </BentoSurface>
                    )}
                  </div>

                  {/* Right: PDF Editing Tools */}
                  <BentoSurface T={T} style={{ padding: 16 }}>
                    <div className="font-display" style={{ fontSize: 14, fontWeight: 800, color: T.white, marginBottom: 12 }}>
                      Edit PDF Pages &amp; Stamps
                    </div>
                    {!pdfBytes ? (
                      <div style={{ fontSize: 12.5, color: T.dim, lineHeight: 1.55 }}>
                        Upload a PDF or create one first, then modify titles, stamps, watermarks, embedded images, or pages here.
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                          <div>
                            <div style={{ fontSize: 11, color: T.dim, marginBottom: 4 }}>Document Title</div>
                            <input
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              style={{ width: "100%", background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "8px 10px", color: T.white, fontSize: 12 }}
                            />
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: T.dim, marginBottom: 4 }}>Author</div>
                            <input
                              value={editAuthor}
                              onChange={(e) => setEditAuthor(e.target.value)}
                              style={{ width: "100%", background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "8px 10px", color: T.white, fontSize: 12 }}
                            />
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: T.dim, marginBottom: 4 }}>Diagonal Watermark (All Pages)</div>
                          <input
                            value={watermarkText}
                            onChange={(e) => setWatermarkText(e.target.value)}
                            placeholder="e.g. CONFIDENTIAL or BLAZE BY AURA"
                            style={{ width: "100%", background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "8px 10px", color: T.white, fontSize: 12 }}
                          />
                        </div>

                        <div style={{ padding: 10, borderRadius: 9, background: T.surface, border: `1px solid ${T.border}` }}>
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: T.white, marginBottom: 6 }}>
                            Stamp Text Annotation
                          </div>
                          <input
                            value={pdfOverlayText}
                            onChange={(e) => setPdfOverlayText(e.target.value)}
                            placeholder="Text to write onto PDF page…"
                            style={{ width: "100%", background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "7px 10px", color: T.white, fontSize: 12, marginBottom: 8 }}
                          />
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto auto", gap: 6, alignItems: "center" }}>
                            <select
                              value={pdfOverlayPage}
                              onChange={(e) => setPdfOverlayPage(Number(e.target.value))}
                              style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "6px 8px", color: T.white, fontSize: 11.5 }}
                            >
                              <option value={0}>All Pages</option>
                              {pdfMeta?.pages.map((pg) => (
                                <option key={pg.index} value={pg.index + 1}>
                                  Page {pg.index + 1}
                                </option>
                              ))}
                            </select>
                            <select
                              value={pdfOverlayPos}
                              onChange={(e) => setPdfOverlayPos(e.target.value as typeof pdfOverlayPos)}
                              style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "6px 8px", color: T.white, fontSize: 11.5 }}
                            >
                              <option value="top">Top</option>
                              <option value="center">Center</option>
                              <option value="bottom">Bottom</option>
                            </select>
                            <input
                              type="color"
                              value={pdfOverlayColor}
                              onChange={(e) => setPdfOverlayColor(e.target.value)}
                              style={{ width: 30, height: 28, borderRadius: 6, border: `1px solid ${T.border}`, background: T.card }}
                            />
                            <input
                              type="number"
                              min={9}
                              max={34}
                              value={pdfOverlaySize}
                              onChange={(e) => setPdfOverlaySize(Number(e.target.value))}
                              style={{ width: 52, background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "6px 6px", color: T.white, fontSize: 11.5 }}
                            />
                          </div>
                        </div>

                        {/* Embed image onto PDF page */}
                        <div style={{ padding: 10, borderRadius: 9, background: T.surface, border: `1px solid ${T.border}` }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                            <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, fontWeight: 700, color: T.white, cursor: "pointer" }}>
                              <input
                                type="checkbox"
                                checked={embedImgOnPdf}
                                onChange={(e) => setEmbedImgOnPdf(e.target.checked)}
                                style={{ accentColor: T.p }}
                              />
                              <span>Embed Studio / Uploaded Image</span>
                            </label>
                            <select
                              value={embedImgPage}
                              onChange={(e) => setEmbedImgPage(Number(e.target.value))}
                              style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "5px 8px", color: T.white, fontSize: 11.5 }}
                            >
                              {pdfMeta?.pages.map((pg) => (
                                <option key={pg.index} value={pg.index + 1}>
                                  On Page {pg.index + 1}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Append Page */}
                        <div style={{ padding: 10, borderRadius: 9, background: T.surface, border: `1px solid ${T.border}` }}>
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: T.white, marginBottom: 6 }}>
                            Append New Page
                          </div>
                          <input
                            value={appendHeading}
                            onChange={(e) => setAppendHeading(e.target.value)}
                            placeholder="New page heading (optional)"
                            style={{ width: "100%", background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "7px 10px", color: T.white, fontSize: 12, marginBottom: 6 }}
                          />
                          <textarea
                            value={appendBody}
                            onChange={(e) => setAppendBody(e.target.value)}
                            placeholder="New page body text (leave both blank to skip adding a page)…"
                            rows={2}
                            style={{ width: "100%", background: T.card, border: `1px solid ${T.border}`, borderRadius: 7, padding: "7px 10px", color: T.gray, fontSize: 12 }}
                          />
                        </div>

                        {/* Page Delete Toggle Chips */}
                        {pdfMeta && pdfMeta.pageCount > 1 && (
                          <div>
                            <div style={{ fontSize: 11, color: T.dim, marginBottom: 6 }}>
                              Click page numbers to mark for removal (keeps at least 1 page):
                            </div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              {pdfMeta.pages.map((pg) => {
                                const marked = deletePages.includes(pg.index);
                                return (
                                  <button
                                    key={pg.index}
                                    onClick={() =>
                                      setDeletePages((prev) =>
                                        prev.includes(pg.index)
                                          ? prev.filter((i) => i !== pg.index)
                                          : prev.length < pdfMeta.pageCount - 1
                                          ? [...prev, pg.index]
                                          : prev
                                      )
                                    }
                                    style={{
                                      padding: "5px 9px",
                                      borderRadius: 7,
                                      background: marked ? `${T.red}22` : T.surface,
                                      border: `1px solid ${marked ? T.red : T.border}`,
                                      color: marked ? T.red : T.gray,
                                      fontSize: 11.5,
                                      fontWeight: 700,
                                    }}
                                  >
                                    {marked ? `Remove P${pg.index + 1}` : `Page ${pg.index + 1}`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                          <button
                            disabled={pdfBusy}
                            onClick={() => void applyPdfEdits(false)}
                            style={{
                              flex: 1,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              padding: "10px 12px",
                              borderRadius: 9,
                              background: T.surface,
                              border: `1px solid ${T.p}66`,
                              color: T.white,
                              fontWeight: 700,
                              fontSize: 12.5,
                            }}
                          >
                            <Check size={14} style={{ color: T.p }} /> Apply to Preview
                          </button>
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            disabled={pdfBusy}
                            onClick={(e) => void applyPdfEdits(true, e)}
                            style={{
                              flex: 1,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              padding: "10px 12px",
                              borderRadius: 9,
                              border: "none",
                              background: T.p,
                              color: accentInk,
                              fontWeight: 800,
                              fontSize: 12.5,
                            }}
                          >
                            <Download size={14} /> {pdfBusy ? "Saving…" : "Save Edited PDF"}
                          </motion.button>
                        </div>
                      </div>
                    )}
                  </BentoSurface>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
