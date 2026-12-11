import { Field } from "@kentos/components/common/field";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Label } from "@kentos/components/ui/label";
import { Switch } from "@kentos/components/ui/switch";
import { InfoIcon } from "lucide-react";
import { useState } from "react";
import { Demo, Page } from "../demo";

export function LabelPage() {
  const [sms, setSms] = useState(true);
  return (
    <Page
      title="Etiket"
      description="Bir form kontrolünün adı. Üstüne basınca kontrol seçilir; ekran okuyucu kontrolü bu adla okur."
    >
      <Demo
        title="Etiket"
        description="htmlFor kontrolün id'siyle aynı olmalı. Formda çoğu zaman Field kullanılır: etiketi, ipucunu ve hatayı kendisi bağlar."
        className="grid items-start gap-5 sm:grid-cols-2"
        code={`<div className="grid gap-2">
  <Label htmlFor="sicil">Sicil no</Label>
  <Input id="sicil" />
</div>

<Field label="Sicil no"><Input /></Field>`}
      >
        <div className="grid gap-2">
          <Label htmlFor="l-registry">Sicil no</Label>
          <Input id="l-registry" placeholder="Label ile" />
        </div>
        <Field label="Sicil no" hint="Etiketi Field bağladı.">
          <Input placeholder="Field ile" />
        </Field>
      </Demo>

      <Demo
        title="Kontrolün yanında"
        description="Onay kutusu ve anahtarda etiket kontrolün yanında durur; basılabilir alan büyür."
        className="grid justify-items-start gap-4"
        code={`<div className="flex items-center gap-2.5">
  <Checkbox id="sms" checked={sms} onCheckedChange={setSms} />
  <Label htmlFor="sms" className="font-normal">SMS ile haber ver</Label>
</div>`}
      >
        <div className="flex items-center gap-2.5">
          <Checkbox id="l-sms" checked={sms} onCheckedChange={(v) => setSms(v === true)} />
          <Label htmlFor="l-sms" className="font-normal">
            SMS ile haber ver
          </Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Switch id="l-night" />
          <Label htmlFor="l-night" className="font-normal">
            Gece bildirim gönderme
          </Label>
        </div>
      </Demo>

      <Demo
        title="Simge ve kapalı durum"
        description="Etiketin içine simge konabilir. Kapalı kontrolün etiketi de soluk görünür: kontrol peer sınıfını taşır ve etiketten önce gelir ya da saran öğe data-disabled olur."
        className="grid items-start gap-5 sm:grid-cols-2"
        code={`<Label htmlFor="ada">
  Ada no <InfoIcon className="size-3.5 text-muted-foreground" aria-hidden />
</Label>

<div className="group" data-disabled="true">
  <Label htmlFor="parsel">Parsel no</Label>
  <Input id="parsel" disabled />
</div>`}
      >
        <div className="grid gap-2">
          <Label htmlFor="l-block">
            Ada no <InfoIcon className="size-3.5 text-muted-foreground" aria-hidden />
          </Label>
          <Input id="l-block" />
        </div>
        <div className="group grid gap-2" data-disabled="true">
          <Label htmlFor="l-parcel">Parsel no</Label>
          <Input id="l-parcel" disabled placeholder="Önce ada seçin" />
        </div>
      </Demo>
    </Page>
  );
}
