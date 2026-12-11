// kit-lint-ignore-file hex-colour: colours as data
import { ColorPicker } from "@kentos/components/common/color-picker";
import { Field } from "@kentos/components/common/field";
import { colorSwatches, textOn } from "@kentos/components/lib/color";
import { useState } from "react";
import { Demo, Page } from "../demo";

const byName = (name: string) => colorSwatches.find((s) => s.name === name)?.value ?? null;

const categories = ["Kırmızı", "Turuncu", "Sarı", "Yeşil", "Mavi", "Mor"];
const swatches = colorSwatches.filter((s) => categories.includes(s.name));

export function ColorPickerPage() {
  const [layer, setLayer] = useState<string | null>(byName("Turkuaz"));
  const [line, setLine] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(byName("Turuncu"));
  return (
    <Page
      title="Renk seçici"
      description="Kullanıcının kendi renklendirdiği şeyler için: harita katmanı, etiket, kategori. Arayüzün renkleri tokenlardan gelir, buradan seçilmez."
    >
      <Demo
        title="Renk seçici"
        description="Hazır renklerden biri ya da başka herhangi bir renk: alandan, ton çubuğundan, koduyla ya da destekleyen tarayıcıda ekrandan. Telefonda alttan açılır."
        className="grid items-start gap-4 sm:grid-cols-2"
        code={`const [color, setColor] = useState<string | null>("#1aa6a6"); // her zaman "#rrggbb"

<Field label="Katman rengi">
  <ColorPicker value={color} onValueChange={setColor} />
</Field>

<Field label="Çizgi rengi">
  <ColorPicker value={line} onValueChange={setLine} placeholder="Katmanla aynı" clearable />
</Field>`}
      >
        <Field label="Katman rengi">
          <ColorPicker value={layer} onValueChange={setLayer} />
        </Field>
        <Field label="Çizgi rengi">
          <ColorPicker value={line} onValueChange={setLine} placeholder="Katmanla aynı" clearable />
        </Field>
      </Demo>

      <Demo
        title="Yalnız hazır renkler"
        description="custom={false} seçimi verilen renklerle sınırlar. textOn rengin üstünde okunan yazı rengini, siyah ya da beyazı verir."
        className="grid items-end gap-4 sm:grid-cols-2"
        code={`<Field label="Kategori rengi">
  <ColorPicker value={color} onValueChange={setColor} swatches={swatches} custom={false} />
</Field>

<span style={{ background: color, color: textOn(color) }}>Yol ve kaldırım</span>`}
      >
        <Field label="Kategori rengi">
          <ColorPicker value={category} onValueChange={setCategory} swatches={swatches} custom={false} />
        </Field>
        {category ? (
          <span
            className="w-fit rounded-full px-3 py-1.5 font-medium text-sm"
            style={{ background: category, color: textOn(category) }}
          >
            Yol ve kaldırım
          </span>
        ) : null}
      </Demo>
    </Page>
  );
}
