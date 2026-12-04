import { Markdown } from "@kentos/components/common/markdown";
import { MarkdownEditor } from "@kentos/components/common/markdown-editor";
import { MarkdownViewer } from "@kentos/components/common/markdown-viewer";
import { useState } from "react";
import { Demo, Page } from "../demo";
import sample from "./markdown-sample.md?raw";

const draft = `## Haftalık özet

Bu hafta **128** başvuru sonuçlandı; ortalama süre *3,4 gün*.

- [x] Ruhsat başvuruları
- [ ] Numarataj talepleri

| Birim | Açık iş |
| --- | ---: |
| İmar | 14 |
| Emlak | 9 |

> [!TIP]
> Metni değiştirin, önizleme hemen güncellenir.`;

const report = `# Olası neden

\`odemeServisi\` zaman aşımına uğruyor. Son dağıtımdan beri bekleme süresi
**iki katına** çıktı.

## Öneri

1. İstek zaman aşımını \`10 sn\` yapın.
2. Başarısız çağrıları en fazla iki kez yineleyin.

\`\`\`ts
const yanit = await fetch(adres, { signal: AbortSignal.timeout(10_000) });
\`\`\``;

function EditableViewer() {
  const [text, setText] = useState(sample);
  return (
    <MarkdownViewer
      source={text}
      onSourceChange={setText}
      filename="ecrimisil.md"
      maxHeight="70dvh"
      className="rounded-none border-0 shadow-none"
    />
  );
}

function LiveEditor() {
  const [text, setText] = useState(draft);
  return (
    <div className="w-full">
      <MarkdownEditor
        value={text}
        onValueChange={setText}
        defaultView="split"
        headingOffset={1}
        idPrefix="taslak-"
      />
    </div>
  );
}

const parts: [string, string][] = [
  [
    "Markdown",
    "Metni dizilmiş içerik olarak çizer: başlıklar, listeler ve görev listeleri, tablolar, kod blokları, alıntılar ve uyarı kutuları.",
  ],
  [
    "MarkdownViewer",
    "Başlık, okuma süresi, Önizleme / Kaynak (ya da Düzenle) geçişi, kopyalama ve okuma yerini izleyen içindekiler listesi olan belge görüntüleyici.",
  ],
  [
    "MarkdownEditor",
    "Araç çubuklu Markdown alanı: biçimlendirme, kısayollar, sürdürülen listeler, önizleme ve durum satırı.",
  ],
  ["parseMarkdown", "Metni düz nesnelerden oluşan bir ağaca çevirir; HTML üretmez."],
];

/** The Markdown renderer and document viewer. */
export function MarkdownPage() {
  return (
    <Page
      title="Markdown"
      description="Raporlar, kılavuzlar ve notlar için Markdown görüntüleyici. Ham HTML çalıştırılmaz, betik adresleri atılır ve başka sitelerin görselleri bağlantıya dönüşür; güvenilmeyen metinle de kullanılabilir."
    >
      <Demo
        title="Belge görüntüleyici"
        description="Kendi alanında kayar; üstteki çizgi okunan miktarı, sağdaki liste bulunduğunuz bölümü gösterir. Düzenle'ye basınca kaynak, araç çubuklu bir düzenleyicide açılır; onSourceChange verilmezse salt okunur Kaynak görünümü olur."
        className="block p-0 md:p-0"
        code={`const [text, setText] = useState(kilavuz);

<MarkdownViewer source={text} onSourceChange={setText} filename="ecrimisil.md" maxHeight="70dvh" />`}
      >
        <EditableViewer />
      </Demo>
      <Demo
        title="Düzenleyici"
        description="Başlık, kalın, liste, uyarı kutusu, bağlantı, tablo ve kod araçları; ⌘B, ⌘I, ⌘E, ⌘K kısayolları. Enter listeyi sürdürür, Tab maddeyi içeri alır, geri alma çalışır. Geniş alanda önizleme yanda durur; telefonda araç çubuğu yana kayar."
        code={`<MarkdownEditor value={text} onValueChange={setText} onSave={kaydet} defaultView="split" />`}
      >
        <LiveEditor />
      </Demo>
      <Demo
        title="Kart içinde"
        description="compact görünümü yazıyı küçültür; headingOffset başlıkları sayfanın başlıklarının altına yerleştirir."
        code={`<Markdown source={analiz} variant="compact" headingOffset={2} />`}
      >
        <div className="card w-full min-w-0 max-w-xl p-4">
          <Markdown source={report} variant="compact" headingOffset={2} idPrefix="rapor-" />
        </div>
      </Demo>
      <section className="grid gap-3">
        <h2 className="font-semibold text-lg">Parçalar</h2>
        <div className="card divide-y">
          {parts.map(([name, text]) => (
            <div key={name} className="grid gap-1 px-4 py-3 sm:grid-cols-[14rem_1fr] sm:gap-4">
              <code className="font-medium text-sm">{name}</code>
              <p className="text-muted-foreground text-sm">{text}</p>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">
          İçe aktarma: <code>@kentos/components/common/markdown</code>,{" "}
          <code>@kentos/components/common/markdown-viewer</code>,{" "}
          <code>@kentos/components/common/markdown-editor</code> ve{" "}
          <code>@kentos/components/lib/markdown</code>. Dipnotlar ve ham HTML desteklenmez.
        </p>
      </section>
    </Page>
  );
}
