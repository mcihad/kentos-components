import { Spinner } from "@kentos/components/common/spinner";
import { Button } from "@kentos/components/ui/button";
import { useEffect, useState } from "react";
import { Demo, Page } from "../demo";

export function SpinnerPage() {
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!saving) return;
    const timer = setTimeout(() => setSaving(false), 2000);
    return () => clearTimeout(timer);
  }, [saving]);
  return (
    <Page
      title="Bekleme simgesi"
      description="Kısa bir işin sürdüğünü söyler. Sayfa yükleniyorsa içeriğin yerini tutan İskeleti, süresi bilinen işlerde İlerleme çubuğunu kullanın."
    >
      <Demo
        title="Bekleme simgesi"
        description="Rengini çevresindeki yazıdan alır, boyutu size sınıfıyla değişir. label ekran okuyucuya ne beklendiğini söyler."
        className="gap-6"
        code={`<Spinner />
<Spinner className="size-6 text-(--text-brand)" />
<Spinner className="size-8" label="Harita yükleniyor" />`}
      >
        <Spinner />
        <Spinner className="size-6 text-(--text-brand)" />
        <Spinner className="size-8" label="Harita yükleniyor" />
      </Demo>

      <Demo
        title="Yazıyla birlikte"
        description="Yanındaki yazı zaten söylüyorsa label={null} simgeyi ekran okuyucudan gizler; yazının status rolü onu okutur."
        className="grid gap-4"
        code={`<p className="flex items-center gap-2" role="status">
  <Spinner label={null} /> Kayıtlar aranıyor…
</p>`}
      >
        <p className="flex items-center gap-2 text-muted-foreground text-sm" role="status">
          <Spinner label={null} /> Kayıtlar aranıyor…
        </p>
      </Demo>

      <Demo
        title="Düğmede"
        description="Button'ın loading özelliği simgeyi kendisi koyar ve düğmeyi bekletir."
        code={`<Button loading={saving} onClick={save}>Kaydet</Button>`}
      >
        <Button loading={saving} onClick={() => setSaving(true)}>
          Kaydet
        </Button>
      </Demo>
    </Page>
  );
}
