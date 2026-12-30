import { BarcodeFallback, BarcodeScanner, type PhotoState } from "@kentos/components/common/barcode-scanner";
import { Field } from "@kentos/components/common/field";
import {
  FileUpload,
  type FileUploadContext,
  type FileUploadItem,
  validateFiles,
} from "@kentos/components/common/file-upload";
import {
  ImageGallery,
  ImagePreview,
  ImageViewer,
  type ImageViewerImage,
} from "@kentos/components/common/image-viewer";
import { PdfViewer } from "@kentos/components/common/pdf-viewer";
import { PhotoCapture } from "@kentos/components/common/photo-capture";
import { type BarcodeScanFormat, barcodeFormatLabel } from "@kentos/components/lib/barcode";
import type { CapturedPhoto } from "@kentos/components/lib/photo";
import { Button } from "@kentos/components/ui/button";
import { CheckIcon, CircleAlertIcon, ImagesIcon, ScanBarcodeIcon, ScanLineIcon } from "lucide-react";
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

// Not a PDF: the viewer opens it, fails, and shows its error state.
const brokenPdf = new TextEncoder().encode("Bu dosya bir PDF değil.");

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
  const [plan, setPlan] = useState<FileUploadItem[]>([]);
  const [survey, setSurvey] = useState<FileUploadItem[]>([]);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanned, setScanned] = useState<{ value: string; format: BarcodeScanFormat } | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batch, setBatch] = useState<string[]>([]);
  const [typed, setTyped] = useState<string | null>(null);
  const [photo, setPhoto] = useState<PhotoState>("idle");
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
          çimdikleme ve çift dokunma telefonda, ok ve +/- tuşları masaüstünde çalışır.{" "}
          <code className="font-mono">BarcodeScanner</code> kamerayla barkod ve QR okur;{" "}
          <code className="font-mono">PdfViewer</code> PDF belgelerini sayfa sayfa gösterir.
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
        description="Solda saha fotoğrafları: “Fotoğraf çek” telefonda arka kamerayı açar (masaüstünde dosya seçiciyi açar). Sağda tek dosya kipi: seçilen dosya kutunun yerine geçer, “Değiştir” ya da üstüne bırakılan dosya onun yerini alır. compact ile kutu dosya satırı kadar alçaktır, dosya seçilince altındaki alanlar kaymaz. Telefonda örnekler alt alta dizilir."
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
/>

<FileUpload value={plan} onValueChange={setPlan} multiple={false} compact accept=".pdf,.dxf" />`}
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
        <div className="grid gap-(--form-gap)">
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
          <Field label="Kroki" htmlFor="files-plan">
            <FileUpload
              id="files-plan"
              value={plan}
              onValueChange={setPlan}
              multiple={false}
              compact
              accept=".pdf,.dxf"
              maxSize={20 * MB}
            />
          </Field>
        </div>
      </Demo>

      <Demo
        title="Yerini dolduran kutu"
        description="fill ile kutu, durduğu yerin yüksekliğini alır: pencerede dosyanın satırlarının geleceği yer, dosya seçilene kadar boş görünmez. Kutunun altına dosya eklenince kutu kısalır."
        className="flex h-72 w-full flex-col"
        code={`<div className="flex h-72 flex-col">
  <Field label="Ölçüm dosyası" htmlFor="survey" labelHidden grows>
    <FileUpload id="survey" value={survey} onValueChange={setSurvey} fill accept=".csv,.txt" />
  </Field>
</div>`}
      >
        <Field label="Ölçüm dosyası" htmlFor="files-survey" labelHidden grows>
          <FileUpload
            id="files-survey"
            value={survey}
            onValueChange={setSurvey}
            fill
            accept=".csv,.txt"
            maxFiles={3}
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
<ImageGallery images={photos} maxVisible={4} className="grid-cols-4" />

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
        <ImageGallery images={photos} maxVisible={4} className="grid-cols-4" />
        <div>
          <Button
            variant="outline"
            onClick={() => {
              setIndex(2);
              setOpen(true);
            }}
          >
            <ImagesIcon />
            3. fotoğrafı aç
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

      <Demo
        title="Tek görsel"
        description="Görsel kırpılmadan, yerine sığdığı kadar büyük gösterilir ve çerçevesi onu tam sarar; dokununca görüntüleyicide açılır ve yakınlaştırılır. Yüklenirken aynı yeri tutar."
        className="grid w-full max-w-xl gap-5"
        code={`<ImagePreview image={{ src, alt: "Örnek fotoğraf 1" }} />
<ImagePreview image={{ src, alt: "Örnek fotoğraf 2" }} maxHeight="10rem" />
<ImagePreview image={undefined} maxHeight="8rem" />`}
      >
        <ImagePreview image={photos[0]} />
        <ImagePreview image={photos[1]} maxHeight="10rem" />
        <ImagePreview image={undefined} maxHeight="8rem" />
      </Demo>

      <Demo
        title="Barkod ve QR okuyucu"
        description="Tarayıcının kendi BarcodeDetector'ı kodu okur (Android'de Chrome, macOS); kod çözen bir kütüphane eklenmez. Telefonda tam ekran sayfa, masaüstünde pencere açılır: kamera görüntüsü, çerçeve, kamera destekliyorsa fener ve birden çok kamera varsa kamera değiştirme düğmesi. Kamera izni verilmezse ya da kamera yoksa kodu elle yazma alanı açılır. Akış, pencere kapanınca ya da bileşen kalkınca durur. İlk düğme ilk kodda kapanır; “Seri tarama” kapanmaz, aynı kodu üst üste iki saniye içinde tekrar bildirmez."
        className="grid w-full max-w-xl gap-4"
        code={`<BarcodeScanner
  open={open}
  onOpenChange={setOpen}
  formats={["qr_code", "code_128", "ean_13"]}
  onDetect={(value, format) => setScanned({ value, format })}
/>

<BarcodeScanner open={batchOpen} onOpenChange={setBatchOpen} continuous onDetect={(value) => add(value)} />`}
      >
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setScanOpen(true)}>
            <ScanLineIcon />
            Tarayıcıyı aç
          </Button>
          <Button variant="outline" onClick={() => setBatchOpen(true)}>
            <ScanBarcodeIcon />
            Seri tarama
          </Button>
        </div>
        <p className="text-sm" aria-live="polite">
          {scanned
            ? `Okunan kod: ${scanned.value} (${barcodeFormatLabel(scanned.format)})`
            : "Henüz kod okunmadı."}
        </p>
        {batch.length > 0 ? (
          <ul className="grid gap-1 text-sm" aria-label="Seri taramada okunanlar">
            {batch.map((value, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the same code may be read twice
              <li key={i} className="tabular">
                {value}
              </li>
            ))}
          </ul>
        ) : null}
        <BarcodeScanner
          open={scanOpen}
          onOpenChange={setScanOpen}
          formats={["qr_code", "code_128", "ean_13"]}
          onDetect={(value, format) => setScanned({ value, format })}
        />
        <BarcodeScanner
          open={batchOpen}
          onOpenChange={setBatchOpen}
          continuous
          onDetect={(value) => setBatch((list) => [...list, value])}
        />
      </Demo>

      <Demo
        title="Kamera yoksa: elle yazma ve fotoğraf"
        description="Tarayıcıda kamera izni verilmediğinde, kamera bulunamadığında ya da sayfa güvenli bağlantıda açılmadığında okuyucu bu görünüme geçer: ne olduğunu ve ne yapılacağını söyleyen bir uyarı, kodu yazma alanı ve (tarayıcı BarcodeDetector'ı varsa) “Fotoğraftan oku”. Telefonda bu düğme kamera uygulamasını açar, çekilen fotoğraftaki kod okunur. BarcodeFallback tek başına da kullanılabilir. Sağdaki: tarayıcı kodu hiç okuyamıyorsa."
        className="grid w-full max-w-4xl items-start gap-6 md:grid-cols-2"
        code={`<BarcodeFallback problem="denied" onSubmit={useCode} onPhoto={readPhoto} photoState={photoState} />

<BarcodeFallback problem="no-reader" onSubmit={useCode} />`}
      >
        <div className="grid content-start gap-3">
          <BarcodeFallback
            problem="denied"
            onSubmit={(code) => setTyped(code)}
            onPhoto={() => setPhoto("none")}
            photoState={photo}
          />
          <p className="text-sm" aria-live="polite">
            {typed ? `Yazılan kod: ${typed}` : "Henüz kod yazılmadı."}
          </p>
        </div>
        <BarcodeFallback problem="no-reader" onSubmit={(code) => setTyped(code)} />
      </Demo>

      <Demo
        title="PDF görüntüleyici"
        description="Sayfalar alt alta akar ve yalnızca görünür olanlar çizilir; pdf.js, belge ilk açıldığında ayrı bir parça olarak yüklenir. Telefonda sayfa genişliğe sığar, araç çubuğu altta ve düğmeler 40 px'tir; iki parmakla çimdikleyerek yakınlaşılır, düğmeler aynı işi yapar. Masaüstünde araç çubuğu üstte, Ctrl + tekerlek ya da dokunmatik yüzey çimdiği yakınlaştırır; çerçeveye odaklanınca + − 0 tuşları da çalışır. “n / N” sayacı kaydırmayı izler, ok düğmeleri sayfa atlar."
        className="grid w-full max-w-3xl gap-3"
        code={`<PdfViewer
  src="/ornek-belge.pdf"
  fileName="ornek-belge.pdf"
  className="max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0"
/>`}
      >
        <PdfViewer
          src="/ornek-belge.pdf"
          fileName="ornek-belge.pdf"
          className="max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0"
        />
      </Demo>

      <Demo
        title="PDF açılamadığında"
        description="Bozuk ya da PDF olmayan bir dosya: ne olduğunu söyleyen bir cümle, Yeniden dene ve indirme bağlantısı. Araç çubuğu bu durumda gösterilmez."
        className="grid w-full max-w-3xl gap-3"
        code={`<PdfViewer
  src={bytes}
  downloadUrl="/ornek-belge.pdf"
  fileName="ornek-belge.pdf"
  className="h-80"
/>`}
      >
        <PdfViewer
          src={brokenPdf}
          downloadUrl="/ornek-belge.pdf"
          fileName="ornek-belge.pdf"
          className="h-80 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0"
        />
      </Demo>
      <PhotoCaptureDemo />
    </Page>
  );
}

// Two photos "taken" earlier, so the tiles show without a camera.
const fieldPhotos: CapturedPhoto[] = [3, 4].map((n, i) => ({
  id: `saha-${n}`,
  file: new File([], `saha-${n}.jpg`, { type: "image/jpeg" }),
  url: samplePhoto(n),
  takenAt: new Date(2026, 11, 10, 14, 32 + i * 3),
  location: { lat: 40.18284, lng: 29.06102, accuracy: 8 },
}));

function PhotoCaptureDemo() {
  const [photos, setPhotos] = useState<CapturedPhoto[]>(fieldPhotos);
  return (
    <Demo
      title="Saha fotoğrafı"
      description="PhotoCapture zabıta tutanağı ve saha denetimi için fotoğraf toplar. Telefonda “Fotoğraf çek” doğrudan arka kamerayı açar. Tarayıcı konum izni ister; alınan saat, konum (doğruluğuyla) ve not fotoğrafın altına bir şerit olarak yazılır, böylece kanıt dosyayla birlikte gider. Fotoğraf yüklemeden önce uzun kenarı 2048 piksele küçültülür. Konum alınamazsa nedeni yazılır ve fotoğrafa yalnızca saat basılır. Kutucuklar tam ekran görüntüleyicide açılır; × ile kaldırılır. Fotoğraflar uygulamanın durumudur: yüklenecek dosya photo.file'dır."
      className="grid w-full max-w-xl"
      code={`<PhotoCapture value={photos} onValueChange={setPhotos} note="Zabıta · Tutanak 2026/118" max={6} />
// Yükleme: photos.map((p) => p.file)`}
    >
      <PhotoCapture value={photos} onValueChange={setPhotos} note="Zabıta · Tutanak 2026/118" max={6} />
    </Demo>
  );
}
