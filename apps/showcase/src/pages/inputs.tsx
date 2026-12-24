import { ActionMenu } from "@kentos/components/common/action-menu";
import { Field } from "@kentos/components/common/field";
import {
  ButtonInput,
  InputGroup,
  InputGroupAction,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  NumberInput,
  PasswordInput,
  SearchInput,
} from "@kentos/components/common/input-group";
import { OtpInput } from "@kentos/components/common/otp-input";
import { formatShortcut } from "@kentos/components/lib/shortcut";
import { Textarea } from "@kentos/components/ui/textarea";
import {
  AtSignIcon,
  ChevronDownIcon,
  CopyIcon,
  ExternalLinkIcon,
  GlobeIcon,
  LocateFixedIcon,
  MailIcon,
  SearchIcon,
  SendIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const districts = ["Seyhan", "Çukurova", "Yüreğir", "Sarıçam", "Karaisalı", "Ceyhan", "Kozan", "İmamoğlu"];

/** Inputs with addons and the ready-made search, password, number, textarea and code fields. */
export function InputsPage() {
  const [query, setQuery] = useState("");
  const [parcel, setParcel] = useState("");
  const [address, setAddress] = useState("Reşatbey Mahallesi");
  const [email, setEmail] = useState("ayse.yilmaz@adana.bel.tr");
  const [sending, setSending] = useState(false);
  const [protocol, setProtocol] = useState("https://");
  const sendInvite = () => {
    setSending(true);
    setTimeout(() => {
      setSending(false);
      toast.success("Davet gönderildi");
    }, 1500);
  };
  const [amount, setAmount] = useState<number | null>(1250.5);
  const [days, setDays] = useState<number | null>(30);
  const [floors, setFloors] = useState<(number | null)[]>([null, null]);
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const [invite, setInvite] = useState("");
  const [checked, setChecked] = useState<"idle" | "ok" | "bad">("idle");
  const matches = districts.filter((d) => d.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")));

  return (
    <Page
      title="Girdiler"
      description={
        <>
          Simgeli, ön ekli ya da düğmeli alanlar <code className="font-mono">InputGroup</code> ile kurulur:
          kenarlık, odak halkası ve hatalı durum grubun üstündedir, içteki alan çıplak kalır. Düğmeli alan,
          arama, parola, sayı ve tek kullanımlık kod için hazır bileşenler vardır.
        </>
      }
    >
      <Demo
        title="Ekli alanlar"
        description="Başa ya da sona simge, metin veya küçük düğmeler eklenir. Alan hatalıysa (aria-invalid) bütün grup kırmızı çerçeve alır."
        className="grid w-full max-w-xl gap-4"
        code={`<InputGroup>
  <InputGroupAddon><GlobeIcon /></InputGroupAddon>
  <InputGroupInput placeholder="alt-alan" />
  <InputGroupAddon align="end">.kentos.dev</InputGroupAddon>
</InputGroup>

<InputGroup>
  <InputGroupAddon><MailIcon /></InputGroupAddon>
  <InputGroupInput type="email" aria-invalid />
</InputGroup>

<InputGroup>
  <InputGroupInput readOnly value={url} className="font-mono" />
  <InputGroupAddon align="end">
    <InputGroupButton aria-label="Kopyala" onClick={copy}><CopyIcon /></InputGroupButton>
  </InputGroupAddon>
</InputGroup>`}
      >
        <Field label="Adres" htmlFor="ig-host">
          <InputGroup>
            <InputGroupAddon>
              <GlobeIcon />
            </InputGroupAddon>
            <InputGroupInput id="ig-host" placeholder="alt-alan" />
            <InputGroupAddon align="end">.kentos.dev</InputGroupAddon>
          </InputGroup>
        </Field>
        <Field label="E-posta" htmlFor="ig-mail" error="Geçerli bir e-posta adresi yazın.">
          <InputGroup>
            <InputGroupAddon>
              <MailIcon />
            </InputGroupAddon>
            <InputGroupInput id="ig-mail" type="email" defaultValue="ayse@" aria-invalid />
          </InputGroup>
        </Field>
        <Field label="Kullanıcı adı" htmlFor="ig-user" hint="Bahsetmelerde @ ile birlikte görünür.">
          <InputGroup>
            <InputGroupAddon>
              <AtSignIcon />
            </InputGroupAddon>
            <InputGroupInput id="ig-user" placeholder="ayse.yilmaz" />
          </InputGroup>
        </Field>
        <Field label="Paylaşım bağlantısı" htmlFor="ig-link">
          <InputGroup>
            <InputGroupInput
              id="ig-link"
              readOnly
              value="https://izci.kentos.dev/s/7f3a9c"
              className="font-mono"
            />
            <InputGroupAddon align="end">
              <InputGroupButton
                aria-label="Bağlantıyı kopyala"
                onClick={() => toast.success("Bağlantı kopyalandı")}
              >
                <CopyIcon />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </Field>
        <Field label="Devre dışı" htmlFor="ig-off">
          <InputGroup>
            <InputGroupAddon>
              <GlobeIcon />
            </InputGroupAddon>
            <InputGroupInput id="ig-off" disabled defaultValue="adana" />
            <InputGroupAddon align="end">.kentos.dev</InputGroupAddon>
          </InputGroup>
        </Field>
      </Demo>

      <Demo
        title="Düğmeli alan"
        description="Düğmeler alanın kenarlarına bitişir ve tek parça görünür; sağa (varsayılan) ya da sola, bir veya birkaç tane eklenir. Her düğmeye kısayol verilebilir: varsayılan olarak alanda yazarken, shortcutScope=&quot;page&quot; ile sayfanın her yerinde çalışır. shortcut alana odaklanır. Telefonda simgeli düğmeler yalnız simge gösterir, kısayol ipuçları gizlenir."
        className="grid w-full max-w-xl gap-4"
        code={`<ButtonInput
  aria-label="Parsel ara"
  prefix={<SearchIcon />}
  placeholder="Ada / parsel"
  shortcut="/"
  value={parcel}
  onValueChange={setParcel}
  actions={[{ label: "Ara", variant: "default", shortcut: "enter", onSelect: search }]}
/>

<ButtonInput
  aria-label="Başvuru bağlantısı"
  readOnly
  value={url}
  actions={[
    { label: "Kopyala", icon: CopyIcon, iconOnly: true, shortcut: "mod+shift+l", shortcutScope: "page", onSelect: copy },
    { label: "Aç", icon: ExternalLinkIcon, iconOnly: true, onSelect: open },
  ]}
/>

<ButtonInput
  aria-label="Adres"
  value={address}
  onValueChange={setAddress}
  actions={[
    { label: "Konumumu kullan", icon: LocateFixedIcon, align: "start", iconOnly: true, onSelect: locate },
    { label: "Temizle", icon: XIcon, iconOnly: true, shortcut: "escape", disabled: !address, onSelect: clear },
    { label: "Gönder", icon: SendIcon, variant: "secondary", shortcut: "mod+enter", onSelect: send },
  ]}
/>`}
      >
        <Field label="Parsel" htmlFor="bi-parcel" hint="/ alana odaklanır, Enter arar.">
          <ButtonInput
            id="bi-parcel"
            prefix={<SearchIcon />}
            placeholder="Ada / parsel"
            shortcut="/"
            value={parcel}
            onValueChange={setParcel}
            actions={[
              {
                label: "Ara",
                variant: "default",
                shortcut: "enter",
                onSelect: () => toast(parcel ? `“${parcel}” aranıyor` : "Ada ve parsel yazın."),
              },
            ]}
          />
        </Field>
        <Field
          label="Başvuru bağlantısı"
          htmlFor="bi-link"
          hint={`${formatShortcut("mod+shift+l")} sayfanın her yerinde kopyalar.`}
        >
          <ButtonInput
            id="bi-link"
            readOnly
            value="https://izci.kentos.dev/s/7f3a9c"
            inputClassName="font-mono"
            actions={[
              {
                label: "Kopyala",
                icon: CopyIcon,
                iconOnly: true,
                shortcut: "mod+shift+l",
                shortcutScope: "page",
                onSelect: () => toast.success("Bağlantı kopyalandı"),
              },
              {
                label: "Aç",
                icon: ExternalLinkIcon,
                iconOnly: true,
                onSelect: () => toast("Bağlantı yeni sekmede açılır"),
              },
            ]}
          />
        </Field>
        <Field
          label="Adres"
          htmlFor="bi-address"
          hint={`Esc temizler, ${formatShortcut("mod+enter")} gönderir.`}
        >
          <ButtonInput
            id="bi-address"
            placeholder="Mahalle, sokak, numara"
            value={address}
            onValueChange={setAddress}
            actions={[
              {
                label: "Konumumu kullan",
                icon: LocateFixedIcon,
                align: "start",
                iconOnly: true,
                onSelect: () => setAddress("Döşeme Mahallesi, Turhan Cemal Beriker Bulvarı"),
              },
              {
                label: "Temizle",
                icon: XIcon,
                iconOnly: true,
                shortcut: "escape",
                disabled: !address,
                onSelect: () => setAddress(""),
              },
              {
                label: "Gönder",
                icon: SendIcon,
                variant: "secondary",
                shortcut: "mod+enter",
                onSelect: () => toast.success("Adres gönderildi"),
              },
            ]}
          />
        </Field>
        <Field label="Davet" htmlFor="bi-invite" hint="Gönderilirken düğme bekler.">
          <ButtonInput
            id="bi-invite"
            type="email"
            prefix={<MailIcon />}
            value={email}
            onValueChange={setEmail}
            actions={[{ label: "Davet et", shortcut: "enter", loading: sending, onSelect: sendInvite }]}
          />
        </Field>
        <Field label="Hatalı" htmlFor="bi-bad" error="Bu kod bulunamadı.">
          <ButtonInput
            id="bi-bad"
            aria-invalid
            defaultValue="BLD-000"
            actions={[{ label: "Doğrula", variant: "secondary" }]}
          />
        </Field>
        <Field label="Devre dışı" htmlFor="bi-off">
          <ButtonInput
            id="bi-off"
            disabled
            prefix={<GlobeIcon />}
            defaultValue="adana.bel.tr"
            actions={[
              { label: "Kopyala", icon: CopyIcon, iconOnly: true, align: "start" },
              { label: "Kaydet", variant: "default" },
            ]}
          />
        </Field>
      </Demo>

      <Demo
        title="Kendi düzeniniz"
        description="InputGroupAction aynı bitişik düğmeyi InputGroup içine tek tek koyar; menü gibi başka parçalarla birleşir. Başa gelenler alandan önce, sona gelenler sonra yazılır."
        className="grid w-full max-w-xl gap-4"
        code={`<InputGroup>
  <ActionMenu entries={protocols} title="Protokol">
    <InputGroupAction align="start" aria-label={\`Protokol: \${protocol}\`}>
      {protocol}
      <ChevronDownIcon />
    </InputGroupAction>
  </ActionMenu>
  <InputGroupInput aria-label="Alan adı" placeholder="alan-adi.bel.tr" />
  <InputGroupAction onClick={verify}>Doğrula</InputGroupAction>
</InputGroup>`}
      >
        <InputGroup>
          <ActionMenu
            title="Protokol"
            entries={[
              {
                type: "radio",
                label: "Protokol",
                value: protocol,
                onValueChange: setProtocol,
                options: [
                  { value: "https://", label: "https://" },
                  { value: "http://", label: "http://" },
                ],
              },
            ]}
          >
            <InputGroupAction align="start" aria-label={`Protokol: ${protocol}`}>
              {protocol}
              <ChevronDownIcon />
            </InputGroupAction>
          </ActionMenu>
          <InputGroupInput aria-label="Alan adı" placeholder="alan-adi.bel.tr" />
          <InputGroupAction onClick={() => toast.success("Alan adı doğrulandı")}>Doğrula</InputGroupAction>
        </InputGroup>
      </Demo>

      <Demo
        title="Arama alanı"
        description="Yazı varken temizle düğmesi çıkar; Escape de temizler. Boşken kısayol ipucu gösterilebilir (telefonda gizlenir)."
        className="grid w-full max-w-xl gap-3"
        code={`<SearchInput
  value={query}
  onValueChange={setQuery}
  placeholder="İlçe ara"
  shortcut="/"
  aria-label="İlçe ara"
/>`}
      >
        <SearchInput
          value={query}
          onValueChange={setQuery}
          placeholder="İlçe ara"
          shortcut="/"
          aria-label="İlçe ara"
        />
        <p className="text-muted-foreground text-sm">
          {matches.length ? matches.join(", ") : "Bu aramayla eşleşen ilçe yok."}
        </p>
      </Demo>

      <Demo
        title="Parola alanı"
        description="Göz düğmesi parolayı gösterir ya da gizler; düğme aria-pressed ile durumunu bildirir."
        className="grid w-full max-w-xl gap-4"
        code={`<Field label="Parola" htmlFor="password">
  <PasswordInput id="password" autoComplete="current-password" />
</Field>`}
      >
        <Field label="Parola" htmlFor="pw-current">
          <PasswordInput id="pw-current" autoComplete="current-password" defaultValue="örnek-parola" />
        </Field>
        <Field label="Yeni parola" htmlFor="pw-new" hint="En az 12 karakter.">
          <PasswordInput id="pw-new" autoComplete="new-password" />
        </Field>
      </Demo>

      <Demo
        title="Sayı alanı"
        description="− / + düğmeleri, ok tuşları (Shift ile ×10), Türkçe ondalık virgül ve alan bırakılınca min/max sınırına çekme. Boş değer null'dur. steppers={false} düğmeleri kaldırır: yan yana iki sayıya telefonda da yer kalır."
        className="grid w-full max-w-xl gap-4 sm:grid-cols-2"
        code={`<NumberInput value={amount} onValueChange={setAmount} min={0} step={50} prefix="₺" />
<NumberInput value={days} onValueChange={setDays} min={1} max={90} suffix="gün" />
<NumberInput aria-label="En az kat sayısı" placeholder="En az" value={from} onValueChange={setFrom} steppers={false} />`}
      >
        <Field label="Tutar" htmlFor="num-amount" hint={amount === null ? "Boş" : `Değer: ${amount}`}>
          <NumberInput
            id="num-amount"
            value={amount}
            onValueChange={setAmount}
            min={0}
            step={50}
            prefix="₺"
          />
        </Field>
        <Field label="Saklama süresi" htmlFor="num-days" hint="1 ile 90 gün arası.">
          <NumberInput id="num-days" value={days} onValueChange={setDays} min={1} max={90} suffix="gün" />
        </Field>
        <Field label="Kat sayısı" group>
          <div className="grid grid-cols-2 gap-2">
            {["En az", "En çok"].map((end, i) => (
              <NumberInput
                key={end}
                aria-label={`${end} kat sayısı`}
                placeholder={end}
                value={floors[i] ?? null}
                onValueChange={(n) => setFloors(floors.map((other, at) => (at === i ? n : other)))}
                min={0}
                steppers={false}
              />
            ))}
          </div>
        </Field>
      </Demo>

      <Demo
        title="Uzayan metin alanı"
        description="Textarea yazdıkça uzar; minRows başlangıç, maxRows en çok yüksekliktir (sonrası kaydırılır). showCount altına karakter sayacı koyar; sınıra yaklaşınca uyarı rengine döner."
        className="grid w-full max-w-xl gap-4"
        code={`<Textarea minRows={2} maxRows={6} placeholder="Notunuzu yazın" />
<Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} showCount />`}
      >
        <Field label="Not" htmlFor="ta-grow" hint="2 satırdan başlar, 6 satırdan sonra kayar.">
          <Textarea id="ta-grow" minRows={2} maxRows={6} placeholder="Müşteriyle ilgili notlar" />
        </Field>
        <Field label="Kısa açıklama" htmlFor="ta-count">
          <Textarea
            id="ta-count"
            minRows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            showCount
            placeholder="En çok 140 karakter"
          />
        </Field>
      </Demo>

      <Demo
        title="Tek kullanımlık kod"
        description="Kutular aslında tek bir alandır: yazmak, kodun tamamını yapıştırmak, telefonun SMS'ten otomatik doldurması ve geri silme olağan alandaki gibi çalışır. Son karakter girilince onComplete çağrılır."
        className="grid gap-5"
        code={`<OtpInput
  value={code}
  onValueChange={setCode}
  onComplete={verify}
  groupSize={3}
  aria-label="Doğrulama kodu"
/>
<OtpInput length={8} mode="alphanumeric" value={invite} onValueChange={setInvite} groupSize={4} />`}
      >
        <Field
          label="Doğrulama kodu"
          htmlFor="otp-2fa"
          hint={checked === "ok" ? "Kod doğrulandı." : "Doğru kod: 123456"}
          error={checked === "bad" ? "Kod hatalı. Uygulamadaki güncel kodu yazın." : undefined}
        >
          <OtpInput
            id="otp-2fa"
            value={code}
            onValueChange={(v) => {
              setCode(v);
              setChecked("idle");
            }}
            onComplete={(v) => setChecked(v === "123456" ? "ok" : "bad")}
            groupSize={3}
            aria-invalid={checked === "bad" || undefined}
          />
        </Field>
        <Field label="Davet kodu" htmlFor="otp-invite" hint="Harf ve rakam; küçük harfler büyütülür.">
          <OtpInput
            id="otp-invite"
            length={8}
            mode="alphanumeric"
            value={invite}
            onValueChange={setInvite}
            groupSize={4}
          />
        </Field>
        <Field label="Devre dışı" htmlFor="otp-off">
          <OtpInput id="otp-off" length={4} value="42" onValueChange={() => {}} disabled />
        </Field>
      </Demo>
    </Page>
  );
}
