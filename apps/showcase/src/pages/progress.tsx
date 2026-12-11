import { Button } from "@kentos/components/ui/button";
import { Progress } from "@kentos/components/ui/progress";
import { RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { Demo, Page } from "../demo";

export function ProgressPage() {
  const [done, setDone] = useState(12);
  const total = 48;
  return (
    <Page
      title="İlerleme çubuğu"
      description="Süren bir işin ne kadarının bittiğini gösterir. Doluluk ve kota için Doluluk çubuğunu kullanın."
    >
      <Demo
        title="İlerleme çubuğu"
        description="Ne kadar kaldığı biliniyorsa value verin, yanına sayısını yazın. Çubuğun bir adı olsun (aria-label)."
        className="grid gap-4"
        code={`<Progress value={done} max={48} aria-label="Tebligat gönderimi" />`}
      >
        <div className="grid gap-2">
          <div className="flex justify-between gap-3 text-sm">
            <span className="font-medium">Tebligatlar gönderiliyor</span>
            <span className="text-muted-foreground tabular">
              {done} / {total}
            </span>
          </div>
          <Progress value={done} max={total} aria-label="Tebligat gönderimi" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={done >= total} onClick={() => setDone(Math.min(total, done + 12))}>
            12 tane daha gönder
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDone(0)}>
            <RotateCcwIcon /> Baştan başla
          </Button>
        </div>
      </Demo>

      <Demo
        title="Süresi bilinmeyen iş"
        description="value={null} çubuğu gidip gelen bir parçayla gösterir: iş sürüyor, ama ne kadar kaldığı bilinmiyor."
        className="grid gap-2"
        code={`<Progress value={null} aria-label="Rapor hazırlanıyor" />`}
      >
        <span className="font-medium text-sm">Rapor hazırlanıyor</span>
        <Progress value={null} aria-label="Rapor hazırlanıyor" />
      </Demo>

      <Demo
        title="Renk ve kalınlık"
        description="indicatorClassName dolu kısmın rengini, className kalınlığı değiştirir. Rengin anlamını yazıyla da söyleyin."
        className="grid gap-5"
        code={`<Progress value={100} aria-label="Yükleme" indicatorClassName="bg-(--status-success-solid)" />
<Progress value={38} aria-label="Yükleme" indicatorClassName="bg-(--status-danger-solid)" className="h-3" />
<Progress value={64} aria-label="Yükleme" className="h-1" />`}
      >
        <div className="grid gap-2">
          <span className="text-sm">Plan paftası yüklendi</span>
          <Progress value={100} aria-label="Plan paftası" indicatorClassName="bg-(--status-success-solid)" />
        </div>
        <div className="grid gap-2">
          <span className="text-sm">Fotoğraflar yüklenemedi, %38'de kaldı</span>
          <Progress
            value={38}
            aria-label="Fotoğraflar"
            indicatorClassName="bg-(--status-danger-solid)"
            className="h-3"
          />
        </div>
        <div className="grid gap-2">
          <span className="text-sm">İnce çubuk</span>
          <Progress value={64} aria-label="İnce çubuk" className="h-1" />
        </div>
      </Demo>
    </Page>
  );
}
