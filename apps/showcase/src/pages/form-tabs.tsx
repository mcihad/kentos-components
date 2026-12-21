import { AddressPicker } from "@kentos/components/common/address-picker";
import { CheckboxGroup } from "@kentos/components/common/checkbox-group";
import { RadioCard, RadioCardGroup } from "@kentos/components/common/choice-card";
import { Field } from "@kentos/components/common/field";
import { FormGroup } from "@kentos/components/common/form-layout";
import { FormTabs } from "@kentos/components/common/form-tabs";
import { NumberInput } from "@kentos/components/common/input-group";
import { PhoneInput } from "@kentos/components/common/phone-input";
import {
  WindowDialog,
  WindowDialogBody,
  WindowDialogFooter,
  WindowDialogForm,
  WindowDialogHeader,
} from "@kentos/components/common/window-dialog";
import { emptyAddress } from "@kentos/components/lib/address";
import { Button } from "@kentos/components/ui/button";
import { Input } from "@kentos/components/ui/input";
import { DropletsIcon, FileCheckIcon, MapPinIcon, PlusIcon, ReceiptTextIcon, UserIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ilcelerOf, iller, mahallelerOf } from "../address-sample";
import { Demo, Page } from "../demo";

const papers = [
  { value: "kimlik", label: "Kimlik fotokopisi" },
  { value: "tapu", label: "Tapu ya da kira sözleşmesi" },
  { value: "iskan", label: "Yapı kullanma izin belgesi" },
  { value: "dask", label: "DASK poliçesi" },
];

function SubscriptionWindow() {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState(emptyAddress);
  const [persons, setPersons] = useState<number | null>(null);
  const [given, setGiven] = useState<string[]>([]);
  const errors = checked
    ? {
        name: name.trim() ? undefined : "Ad soyadı yazın.",
        phone: phone ? undefined : "Cep telefonunu yazın.",
        persons: persons ? undefined : "Kişi sayısını yazın.",
        papers: given.length > 0 ? undefined : "En az bir belge seçin.",
      }
    : {};
  const save = () => {
    setChecked(true);
    if (!name.trim() || !phone || !persons || given.length === 0) return;
    setOpen(false);
    toast.success("Abonelik açıldı");
  };
  return (
    <>
      <Button
        onClick={() => {
          setChecked(false);
          setOpen(true);
        }}
      >
        <PlusIcon />
        Abonelik aç
      </Button>
      <WindowDialog open={open} onOpenChange={setOpen} variant="brand">
        <WindowDialogForm onSubmit={save}>
          <WindowDialogHeader icon={DropletsIcon} title="Abonelik aç" />
          <WindowDialogBody>
            <FormTabs
              label="Aboneliğin bölümleri"
              tabs={[
                {
                  id: "abone",
                  title: "Abone",
                  icon: UserIcon,
                  content: (
                    <FormGroup>
                      <Field label="Ad soyad" required error={errors.name}>
                        <Input value={name} onChange={(event) => setName(event.target.value)} />
                      </Field>
                      <Field label="Cep telefonu" required error={errors.phone}>
                        <PhoneInput value={phone} onValueChange={setPhone} />
                      </Field>
                      <Field label="E-posta" span="full">
                        <Input type="email" placeholder="Örneğin ayse@ornek.com" />
                      </Field>
                    </FormGroup>
                  ),
                },
                {
                  id: "adres",
                  title: "Adres",
                  icon: MapPinIcon,
                  content: (
                    <AddressPicker
                      value={address}
                      onValueChange={(next) => setAddress(next)}
                      ilOptions={iller}
                      ilceOptions={ilcelerOf(address.il)}
                      mahalleOptions={mahallelerOf(address.ilce)}
                    />
                  ),
                },
                {
                  id: "tarife",
                  title: "Tarife",
                  icon: ReceiptTextIcon,
                  content: (
                    <FormGroup>
                      <Field label="Kullanım" group span="full">
                        <RadioCardGroup defaultValue="konut" columns={2}>
                          <RadioCard value="konut" title="Konut" description="Ev aboneliği" />
                          <RadioCard value="ticari" title="Ticari" description="İşyeri aboneliği" />
                        </RadioCardGroup>
                      </Field>
                      <Field label="Kişi sayısı" required error={errors.persons}>
                        <NumberInput value={persons} onValueChange={setPersons} min={1} />
                      </Field>
                    </FormGroup>
                  ),
                },
                {
                  id: "belgeler",
                  title: "Belgeler",
                  icon: FileCheckIcon,
                  count: given.length || undefined,
                  content: (
                    <Field label="Verilen belgeler" labelHidden required group error={errors.papers}>
                      <CheckboxGroup
                        aria-label="Verilen belgeler"
                        variant="list"
                        options={papers}
                        value={given}
                        onValueChange={setGiven}
                      />
                    </Field>
                  ),
                },
              ]}
            />
          </WindowDialogBody>
          <WindowDialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit">Aboneliği aç</Button>
          </WindowDialogFooter>
        </WindowDialogForm>
      </WindowDialog>
    </>
  );
}

export function FormTabsPage() {
  return (
    <Page
      title="Sekmeli form"
      description="Kalabalık formu sekmelere ayırır: alanlar sıkışmadan durur, pencere alçak kalır."
    >
      <Demo
        title="Sekmeli form penceresi"
        description="Sekme, bölümünün tek başlığıdır ve uzun bölüm kayarken yukarıda kalır; tek girdinin doldurduğu sekme onun etiketidir ve yıldızını da taşır. Bütün bölümler formda durduğu için sekme değişince yazılan kaybolmaz ve pencere zıplamaz. Boş gönderin: hatalı alanların sayısı sekmede yazar, ilk hatanın sekmesi açılır ve imleç alanına gider."
        code={`<WindowDialogForm onSubmit={save}>
  <WindowDialogHeader icon={DropletsIcon} title="Abonelik aç" />
  <WindowDialogBody>
    <FormTabs
      label="Aboneliğin bölümleri"
      tabs={[
        { id: "abone", title: "Abone", icon: UserIcon, content: <FormGroup>…</FormGroup> },
        { id: "adres", title: "Adres", icon: MapPinIcon, content: <AddressPicker … /> },
        { id: "tarife", title: "Tarife", icon: ReceiptTextIcon, content: <FormGroup>…</FormGroup> },
        {
          id: "belgeler", title: "Belgeler", icon: FileCheckIcon, count: given.length || undefined,
          content: <Field label="Verilen belgeler" labelHidden required group>…</Field>,
        },
      ]}
    />
  </WindowDialogBody>
  <WindowDialogFooter>…</WindowDialogFooter>
</WindowDialogForm>`}
      >
        <SubscriptionWindow />
      </Demo>
    </Page>
  );
}
