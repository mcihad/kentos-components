import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  createFileUploadItem,
  describeAccept,
  describeFileLimits,
  FileUpload,
  type FileUploadItem,
  fileKind,
  matchesAccept,
  nextUploads,
  validateFiles,
} from "./file-upload";

const MB = 1024 * 1024;
const file = (name: string, size = 1000, type = "") => ({ name, size, type });

describe("matchesAccept", () => {
  it("accepts everything when nothing is set", () => {
    expect(matchesAccept(file("a.exe"))).toBe(true);
    expect(matchesAccept(file("a.exe"), "")).toBe(true);
  });

  it("matches extensions without caring about case", () => {
    expect(matchesAccept(file("rapor.pdf"), ".pdf,.jpg")).toBe(true);
    expect(matchesAccept(file("FOTO.JPG"), ".pdf,.jpg")).toBe(true);
    expect(matchesAccept(file("rapor.exe"), ".pdf,.jpg")).toBe(false);
    expect(matchesAccept(file("pdf"), ".pdf")).toBe(false);
  });

  it("matches MIME types and groups", () => {
    expect(matchesAccept(file("a", 1, "application/pdf"), "application/pdf")).toBe(true);
    expect(matchesAccept(file("a", 1, "image/png"), "image/*")).toBe(true);
    expect(matchesAccept(file("a", 1, "video/mp4"), "image/*")).toBe(false);
    expect(matchesAccept(file("a", 1, "image/png"), "application/pdf")).toBe(false);
  });

  it("combines rules and tolerates spaces", () => {
    expect(matchesAccept(file("plan.pdf", 1, "application/pdf"), "image/*, .pdf")).toBe(true);
    expect(matchesAccept(file("foto.png", 1, "image/png"), "image/*, .pdf")).toBe(true);
    expect(matchesAccept(file("tablo.xlsx"), "image/*, .pdf")).toBe(false);
  });

  it("falls back to the extension when the system reports no MIME type", () => {
    expect(matchesAccept(file("foto.heic"), "image/*")).toBe(true);
    expect(matchesAccept(file("plan.pdf"), "application/pdf")).toBe(true);
    expect(matchesAccept(file("garip.xyz"), "image/*")).toBe(false);
  });
});

describe("describeAccept", () => {
  it("names extensions, types and groups for people", () => {
    expect(describeAccept(".pdf,.jpg")).toBe("PDF, JPG");
    expect(describeAccept("application/pdf,image/jpeg")).toBe("PDF, JPG");
    expect(describeAccept("image/*")).toBe("Görsel");
    expect(describeAccept("image/*,.pdf")).toBe("Görsel, PDF");
  });

  it("lists each name once and keeps technical casing", () => {
    expect(describeAccept(".jpg, .JPG,.jpeg")).toBe("JPG, JPEG");
    expect(describeAccept(".tiff")).toBe("TIFF");
  });

  it("is empty when nothing is restricted", () => {
    expect(describeAccept()).toBe("");
    expect(describeAccept(" , ")).toBe("");
  });
});

describe("describeFileLimits", () => {
  it("joins types, size and count", () => {
    expect(describeFileLimits({ accept: ".pdf,.jpg", maxSize: 10 * MB, maxFiles: 5 })).toBe(
      "PDF, JPG · her dosya en fazla 10 MB · en fazla 5 dosya",
    );
  });

  it("drops the per-file wording for a single file", () => {
    expect(describeFileLimits({ accept: "image/*", maxSize: 2.5 * MB, maxFiles: 5, multiple: false })).toBe(
      "Görsel · en fazla 2,5 MB",
    );
  });

  it("is empty without limits", () => {
    expect(describeFileLimits({})).toBe("");
  });
});

describe("validateFiles", () => {
  it("keeps files that pass every check", () => {
    const files = [file("a.pdf", MB), file("b.jpg", 2 * MB)];
    const { accepted, rejected } = validateFiles(files, {
      accept: ".pdf,.jpg",
      maxSize: 10 * MB,
      maxFiles: 5,
    });
    expect(accepted).toEqual(files);
    expect(rejected).toEqual([]);
  });

  it("rejects a type that is not allowed, naming what is", () => {
    const { accepted, rejected } = validateFiles([file("rapor.exe")], { accept: ".pdf,.jpg" });
    expect(accepted).toEqual([]);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toBe("type");
    expect(rejected[0]?.message).toBe("«rapor.exe» kabul edilmiyor. İzin verilenler: PDF, JPG.");
  });

  it("rejects a file over the size limit", () => {
    const { rejected } = validateFiles([file("plan.pdf", 11 * MB)], { maxSize: 10 * MB });
    expect(rejected[0]?.reason).toBe("size");
    expect(rejected[0]?.message).toBe("«plan.pdf» 10 MB sınırını aşıyor.");
  });

  it("allows a file exactly at the limit", () => {
    expect(validateFiles([file("plan.pdf", 10 * MB)], { maxSize: 10 * MB }).accepted).toHaveLength(1);
  });

  it("stops at the room left, counting what is already attached", () => {
    const files = [file("1.pdf"), file("2.pdf"), file("3.pdf"), file("4.pdf")];
    const { accepted, rejected } = validateFiles(files, { maxFiles: 5, existing: 3 });
    expect(accepted.map((f) => f.name)).toEqual(["1.pdf", "2.pdf"]);
    expect(rejected.map((r) => r.reason)).toEqual(["count", "count"]);
    expect(rejected[0]?.message).toBe("En fazla 5 dosya ekleyebilirsiniz.");
  });

  it("does not spend room on a file that fails another check", () => {
    const files = [file("kotu.exe"), file("iyi.pdf")];
    const { accepted, rejected } = validateFiles(files, { accept: ".pdf", maxFiles: 1 });
    expect(accepted.map((f) => f.name)).toEqual(["iyi.pdf"]);
    expect(rejected.map((r) => r.reason)).toEqual(["type"]);
  });

  it("says 'one file' when the limit is one", () => {
    const { rejected } = validateFiles([file("a.pdf"), file("b.pdf")], { maxFiles: 1 });
    expect(rejected[0]?.message).toBe("Yalnızca bir dosya ekleyebilirsiniz.");
  });

  it("uses the messages it is given", () => {
    const { rejected } = validateFiles([file("a.exe")], {
      accept: ".pdf",
      messages: { rejectType: (name) => `${name} is not allowed` },
    });
    expect(rejected[0]?.message).toBe("a.exe is not allowed");
  });
});

describe("fileKind", () => {
  it("tells kinds apart by type, then by extension", () => {
    expect(fileKind(file("a.png", 1, "image/png"))).toBe("image");
    expect(fileKind(file("a.jpg"))).toBe("image");
    expect(fileKind(file("a.pdf"))).toBe("pdf");
    expect(fileKind(file("a.xlsx"))).toBe("spreadsheet");
    expect(fileKind(file("a.csv"))).toBe("spreadsheet");
    expect(fileKind(file("a.docx"))).toBe("document");
    expect(fileKind(file("a.txt"))).toBe("document");
    expect(fileKind(file("a.zip"))).toBe("archive");
    expect(fileKind(file("a.rar"))).toBe("archive");
    expect(fileKind(file("a.mp4"))).toBe("video");
    expect(fileKind(file("a.mp3"))).toBe("audio");
    expect(fileKind(file("a.bin"))).toBe("other");
  });
});

describe("createFileUploadItem", () => {
  it("describes a picked file as pending", () => {
    const picked = new File(["abc"], "dilekce.pdf", { type: "application/pdf" });
    const item = createFileUploadItem(picked);
    expect(item).toMatchObject({
      name: "dilekce.pdf",
      size: 3,
      type: "application/pdf",
      status: "pending",
      file: picked,
    });
    expect(item.id).not.toBe(createFileUploadItem(picked).id);
  });
});

describe("nextUploads", () => {
  const item = (id: string, status: FileUploadItem["status"]): FileUploadItem => ({
    id,
    name: `${id}.pdf`,
    size: 1,
    type: "application/pdf",
    status,
  });
  const ids = (list: FileUploadItem[]) => list.map((i) => i.id);

  it("starts waiting files in order, up to the concurrency", () => {
    const items = [item("a", "pending"), item("b", "pending"), item("c", "pending"), item("d", "pending")];
    expect(ids(nextUploads(items, { concurrency: 3, active: new Set() }))).toEqual(["a", "b", "c"]);
  });

  it("counts the uploads that are already running", () => {
    const items = [item("a", "uploading"), item("b", "pending"), item("c", "pending")];
    expect(ids(nextUploads(items, { concurrency: 2, active: new Set(["a"]) }))).toEqual(["b"]);
    expect(nextUploads(items, { concurrency: 1, active: new Set(["a"]) })).toEqual([]);
  });

  it("leaves finished and failed files alone", () => {
    const items = [item("a", "done"), item("b", "error"), item("c", "pending")];
    expect(ids(nextUploads(items, { concurrency: 3, active: new Set() }))).toEqual(["c"]);
  });

  it("restarts a file marked uploading that nothing is uploading", () => {
    const items = [item("a", "uploading"), item("b", "uploading")];
    expect(ids(nextUploads(items, { concurrency: 3, active: new Set(["b"]) }))).toEqual(["a"]);
  });

  it("always allows at least one upload", () => {
    expect(ids(nextUploads([item("a", "pending")], { concurrency: 0, active: new Set() }))).toEqual(["a"]);
  });
});

describe("FileUpload", () => {
  const items: FileUploadItem[] = [
    { id: "1", name: "plan.pdf", size: 2 * MB, type: "application/pdf", status: "done" },
    {
      id: "2",
      name: "foto-uzun-bir-dosya-adi.jpg",
      size: 3 * MB,
      type: "image/jpeg",
      status: "uploading",
      progress: 45,
    },
    {
      id: "3",
      name: "rapor.docx",
      size: MB,
      type: "",
      status: "error",
      error: "Bağlantı koptu.",
    },
    {
      id: "4",
      name: "ek.png",
      size: 1000,
      type: "image/png",
      status: "pending",
      url: "data:image/png;base64,AAAA",
    },
  ];

  it("shows the tap box with its hint and the drag wording for fine pointers only", () => {
    const html = renderToStaticMarkup(<FileUpload accept=".pdf,.jpg" maxSize={10 * MB} maxFiles={5} />);
    expect(html).toContain("Dosya seçin");
    expect(html).toContain("PDF, JPG · her dosya en fazla 10 MB · en fazla 5 dosya");
    expect(html).toMatch(/hidden[^"]*pointer-fine:inline[^>]*> ya da sürükleyip bırakın/);
    expect(html).not.toContain("<ul");
  });

  it("lists each file with its state", () => {
    const html = renderToStaticMarkup(<FileUpload value={items} onValueChange={() => {}} />);
    expect(html).toContain('aria-label="Eklenen dosyalar"');
    expect(html).toContain("2 MB");
    expect(html).toContain("Yüklendi");
    expect(html).toContain("Yükleniyor %45");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("Bağlantı koptu.");
    expect(html).toContain("Bekliyor");
    expect(html).toContain('data-status="error"');
  });

  it("names every remove button after its file and turns it into cancel while uploading", () => {
    const html = renderToStaticMarkup(<FileUpload value={items} onValueChange={() => {}} />);
    expect(html).toContain('aria-label="plan.pdf dosyasını kaldır"');
    expect(html).toContain('aria-label="foto-uzun-bir-dosya-adi.jpg yüklemesini iptal et"');
  });

  it("offers retry only when it can upload", () => {
    const without = renderToStaticMarkup(<FileUpload value={items} onValueChange={() => {}} />);
    expect(without).not.toContain("Yeniden dene:");
    const withUpload = renderToStaticMarkup(
      <FileUpload value={items} onValueChange={() => {}} onUpload={async () => undefined} />,
    );
    expect(withUpload).toContain('aria-label="Yeniden dene: rapor.docx"');
    const withRetry = renderToStaticMarkup(
      <FileUpload value={items} onValueChange={() => {}} onRetry={() => {}} />,
    );
    expect(withRetry).toContain('aria-label="Yeniden dene: rapor.docx"');
  });

  it("makes image thumbnails tappable unless previews are off", () => {
    const on = renderToStaticMarkup(<FileUpload value={items} onValueChange={() => {}} />);
    expect(on).toContain('aria-label="ek.png görselini aç"');
    const off = renderToStaticMarkup(
      <FileUpload value={items} onValueChange={() => {}} previewable={false} />,
    );
    expect(off).not.toContain("görselini aç");
    expect(off).toContain('src="data:image/png;base64,AAAA"');
  });

  it("adds the camera button, and its input asks for the rear camera", () => {
    const html = renderToStaticMarkup(<FileUpload camera />);
    expect(html).toContain("Fotoğraf çek");
    expect(html).toContain('capture="environment"');
    expect(html).toContain('accept="image/*"');
    expect(renderToStaticMarkup(<FileUpload />)).not.toContain("capture=");
  });

  it("marks the box aria-disabled when the file limit is reached and says why", () => {
    const html = renderToStaticMarkup(<FileUpload value={items} onValueChange={() => {}} maxFiles={4} />);
    expect(html.match(/<button[^>]*data-slot="file-upload-trigger"[^>]*>/)?.[0]).toContain(
      'aria-disabled="true"',
    );
    expect(html).toContain("En fazla 4 dosya ekleyebilirsiniz.");
  });

  it("puts a single file where the box was, with a button for another one", () => {
    const one = (value: FileUploadItem[]) =>
      renderToStaticMarkup(
        <FileUpload id="ek" aria-invalid="true" value={value} onValueChange={() => {}} multiple={false} />,
      );
    expect(one([])).toContain("Dosya seçin");
    const html = one(items.slice(0, 1));
    expect(html).not.toContain("Dosya seçin");
    expect(html).toContain("Değiştir");
    expect(html).not.toMatch(/<input[^>]*multiple/);
    // The label of the field leads to the button, which says so when the file is wrong.
    const trigger = html.match(/<button[^>]*data-slot="file-upload-trigger"[^>]*>/)?.[0];
    expect(trigger).toContain('id="ek"');
    expect(trigger).toContain('aria-invalid="true"');
    expect(html.match(/data-slot="file-upload-list"/g)).toHaveLength(1);
    // Somebody who hears the button hears which file it would replace.
    const nameId = html.match(/<p id="([^"]*-name)" title="/)?.[1];
    expect(trigger).toMatch(new RegExp(`aria-describedby="[^"]*-choice ${nameId}"`));
  });

  it("still lists every file that a field for a single one was given", () => {
    const html = renderToStaticMarkup(
      <FileUpload value={items.slice(0, 2)} onValueChange={() => {}} multiple={false} />,
    );
    expect(html).toContain("Dosya seçin");
    expect(html.match(/data-slot="file-upload-item"/g)).toHaveLength(2);
  });

  it("passes the field wiring to the tap box and the rest to the root", () => {
    const html = renderToStaticMarkup(
      <FileUpload id="ek" aria-invalid="true" aria-label="Ekler" className="mt-2" data-testid="ekler" />,
    );
    expect(html).toMatch(/<button[^>]*id="ek"/);
    expect(html).toMatch(/<button[^>]*aria-invalid="true"/);
    expect(html).toMatch(/<button[^>]*aria-label="Ekler"/);
    // The label names the box, so "Dosya seçin" moves to its description.
    expect(html).toMatch(/<button[^>]*aria-describedby="[^"]*-choice/);
    expect(html).toMatch(/data-slot="file-upload"[^>]*data-testid="ekler"/);
    expect(html).toContain("mt-2");
  });

  it("takes its texts from labels", () => {
    const html = renderToStaticMarkup(
      <FileUpload labels={{ choose: "Choose files", camera: "Camera" }} camera />,
    );
    expect(html).toContain("Choose files");
    expect(html).toContain("Camera");
  });
});
