import { PictureEditor } from "@kentos/components/common/picture-editor";
import { takePagePicture } from "@kentos/components/lib/page-picture";
import {
  drawPicture,
  emptyDrawing,
  markColors,
  type PictureDrawing,
  pictureNotes,
} from "@kentos/components/lib/picture-marks";
import { saveFile } from "@kentos/components/lib/save-file";
import { Button } from "@kentos/components/ui/button";
import { CameraIcon, DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Demo, Page } from "../demo";

/** A page of some application, drawn here: a header, a list, and a card with a mistake in it. */
async function samplePicture(): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 900;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim() || "gray";
  const box = (fill: string, x: number, y: number, width: number, height: number, corner = 0) => {
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(x, y, width, height, corner);
    context.fill();
  };
  const text = (
    words: string,
    x: number,
    y: number,
    size = 20,
    fill = token("--text-strong"),
    weight = 500,
  ) => {
    context.fillStyle = fill;
    context.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
    context.fillText(words, x, y);
  };
  box(token("--surface-page"), 0, 0, 1600, 900);
  box(token("--brand-bg"), 0, 0, 1600, 60);
  text("Ruhsat başvuruları", 28, 39, 24, "white", 600);
  box(token("--surface-card"), 28, 92, 980, 780, 10);
  const rows = ["Aylin Demir", "Barış Kaya", "Ceren Aydın", "Deniz Şahin", "Emre Yıldız", "Figen Arslan"];
  rows.forEach((name, i) => {
    const y = 150 + i * 92;
    text(name, 60, y + 20, 21, undefined, 600);
    text(`Başvuru 2026/${418 - i}`, 60, y + 48, 17, token("--text-muted"));
    text(i === 2 ? "Bekliyor" : "Onaylandı", 700, y + 32, 18, token("--text-body"));
    box(token("--border-default"), 60, y + 70, 916, 1);
  });
  box(token("--surface-card"), 1036, 92, 536, 380, 10);
  text("Başvuran", 1066, 142, 24, undefined, 600);
  text("T.C. kimlik no", 1066, 200, 17, token("--text-muted"));
  text("10000000146", 1066, 228, 20);
  text("Harç", 1066, 284, 17, token("--text-muted"));
  text("1.2500,00 TL", 1066, 312, 20);
  box(token("--brand-bg"), 1066, 390, 180, 48, 8);
  text("Onayla", 1120, 421, 19, "white", 600);
  const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!file) throw new Error("encode");
  return file;
}

const drawn: PictureDrawing = {
  crop: null,
  marks: [
    { id: "m1", kind: "frame", color: markColors.red, box: { x: 1050, y: 262, width: 220, height: 66 } },
    { id: "m2", kind: "note", color: markColors.red, at: [1300, 295], text: "Tutar yanlış yazılıyor" },
    { id: "m3", kind: "arrow", color: markColors.blue, from: [1400, 560], to: [1255, 440] },
    {
      id: "m4",
      kind: "note",
      color: markColors.blue,
      at: [1330, 590],
      text: "Buna basınca hiçbir şey olmuyor",
    },
    { id: "m5", kind: "cover", box: { x: 1060, y: 208, width: 150, height: 28 } },
  ],
};

function Editor({ start }: { start: PictureDrawing }) {
  const [picture, setPicture] = useState<Blob | null>(null);
  const [drawing, setDrawing] = useState(start);
  useEffect(() => {
    void samplePicture().then(setPicture);
  }, []);
  return (
    <div className="grid w-full gap-3">
      <div className="flex h-[36rem] flex-col overflow-hidden rounded-lg border">
        {picture ? (
          <PictureEditor
            picture={picture}
            value={drawing}
            onValueChange={setDrawing}
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void takePagePicture().then((file) => {
                    setPicture(file);
                    setDrawing(emptyDrawing);
                  })
                }
              >
                <CameraIcon />
                Bu sayfa
              </Button>
            }
          />
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={!picture}
          onClick={() => {
            if (picture) void drawPicture(picture, drawing).then((file) => saveFile(file.name, file));
          }}
        >
          <DownloadIcon />
          Bitmiş resmi indir
        </Button>
        <ol className="list-inside list-decimal text-sm">
          {pictureNotes(drawing).map(({ number, text }) => (
            <li key={number}>{text}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function PictureEditorPage() {
  return (
    <Page
      title="Resim üstünde gösterme"
      description="Resmin üstüne çizer, not düşer, gizler, kırpar; resmin kendisi değişmez."
    >
      <Demo
        title="Resim düzenleyici"
        description="Kalem, ok, çerçeve, numaralı not, gizleme ve kırpma. Notlar yazı olarak da okunur. “Bu sayfa” bu sayfanın resmini alır."
        code={`const [drawing, setDrawing] = useState(emptyDrawing);

<PictureEditor picture={file} value={drawing} onValueChange={setDrawing} />

const finished = await drawPicture(file, drawing); // gizlenen yer dosyada yoktur
const words = pictureNotes(drawing); // [{ number: 1, text: "…" }]`}
      >
        <Editor start={drawn} />
      </Demo>
    </Page>
  );
}
