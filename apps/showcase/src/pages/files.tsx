import { Field } from "@kentos/components/common/field";
import {
  FileUpload,
  type FileUploadContext,
  type FileUploadItem,
  validateFiles,
} from "@kentos/components/common/file-upload";
import { ImageGallery, ImageViewer, type ImageViewerImage } from "@kentos/components/common/image-viewer";
import { Button } from "@kentos/components/ui/button";
import { CheckIcon, CircleAlertIcon, ImagesIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Demo, Page } from "../demo";

const MB = 1024 * 1024;

// Sample pictures drawn as small SVGs, so the demos need no network and no files.
function samplePhoto(n: number) {
  const hue = (n * 47 + 190) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 72%)"/><stop offset="1" stop-color="hsl(${hue + 40} 65% 90%)"/></linearGradient></defs>
<rect width="1200" height="800" fill="url(#sky)"/>
<circle cx="${220 + n * 110}" cy="200" r="84" fill="hsl(${hue + 150} 90% 86%)"/>
<path d="M0 560 Q 300 400 600 520 T 1200 480 V800 H0Z" fill="hsl(${hue} 45% 38%)"/>
<path d="M0 650 Q 350 540 700 640 T 1200 600 V800 H0Z" fill="hsl(${hue} 50% 27%)"/>
<text x="600" y="740" text-anchor="middle" font-family="sans-serif" font-size="68" font-weight="700" fill="white">Örnek fotoğraf ${n}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const places = [
  "Cadde girişi",
  "Bina cephesi",
  "Kaldırım hasarı",
  "Aydınlatma direği",
  "Park alanı",
  "Dere yatağı",
];

const photos: ImageViewerImage[] = places.map((place, i) => ({
  src: samplePhoto(i + 1),
  alt: `Örnek fotoğraf ${i + 1}`,
  caption: `${place} · 12 Mart 2026`,
}));

const wordType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// One file in each state, for the list demo.
const stateItems: FileUploadItem[] = [
  { id: "s1", name: "Tapu-kaydi.pdf", size: 1.1 * MB, type: "application/pdf", status: "done" },
  {
    id: "s2",
    name: "Cadde-girisi.jpg",
    size: 2.4 * MB,
    type: "image/jpeg",
    status: "done",
    url: samplePhoto(1),
  },
  {
    id: "s3",
    name: "Bina-cephesi-guney.png",
    size: 3.1 * MB,
    type: "image/png",
    status: "uploading",
    progress: 45,
    url: samplePhoto(2),
  },
  {
    id: "s4",
    name: "Ruhsat-fotokopisi-taranmis-hali.pdf",
    size: 8.2 * MB,
    type: "application/pdf",
    status: "error",
    error: "Bağlantı koptu. Dosyayı yeniden gönderin.",
  },
  { id: "s5", name: "Dilekce.docx", size: 120 * 1024, type: wordType, status: "pending" },
];

// The live demo starts with files already waiting, so it is in motion on arrival.
const liveItems: FileUploadItem[] = [
  { id: "l1", name: "Ruhsat-sureti.pdf", size: 1.8 * MB, type: "application/pdf", status: "pending" },
  { id: "l2", name: "Hata-ornegi.pdf", size: 2 * MB, type: "application/pdf", status: "pending" },
  { id: "l3", name: "Buyuk-tarama-arsivi.pdf", size: 18 * MB, type: "application/pdf", status: "pending" },
  {
    id: "l4",
    name: "Cephe-fotografi.jpg",
    size: 2.4 * MB,
    type: "image/jpeg",
    status: "pending",
    url: samplePhoto(3),
  },
];

// Stands in for the application's own upload: reports progress on a timer,
// stops when aborted, and fails a file named "hata…" on its first try.
function simulateUpload(
  item: FileUploadItem,
  { onProgress, signal }: FileUploadContext,
  failedOnce: Set<string>,
) {
  const duration = item.size > 10 * MB ? 25_000 : 3_000;
  const failsAt =
    item.name.toLocaleLowerCase("tr").startsWith("hata") && !failedOnce.has(item.id) ? 0.55 : null;
  return new Promise<void>((resolve, reject) => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const ratio = Math.min(1, (Date.now() - startedAt) / duration);
      if (failsAt !== null && ratio >= failsAt) {
        window.clearInterval(timer);
        failedOnce.add(item.id);
        reject(new Error("Sunucu yanıt vermedi. Yeniden deneyin."));
        return;
      }
      onProgress(ratio * 100);
      if (ratio >= 1) {
        window.clearInterval(timer);
        resolve();
      }
    }, 200);
    signal.addEventListener(
      "abort",
      () => {
        window.clearInterval(timer);
        reject(new DOMException("İptal edildi", "AbortError"));
      },
      { once: true },
    );
  });
}

const checkedFiles = [
  { name: "dilekce.pdf", size: 2 * MB, type: "application/pdf" },
  { name: "rapor.exe", size: 300 * 1024, type: "application/x-msdownload" },
  { name: "plan.pdf", size: 14 * MB, type: "application/pdf" },
  { name: "foto.jpg", size: 1 * MB, type: "image/jpeg" },
];

/** Attaching files and looking at pictures. */
export function FilesPage() {
  const [states, setStates] = useState(stateItems);
  const [live, setLive] = useState(liveItems);
  const failedOnce = useRef(new Set<string>());
  const [field, setField] = useState<FileUploadItem[]>([
    {
      id: "f1",
      name: "Kaldirim-hasari.jpg",
      size: 2.9 * MB,
      type: "image/jpeg",
      status: "done",
      url: samplePhoto(3),
    },
    {
      id: "f2",
      name: "Direk-yakin-plan.jpg",
      size: 3.4 * MB,
      type: "image/jpeg",
      status: "done",
      url: samplePhoto(4),
    },
  ]);
  const [portrait, setPortrait] = useState<FileUploadItem[]>([
    {
      id: "p1",
      name: "Vesikalik.jpg",
      size: 640 * 1024,
      type: "image/jpeg",
      status: "done",
      url: samplePhoto(5),
    },
  ]);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const { accepted, rejected } = validateFiles(checkedFiles, {
    accept: ".pdf,.jpg",
    maxSize: 10 * MB,
    maxFiles: 5,
    existing: 4,
  });

  return (
    <Page
      title="Dosya ve görsel"
      description={
        <>
          <code className="font-mono">FileUpload</code> belge ve fotoğraf eklemek içindir: tek dokunuşluk
          kutu, isteğe bağlı kamera düğmesi, tür, boyut ve adet denetimi, dosya başına ilerleme, yeniden
          deneme ve iptal. <code className="font-mono">ImageViewer</code> ve{" "}
          <code className="font-mono">ImageGallery</code> fotoğrafları tam ekranda gösterir: kaydırma,
          çimdikleme ve çift dokunma telefonda, ok ve +/- tuşları masaüstünde çalışır.
        </>
      }
    >
      <Demo
        title="Dosya listesi: her durum"
        description="Yüklendi, yükleniyor (%45), hata (yeniden dene) ve bekliyor bir arada. Küçük resme dokunmak fotoğrafı tam ekranda açar. Beş dosya sınırına ulaşıldığı için kutu pasif ve nedenini söyler; bir dosyayı kaldırınca açılır. Telefonda kutu tam genişliktir, satırlardaki düğmeler 40 px'tir."
        className="grid w-full max-w-xl gap-4"
        code={`<FileUpload
  value={items}
  onValueChange={setItems}
  accept=".pdf,.jpg,.png,.docx"
  maxSize={10 * 1024 * 1024}
  maxFiles={5}
  onRetry={(item) => retry(item.id)}
/>

// items: [{ id, name, size, type, status: "done" | "uploading" | "error" | "pending", progress?, error?, url? }, …]`}
      >
        <FileUpload
          value={states}
          onValueChange={setStates}
          accept=".pdf,.jpg,.png,.docx"
          maxSize={10 * MB}
          maxFiles={5}
          onRetry={(item) =>
            setStates((list) =>
              list.map((other) =>
                other.id === item.id ? { ...other, status: "pending", error: undefined } : other,
              ),
            )
          }
        />
      </Demo>

      <Demo
        title="Canlı yükleme"
        description="Dosyalar sayfa açılınca gönderilmeye başlar: biri başarılı, “Hata-ornegi.pdf” ilk denemede %55'te başarısız olur (yeniden denenince yüklenir), büyük dosya yavaşça ilerler, dördüncüsü üç yükleme sınırı yüzünden sırada bekler. Kendi dosyalarınızı da seçebilir ya da sürükleyebilirsiniz; adı “Hata” ile başlayan dosya bir kez başarısız olur. Yüklenirken çarpı iptal eder."
        className="grid w-full max-w-xl gap-4"
        code={`const upload = (item: FileUploadItem, { onProgress, signal }: FileUploadContext) =>
  new Promise<void>((resolve, reject) => {
    // send the file, call onProgress(0–100), reject on failure, stop on signal
  });

<Field label="Başvuru ekleri" htmlFor="ekler">
  <FileUpload
    id="ekler"
    value={files}
    onValueChange={setFiles}
    accept=".pdf,.jpg,.jpeg,.png"
    maxSize={20 * 1024 * 1024}
    maxFiles={5}
    onUpload={upload}
  />
</Field>`}
      >
        <Field label="Başvuru ekleri" htmlFor="files-live">
          <FileUpload
            id="files-live"
            value={live}
            onValueChange={setLive}
            accept=".pdf,.jpg,.jpeg,.png"
            maxSize={20 * MB}
            maxFiles={5}
            onUpload={(item, context) => simulateUpload(item, context, failedOnce.current)}
          />
        </Field>
      </Demo>

      <Demo
        title="Kamera ve tek dosya"
        description="Solda saha fotoğrafları: “Fotoğraf çek” telefonda arka kamerayı açar (masaüstünde dosya seçiciyi açar). Sağda tek dosya kipi: yeni seçilen dosya eskisinin yerine geçer, kutu “Dosyayı değiştirin” der. Telefonda iki örnek alt alta dizilir."
        className="grid w-full gap-6 md:grid-cols-2 md:items-start"
        code={`<FileUpload
  value={field}
  onValueChange={setField}
  accept="image/*"
  maxSize={8 * 1024 * 1024}
  maxFiles={6}
  camera
/>

<FileUpload
  value={portrait}
  onValueChange={setPortrait}
  multiple={false}
  accept="image/*"
  maxSize={5 * 1024 * 1024}
/>`}
      >
        <Field label="Saha fotoğrafları" htmlFor="files-field">
          <FileUpload
            id="files-field"
            value={field}
            onValueChange={setField}
            accept="image/*"
            maxSize={8 * MB}
            maxFiles={6}
            camera
          />
        </Field>
        <Field label="Vesikalık fotoğraf" htmlFor="files-portrait">
          <FileUpload
            id="files-portrait"
            value={portrait}
            onValueChange={setPortrait}
            multiple={false}
            accept="image/*"
            maxSize={5 * MB}
          />
        </Field>
      </Demo>

      <Demo
        title="Seçilen dosyaları denetleme"
        description="Kutu, seçilen dosyaları validateFiles ile denetler ve reddedilenlerin nedenini altına yazar; aynı işlev tek başına da kullanılabilir. Örnek: beş dosya sınırı, 10 MB, yalnızca PDF ve JPG, listede dört dosya var."
        className="grid w-full max-w-xl gap-3"
        code={`const { accepted, rejected } = validateFiles(files, {
  accept: ".pdf,.jpg",
  maxSize: 10 * 1024 * 1024,
  maxFiles: 5,
  existing: 4,
});
// accepted: [dilekce.pdf]
// rejected: [{ file, reason: "type" | "size" | "count", message }, …]`}
      >
        <ul className="grid gap-2 text-sm">
          {accepted.map((file) => (
            <li key={file.name} className="flex items-start gap-2 text-(--status-success-fg)">
              <CheckIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>«{file.name}» eklenir.</span>
            </li>
          ))}
          {rejected.map((item) => (
            <li key={item.file.name} className="flex items-start gap-2 text-(--status-danger-fg)">
              <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>{item.message}</span>
            </li>
          ))}
        </ul>
      </Demo>

      <Demo
        title="Galeri ve görüntüleyici"
        description="Küçük resme dokunmak tam ekran görüntüleyiciyi o fotoğrafta açar. Telefonda sağa/sola kaydırın, çimdikleyin ya da çift dokunun; yakınlaşınca sürükleyerek gezin. Her hareketin düğmesi de var: yanlarda önceki/sonraki, üstte yakınlaştır, uzaklaştır ve kapat. Masaüstünde ← →, + −, 0 ve Esc çalışır. İkinci galeri en çok dört kutu gösterir, kalanı “+2” olarak sayar."
        className="grid w-full max-w-xl gap-5"
        code={`<ImageGallery images={photos} />
<ImageGallery images={photos} maxVisible={4} className="grid-cols-4 sm:grid-cols-4 md:grid-cols-4" />

<ImageViewer
  images={photos}
  index={index}
  onIndexChange={setIndex}
  open={open}
  onOpenChange={setOpen}
/>

// photos: [{ src, alt: "Örnek fotoğraf 1", caption: "Cadde girişi · 12 Mart 2026" }, …]`}
      >
        <ImageGallery images={photos} />
        <ImageGallery images={photos} maxVisible={4} className="grid-cols-4 sm:grid-cols-4 md:grid-cols-4" />
        <div>
          <Button
            variant="outline"
            onClick={() => {
              setIndex(2);
              setOpen(true);
            }}
          >
            <ImagesIcon />
            Görüntüleyiciyi 3. fotoğrafta aç
          </Button>
        </div>
        <ImageViewer
          images={photos}
          index={index}
          onIndexChange={setIndex}
          open={open}
          onOpenChange={setOpen}
        />
      </Demo>
    </Page>
  );
}
