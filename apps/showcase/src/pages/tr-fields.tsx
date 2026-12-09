import { AddressPicker } from "@kentos/components/common/address-picker";
import { DescriptionItem, DescriptionList } from "@kentos/components/common/description-list";
import { Field } from "@kentos/components/common/field";
import { IbanInput, ibanMessages } from "@kentos/components/common/iban-input";
import { PhoneInput, phoneMessages } from "@kentos/components/common/phone-input";
import { TcknInput, tcknMessages } from "@kentos/components/common/tckn-input";
import {
  type AddressNames,
  type AddressPart,
  type AddressValue,
  emptyAddress,
  formatAddress,
} from "@kentos/components/lib/address";
import {
  formatIban,
  type IbanProblem,
  ibanBankCode,
  ibanProblem,
  maskIban,
  normalizeIban,
} from "@kentos/components/lib/iban";
import {
  formatPhone,
  isMobilePhone,
  maskPhone,
  type PhoneProblem,
  parsePhone,
  phoneE164,
  phoneProblem,
} from "@kentos/components/lib/phone";
import { maskTckn, parseTckn, type TcknProblem, tcknProblem } from "@kentos/components/lib/tckn";
import { Button } from "@kentos/components/ui/button";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ilcelerOf, iller, mahallelerOf, namesOf, wait } from "../address-sample";
import { Demo, Page } from "../demo";

const shown = (value: string) => (value ? `Değer: ${value}` : "Değer: boş");
const yesNo = (value: boolean) => (value ? "Evet" : "Hayır");

/** Phone, TC kimlik no and IBAN fields, and the helpers behind them. */
export function TrFieldsPage() {
  const [phone, setPhone] = useState("5321234567");
  const [phoneIssue, setPhoneIssue] = useState<PhoneProblem | null>(null);
  const [phoneBad, setPhoneBad] = useState("53212");
  const [phoneBadIssue, setPhoneBadIssue] = useState<PhoneProblem | null>(() => phoneProblem("53212"));
  const [phoneEmpty, setPhoneEmpty] = useState("");
  const [phoneEmptyIssue, setPhoneEmptyIssue] = useState<PhoneProblem | null>(null);

  const [tckn, setTckn] = useState("10000000146");
  const [tcknIssue, setTcknIssue] = useState<TcknProblem | null>(null);
  const [tcknBad, setTcknBad] = useState("10000000145");
  const [tcknBadIssue, setTcknBadIssue] = useState<TcknProblem | null>(() => tcknProblem("10000000145"));
  const [tcknEmpty, setTcknEmpty] = useState("");
  const [tcknEmptyIssue, setTcknEmptyIssue] = useState<TcknProblem | null>(null);

  const [iban, setIban] = useState("TR330006100519786457841326");
  const [ibanIssue, setIbanIssue] = useState<IbanProblem | null>(null);
  const [ibanBad, setIbanBad] = useState("TR330006100519786457841327");
  const [ibanBadIssue, setIbanBadIssue] = useState<IbanProblem | null>(() =>
    ibanProblem("TR330006100519786457841327"),
  );
  const [ibanEmpty, setIbanEmpty] = useState("");
  const [ibanEmptyIssue, setIbanEmptyIssue] = useState<IbanProblem | null>(null);

  // What the helpers say about one text each, computed here so the table is always true.
  const phoneText = "+90 (532) 123-45-67";
  const tcknText = "100 000 001 46";
  const ibanText = "tr33 0006 1005 1978 6457 8413 26";

  return (
    <Page
      title="Kimlik ve iletişim alanları"
      description={
        <>
          <code className="font-mono">PhoneInput</code>, <code className="font-mono">TcknInput</code> ve{" "}
          <code className="font-mono">IbanInput</code> değeri düz metin olarak verir (10 hane, 11 hane,
          “TR…”); ekranda ise boşluklarla yazar. İmleç yerinde kalır, yapıştırılan değer hangi biçimde olursa
          olsun okunur. Hata mesajı <code className="font-mono">Field</code> ile gösterilir. Adres için{" "}
          <code className="font-mono">AddressPicker</code>: il, ilçe ve mahalle art arda seçilir, sokak ve
          bina bilgisi yazılır.
        </>
      }
    >
      <Demo
        title="Telefon numarası"
        description="Değer 10 hanelidir (başında 0 yok); ekranda “0532 123 45 67” görünür. “+90 532 123 45 67” ya da “(0532) 123-45-67” yapıştırılabilir; “+90” harf harf de yazılabilir (ilk rakamda metin “05…” biçimine geçer). Telefonda telefon tuş takımı açılır ve tarayıcı numarayı doldurabilir. Hata alandan çıkınca görünür, yazmaya başlayınca kalkar."
        className="grid w-full max-w-xl gap-4 sm:grid-cols-2"
        code={`<Field label="Cep telefonu" htmlFor="tr-phone" hint="Değer: …" error={phoneIssue ? phoneMessages[phoneIssue] : undefined}>
  <PhoneInput id="tr-phone" value={phone} onValueChange={setPhone} onValidityChange={setPhoneIssue} />
</Field>
<Field label="Eksik numara" htmlFor="tr-phone-bad" error={phoneBadIssue ? phoneMessages[phoneBadIssue] : undefined}>
  <PhoneInput id="tr-phone-bad" value={phoneBad} onValueChange={setPhoneBad} onValidityChange={setPhoneBadIssue} validateOn="mount" />
</Field>
<Field label="Telefon" htmlFor="tr-phone-empty" error={…}>
  <PhoneInput id="tr-phone-empty" value={phoneEmpty} onValueChange={setPhoneEmpty} onValidityChange={setPhoneEmptyIssue} placeholder="05xx xxx xx xx" />
</Field>
<Field label="Kayıtlı telefon" htmlFor="tr-phone-off">
  <PhoneInput id="tr-phone-off" value="2121234567" disabled />
</Field>`}
      >
        <Field
          label="Cep telefonu"
          htmlFor="tr-phone"
          hint={shown(phone)}
          error={phoneIssue ? phoneMessages[phoneIssue] : undefined}
        >
          <PhoneInput id="tr-phone" value={phone} onValueChange={setPhone} onValidityChange={setPhoneIssue} />
        </Field>
        <Field
          label="Eksik numara"
          htmlFor="tr-phone-bad"
          error={phoneBadIssue ? phoneMessages[phoneBadIssue] : undefined}
        >
          <PhoneInput
            id="tr-phone-bad"
            value={phoneBad}
            onValueChange={setPhoneBad}
            onValidityChange={setPhoneBadIssue}
            validateOn="mount"
          />
        </Field>
        <Field
          label="Telefon"
          htmlFor="tr-phone-empty"
          hint={shown(phoneEmpty)}
          error={phoneEmptyIssue ? phoneMessages[phoneEmptyIssue] : undefined}
        >
          <PhoneInput
            id="tr-phone-empty"
            value={phoneEmpty}
            onValueChange={setPhoneEmpty}
            onValidityChange={setPhoneEmptyIssue}
            placeholder="05xx xxx xx xx"
          />
        </Field>
        <Field label="Kayıtlı telefon" htmlFor="tr-phone-off">
          <PhoneInput id="tr-phone-off" value="2121234567" disabled />
        </Field>
      </Demo>

      <Demo
        title="TC kimlik numarası"
        description="Yalnızca rakam alınır, en çok 11 hane. “100 000 001 46” gibi gruplu yapıştırma okunur. Kontrol hanesi alandan çıkınca doğrulanır; hata nedeni (hane sayısı, baştaki 0, kontrol hanesi) uygulamaya bildirilir."
        className="grid w-full max-w-xl gap-4 sm:grid-cols-2"
        code={`<Field label="TC kimlik no" htmlFor="tr-tckn" hint="Değer: …" error={tcknIssue ? tcknMessages[tcknIssue] : undefined}>
  <TcknInput id="tr-tckn" value={tckn} onValueChange={setTckn} onValidityChange={setTcknIssue} />
</Field>
<Field label="Hatalı numara" htmlFor="tr-tckn-bad" error={tcknBadIssue ? tcknMessages[tcknBadIssue] : undefined}>
  <TcknInput id="tr-tckn-bad" value={tcknBad} onValueChange={setTcknBad} onValidityChange={setTcknBadIssue} validateOn="mount" />
</Field>
<Field label="Vatandaş" htmlFor="tr-tckn-empty" error={…}>
  <TcknInput id="tr-tckn-empty" value={tcknEmpty} onValueChange={setTcknEmpty} onValidityChange={setTcknEmptyIssue} placeholder="11 haneli kimlik no" />
</Field>
<Field label="Kayıtlı kimlik no" htmlFor="tr-tckn-off">
  <TcknInput id="tr-tckn-off" value="10000000146" disabled />
</Field>`}
      >
        <Field
          label="TC kimlik no"
          htmlFor="tr-tckn"
          hint={shown(tckn)}
          error={tcknIssue ? tcknMessages[tcknIssue] : undefined}
        >
          <TcknInput id="tr-tckn" value={tckn} onValueChange={setTckn} onValidityChange={setTcknIssue} />
        </Field>
        <Field
          label="Hatalı numara"
          htmlFor="tr-tckn-bad"
          error={tcknBadIssue ? tcknMessages[tcknBadIssue] : undefined}
        >
          <TcknInput
            id="tr-tckn-bad"
            value={tcknBad}
            onValueChange={setTcknBad}
            onValidityChange={setTcknBadIssue}
            validateOn="mount"
          />
        </Field>
        <Field
          label="Vatandaş"
          htmlFor="tr-tckn-empty"
          hint={shown(tcknEmpty)}
          error={tcknEmptyIssue ? tcknMessages[tcknEmptyIssue] : undefined}
        >
          <TcknInput
            id="tr-tckn-empty"
            value={tcknEmpty}
            onValueChange={setTcknEmpty}
            onValidityChange={setTcknEmptyIssue}
            placeholder="11 haneli kimlik no"
          />
        </Field>
        <Field label="Kayıtlı kimlik no" htmlFor="tr-tckn-off">
          <TcknInput id="tr-tckn-off" value="10000000146" disabled />
        </Field>
      </Demo>

      <Demo
        title="IBAN"
        description="“TR” alanın başında sabittir; 24 hane dörderli gruplanır. “TR33 0006 …” biçiminde, boşluklu ya da küçük harfli yapıştırılan IBAN okunur, başka ülkenin IBAN'ı alınmaz. Kontrol hanesi (mod 97) alandan çıkınca doğrulanır. 360px genişlikte 24 hane alana sığar."
        className="grid w-full max-w-xl gap-4"
        code={`<Field label="IBAN" htmlFor="tr-iban" hint="Değer: …" error={ibanIssue ? ibanMessages[ibanIssue] : undefined}>
  <IbanInput id="tr-iban" value={iban} onValueChange={setIban} onValidityChange={setIbanIssue} />
</Field>
<Field label="Hatalı IBAN" htmlFor="tr-iban-bad" error={ibanBadIssue ? ibanMessages[ibanBadIssue] : undefined}>
  <IbanInput id="tr-iban-bad" value={ibanBad} onValueChange={setIbanBad} onValidityChange={setIbanBadIssue} validateOn="mount" />
</Field>
<Field label="Alıcı IBAN" htmlFor="tr-iban-empty" error={…}>
  <IbanInput id="tr-iban-empty" value={ibanEmpty} onValueChange={setIbanEmpty} onValidityChange={setIbanEmptyIssue} placeholder="00 0000 0000 0000 0000 0000 00" />
</Field>
<Field label="Kayıtlı IBAN" htmlFor="tr-iban-off">
  <IbanInput id="tr-iban-off" value="TR330006100519786457841326" disabled />
</Field>`}
      >
        <Field
          label="IBAN"
          htmlFor="tr-iban"
          hint={shown(iban)}
          error={ibanIssue ? ibanMessages[ibanIssue] : undefined}
        >
          <IbanInput id="tr-iban" value={iban} onValueChange={setIban} onValidityChange={setIbanIssue} />
        </Field>
        <Field
          label="Hatalı IBAN"
          htmlFor="tr-iban-bad"
          error={ibanBadIssue ? ibanMessages[ibanBadIssue] : undefined}
        >
          <IbanInput
            id="tr-iban-bad"
            value={ibanBad}
            onValueChange={setIbanBad}
            onValidityChange={setIbanBadIssue}
            validateOn="mount"
          />
        </Field>
        <Field
          label="Alıcı IBAN"
          htmlFor="tr-iban-empty"
          hint={shown(ibanEmpty)}
          error={ibanEmptyIssue ? ibanMessages[ibanEmptyIssue] : undefined}
        >
          <IbanInput
            id="tr-iban-empty"
            value={ibanEmpty}
            onValueChange={setIbanEmpty}
            onValidityChange={setIbanEmptyIssue}
            placeholder="00 0000 0000 0000 0000 0000 00"
          />
        </Field>
        <Field label="Kayıtlı IBAN" htmlFor="tr-iban-off">
          <IbanInput id="tr-iban-off" value="TR330006100519786457841326" disabled />
        </Field>
      </Demo>

      <AddressDemo />
      <AddressLoaderDemo />
      <AddressRequiredDemo />

      <Demo
        title="Yardımcı işlevler"
        description="Alanların arkasındaki kurallar düz işlevlerdir: okuma, biçimlendirme, doğrulama ve KVKK için maskeleme. Aşağıdaki değerler işlevlerin gerçek çıktısıdır; telefonda etiket ile değer alt alta durur."
        className="grid w-full max-w-xl gap-8"
        code={`parsePhone("+90 (532) 123-45-67")   // "5321234567"
formatPhone("+90 (532) 123-45-67")  // "0532 123 45 67"
phoneE164("+90 (532) 123-45-67")    // "+905321234567"
maskPhone("+90 (532) 123-45-67")    // "0532 *** ** 67"
isMobilePhone("+90 (532) 123-45-67") // true
phoneProblem("0532 123 45")         // "length"

parseTckn("100 000 001 46")         // "10000000146"
tcknProblem("100 000 001 46")       // null
maskTckn("100 000 001 46")          // "100******46"
tcknProblem("10000000145")          // "checksum"

normalizeIban("tr33 0006 1005 1978 6457 8413 26") // "TR330006100519786457841326"
formatIban("tr33 0006 1005 1978 6457 8413 26")    // "TR33 0006 1005 1978 6457 8413 26"
ibanBankCode("tr33 0006 1005 1978 6457 8413 26")  // "00061"
maskIban("tr33 0006 1005 1978 6457 8413 26")      // "TR33 **** **** **** **** **13 26"
ibanProblem("TR330006100519786457841327")         // "checksum"`}
      >
        <div className="grid min-w-0 content-start gap-2">
          <p className="font-medium text-sm">Telefon: “{phoneText}”</p>
          <DescriptionList layout="rows" divided labelWidth="7rem">
            <DescriptionItem label="parsePhone" mono>
              {parsePhone(phoneText)}
            </DescriptionItem>
            <DescriptionItem label="formatPhone" mono>
              {formatPhone(phoneText)}
            </DescriptionItem>
            <DescriptionItem label="phoneE164" mono>
              {phoneE164(phoneText) ?? "null"}
            </DescriptionItem>
            <DescriptionItem label="maskPhone" mono>
              {maskPhone(phoneText)}
            </DescriptionItem>
            <DescriptionItem label="isMobilePhone">{yesNo(isMobilePhone(phoneText))}</DescriptionItem>
            <DescriptionItem label="phoneProblem" hint="“0532 123 45” için" mono>
              {phoneProblem("0532 123 45") ?? "null"}
            </DescriptionItem>
          </DescriptionList>
        </div>
        <div className="grid min-w-0 content-start gap-2">
          <p className="font-medium text-sm">TC kimlik no: “{tcknText}”</p>
          <DescriptionList layout="rows" divided labelWidth="7rem">
            <DescriptionItem label="parseTckn" mono>
              {parseTckn(tcknText)}
            </DescriptionItem>
            <DescriptionItem label="tcknProblem" mono>
              {tcknProblem(tcknText) ?? "null"}
            </DescriptionItem>
            <DescriptionItem label="maskTckn" mono>
              {maskTckn(tcknText)}
            </DescriptionItem>
            <DescriptionItem label="tcknProblem" hint="“10000000145” için" mono>
              {tcknProblem("10000000145") ?? "null"}
            </DescriptionItem>
          </DescriptionList>
        </div>
        <div className="grid min-w-0 content-start gap-2">
          <p className="font-medium text-sm">IBAN: “{ibanText}”</p>
          <DescriptionList layout="rows" divided labelWidth="7rem">
            <DescriptionItem label="normalizeIban" mono>
              {normalizeIban(ibanText)}
            </DescriptionItem>
            <DescriptionItem label="formatIban" mono>
              {formatIban(ibanText)}
            </DescriptionItem>
            <DescriptionItem label="ibanBankCode" mono>
              {ibanBankCode(ibanText) ?? "null"}
            </DescriptionItem>
            <DescriptionItem label="maskIban" mono>
              {maskIban(ibanText)}
            </DescriptionItem>
            <DescriptionItem label="ibanProblem" hint="“…1327” için" mono>
              {ibanProblem("TR330006100519786457841327") ?? "null"}
            </DescriptionItem>
          </DescriptionList>
        </div>
      </Demo>
    </Page>
  );
}

const oneLine = (value: AddressValue, names: AddressNames) => (
  <p className="min-w-0 text-sm [overflow-wrap:anywhere]">
    <span className="text-muted-foreground">Tek satır: </span>
    <span className="font-medium text-strong">{formatAddress(value, names) || "—"}</span>
  </p>
);

/** The cascade with lists given as arrays, and the address written as one line. */
function AddressDemo() {
  const [address, setAddress] = useState<AddressValue>({
    il: "16",
    ilce: "nilufer",
    mahalle: "nilufer-ataturk",
    sokak: "12",
    binaNo: "4",
    daire: "3",
    postaKodu: "",
  });
  const [names, setNames] = useState<AddressNames>(() => namesOf(address));
  return (
    <Demo
      title="Adres"
      description="İl, ilçe ve mahalle art arda seçilir: üstteki boş olan liste kapalıdır, üstteki değişince altındakiler temizlenir (yazılan sokak ve bina bilgisi kalır). Her seçici aranabilir; ilçe listesinde “nilufer” yazınca “Nilüfer” bulunur. Telefonda tek sütundur ve seçiciler alttan açılan arama sayfası olur. Yerleşim ekranın değil alanın kendi genişliğine bakar: 36rem'den itibaren il, ilçe ve mahalle yan yana gelir (sokak tam satırdır, bina no, daire ve posta kodu altında üç sütundur); 42rem'den itibaren sokak ile üç küçük alan tek satırda toplanır. Dar bir iletişim kutusu geniş ekranda bile tek sütun kalır. Değer yalnızca kimlikleri ve yazılan metni taşır; onValueChange adları da verir, formatAddress onlarla tek satır adres yazar. Örnekte listeler dizi olarak verilir (uygulama seçilen il için ilçeleri süzer)."
      className="grid w-full max-w-3xl gap-4"
      code={`const [address, setAddress] = useState(emptyAddress);
const [names, setNames] = useState({});

<AddressPicker
  value={address}
  onValueChange={(next, nextNames) => {
    setAddress(next);
    setNames(nextNames); // { il: "Bursa", ilce: "Nilüfer", mahalle: "Atatürk" }
  }}
  ilOptions={iller}                          // { id, name }[]
  ilceOptions={ilcelerOf(address.il)}        // the ilçeler of the chosen il
  mahalleOptions={mahallelerOf(address.ilce)}
/>
formatAddress(address, names)
// "Atatürk Mah. 12. Sok. No: 4 D: 3, Nilüfer/Bursa"`}
    >
      <AddressPicker
        value={address}
        onValueChange={(next, nextNames) => {
          setAddress(next);
          setNames(nextNames);
        }}
        ilOptions={iller}
        ilceOptions={ilcelerOf(address.il)}
        mahalleOptions={mahallelerOf(address.ilce)}
      />
      {oneLine(address, names)}
    </Demo>
  );
}

/** The ilçe and mahalle lists fetched per parent: a delay, and one list that fails first. */
function AddressLoaderDemo() {
  const [address, setAddress] = useState<AddressValue>({ ...emptyAddress, il: "06", ilce: "cankaya" });
  const [names, setNames] = useState<AddressNames>(() => namesOf(address));
  const failures = useRef(0);
  // Ankara's ilçeler fail the first time, as a server that is not up yet would.
  const loadIlceler = async (ilId: string) => {
    const fails = ilId === "06" && failures.current === 0;
    await wait(900);
    if (fails) {
      failures.current += 1;
      throw new Error("Sunucu yanıt vermedi");
    }
    return ilcelerOf(ilId);
  };
  const loadMahalleler = async (ilceId: string) => {
    await wait(700);
    return mahallelerOf(ilceId);
  };
  return (
    <Demo
      title="Adres: listeler sunucudan"
      description="ilceOptions ve mahalleOptions bir üst kimliği alan async işlev de olabilir: seçim yapılınca işlev çağrılır, gelene kadar alan “yükleniyor” der, yüklenen liste aynı üst için tekrar istenmez. İşlev hata verirse alanın altında hata ve “Yeniden dene” düğmesi çıkar. Örnekte bir düzenleme formu gibi il Ankara ve ilçe Çankaya seçili açılır: liste gelene kadar ilçe alanı “İlçe listesi yükleniyor…” der, 0,9 sn sonra ilk istek hata verir (seçili ilçe adı yerine hata görünür), “Yeniden dene” ile liste gelir, odak ilçe alanına döner ve “Çankaya” görünür. Başka bir il seçerek gecikmeyi görün; mahalle listesi 0,7 sn sürer. Telefonda hata satırı alanın altında tam genişlikte, düğmesi 36px yüksekliktedir."
      className="grid w-full max-w-3xl gap-4"
      code={`<AddressPicker
  value={address}
  onValueChange={(next, nextNames) => { setAddress(next); setNames(nextNames); }}
  ilOptions={iller}
  ilceOptions={(ilId) => api.ilceler(ilId)}        // Promise<{ id, name }[]>
  mahalleOptions={(ilceId) => api.mahalleler(ilceId)}
/>`}
    >
      <AddressPicker
        value={address}
        onValueChange={(next, nextNames) => {
          setAddress(next);
          setNames(nextNames);
        }}
        ilOptions={iller}
        ilceOptions={loadIlceler}
        mahalleOptions={loadMahalleler}
      />
      {oneLine(address, names)}
    </Demo>
  );
}

const addressRequired: AddressPart[] = ["il", "ilce", "mahalle", "sokak", "binaNo"];
const addressProblems: Partial<Record<AddressPart, string>> = {
  il: "İl seçin.",
  ilce: "İlçe seçin.",
  mahalle: "Mahalle seçin.",
  sokak: "Sokak veya cadde yazın.",
  binaNo: "Bina numarasını yazın.",
};

/** What is missing, as messages for `errors`. */
function missingParts(value: AddressValue) {
  const errors: Partial<Record<AddressPart, string>> = {};
  for (const part of addressRequired) {
    const v = value[part];
    if (v === null || v.trim() === "") errors[part] = addressProblems[part];
  }
  return errors;
}

/** Required marks and a message per part. */
function AddressRequiredDemo() {
  const [address, setAddress] = useState<AddressValue>({ ...emptyAddress, il: "34" });
  // Shown from the start, as after a first attempt to save; they go as the parts are filled.
  const errors = missingParts(address);
  return (
    <Demo
      title="Adres: zorunlu alanlar ve hata mesajları"
      description="required yıldızla işaretler (ekran okuyucu “zorunlu” der): true; il, ilçe, mahalle, sokak ve bina no'yu, bir dizi ise yalnız sayılan parçaları. errors her parça için Field hata mesajını verir ve alanı kırmızı çerçeveler; mesajlar uygulamanın doğrulamasından gelir, bu yüzden düzelince kendiliğinden kalkar. Örnekte kaydet denenmiş gibi açılır; İstanbul seçili, kalan zorunlu alanlar boş. Telefonda mesajlar alanların hemen altındadır; “Adresi kaydet” altta tam genişliktedir."
      className="grid w-full max-w-3xl gap-4"
      code={`<AddressPicker
  value={address}
  onValueChange={setAddress}
  ilOptions={iller}
  ilceOptions={ilcelerOf(address.il)}
  mahalleOptions={mahallelerOf(address.ilce)}
  required                                  // or required={["il", "ilce"]}
  errors={{ ilce: "İlçe seçin.", sokak: "Sokak veya cadde yazın." }}
/>`}
    >
      <AddressPicker
        value={address}
        onValueChange={(next) => setAddress(next)}
        ilOptions={iller}
        ilceOptions={ilcelerOf(address.il)}
        mahalleOptions={mahallelerOf(address.ilce)}
        required
        errors={errors}
      />
      <Button
        className="w-full sm:w-fit"
        onClick={() => {
          if (Object.keys(errors).length === 0) toast.success("Adres kaydedildi");
          else toast.error("Zorunlu alanlar eksik.");
        }}
      >
        Adresi kaydet
      </Button>
    </Demo>
  );
}
