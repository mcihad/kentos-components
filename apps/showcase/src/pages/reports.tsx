import { ReportParameterForm, useReportParameterForm } from "@kentos/components/common/report-parameter-form";
import { ReportViewer } from "@kentos/components/common/report-viewer";
import { Button } from "@kentos/components/ui/button";
import { useMemo, useState } from "react";
import { Demo, Page } from "../demo";
import { createSampleReportApi } from "./report-sample";

function ViewerDemo() {
  const [opened, setOpened] = useState<string | null>(null);
  const api = useMemo(
    () =>
      createSampleReportApi((code, values) =>
        setOpened(
          `${code} · ${Object.entries(values)
            .map(([k, v]) => `${k}=${v}`)
            .join(", ")}`,
        ),
      ),
    [],
  );
  return (
    <div className="grid w-full gap-2">
      <div className="h-[min(44rem,85svh)] overflow-hidden rounded-lg border max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
        <ReportViewer
          api={api}
          code="GELIR-01"
          initialValues={{ ilce: "Nilüfer" }}
          shareUrl="https://portal.example/rapor/GELIR-01?p_ilce=Nil%C3%BCfer"
        />
      </div>
      <p aria-live="polite" className="text-muted-foreground text-xs">
        {opened ? `Bağlantı: ${opened}` : "Özet sayfasındaki ilçe adlarına dokunmak başka bir raporu açar."}
      </p>
    </div>
  );
}

function FormDemo() {
  const [api, setApi] = useState(() => createSampleReportApi());
  const form = useReportParameterForm({ api, code: "GELIR-01" });
  const [ran, setRan] = useState<string | null>(null);
  return (
    <div className="grid w-full grid-cols-1 gap-3 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="flex h-[36rem] flex-col overflow-hidden rounded-lg border">
        <ReportParameterForm
          state={form}
          onRun={async () => {
            const answer = await form.settle();
            form.reveal();
            if (answer?.valid) setRan(JSON.stringify(form.getValues(), null, 2));
          }}
          className="flex-1"
        />
      </div>
      <div className="flex min-w-0 flex-col items-start gap-3">
        <pre className="relative min-h-24 w-full flex-1 overflow-auto rounded-lg border bg-(--surface-muted) p-3 font-mono text-xs">
          {ran ?? JSON.stringify(form.values, null, 2)}
        </pre>
        <Button variant="outline" size="sm" onClick={() => setApi(createSampleReportApi())}>
          Oturumu yenile
        </Button>
      </div>
    </div>
  );
}

export function ReportsPage() {
  return (
    <Page
      title="Rapor görüntüleyici"
      description={
        <>
          <code className="font-mono">ReportViewer</code> KentOS Rapor servisinin ürettiği raporları gösterir:
          parametre formu, sayfalı belge, küçük resimler, içindekiler, belgede arama, açılır satırlar, sütun
          sıralama, dışa aktarma ve yazdırma. Servisle yalnızca{" "}
          <code className="font-mono">ReportViewerApi</code> arayüzü üzerinden konuşur; HTTP bağdaştırıcısını
          uygulama verir. <code className="font-mono">ReportParameterForm</code> aynı formu tek başına çizer.
        </>
      }
    >
      <Demo
        title="Görüntüleyici"
        description="Masaüstünde parametreler solda bir panelde, sayfa araçları üstte; panel düğmesiyle kapanır ve tercih hatırlanır. İlçe boşken rapor kuyruğa girer ve ilerleme gösterilir. Mahalle satırlarına dokunmak kırılımı açar, sütun başlıkları sıralar. Telefonda parametreler tam ekran bir sayfada açılır; altta Parametreler / Çalıştır / Dışa aktar çubuğu durur, sayfalar kaydırarak değişir, küçük resim, içindekiler ve arama alttan açılan sayfadadır. Klavye: ←/→ sayfa, +/− yakınlaştırma, F tam ekran."
        code={`const api = createPortalApi({ baseUrl: "/api/reports" }); // kentos-report paketinden

<div className="h-[44rem]">
  <ReportViewer
    api={api}
    code="GELIR-01"
    initialValues={{ ilce: "Nilüfer" }}
    shareUrl={location.href}
    onError={(error) => toast.error(error.message)}
  />
</div>`}
      >
        <ViewerDemo />
      </Demo>

      <Demo
        title="Parametre formu tek başına"
        description="Kuralları sunucu belirler: her değişiklik sunucuya gider ve form yeniden çizilir (ilçe değişince mahalle listesi yenilenir, hazır dönemleri sunucu hesaplar). Zorunlu alanın hatası çalıştırmayı deneyince görünür. Kayıtlı değerler şeridi son çalıştırmayı ve setleri uygular; “Bu değerleri kaydet” yeni set açar. “Oturumu yenile” uygulamanın api'yi yeniden kurmasını gösterir: değerler ve o sırada yazılan metin kalır. Telefonda seçiciler alttan açılır."
        code={`const form = useReportParameterForm({ api, code: "GELIR-01" });

<ReportParameterForm
  state={form}
  onRun={async () => {
    const answer = await form.settle(); // the edit still on its way
    form.reveal();
    if (answer?.valid) run(form.getValues());
  }}
/>`}
      >
        <FormDemo />
      </Demo>
    </Page>
  );
}
