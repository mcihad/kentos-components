import { Calculator } from "@kentos/components/common/calculator";
import { CurrencyInput } from "@kentos/components/common/currency-input";
import { Field } from "@kentos/components/common/field";
import { Segmented } from "@kentos/components/common/segmented";
import { formatMoney } from "@kentos/components/lib/money";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const currencies = {
  TRY: "tr-TR",
  USD: "en-US",
  EUR: "de-DE",
} as const;

const raw = (value: number | null) => (value === null ? "Değer: boş" : `Değer: ${value}`);

/** Amounts of money and the calculator that fills them. */
export function MoneyPage() {
  const [price, setPrice] = useState<number | null>(1250.5);
  const [note, setNote] = useState<number | null>(null);
  const [currency, setCurrency] = useState<keyof typeof currencies>("TRY");
  const [amount, setAmount] = useState<number | null>(1234567.89);
  const [lira, setLira] = useState<number | null>(48500);
  const [spaced, setSpaced] = useState<number | null>(98765.4);
  const [yen, setYen] = useState<number | null>(150000);
  const [fee, setFee] = useState<number | null>(250);
  const [balance, setBalance] = useState<number | null>(-1200);
  const [lazy, setLazy] = useState<number | null>(7500);
  const [total, setTotal] = useState<number | null>(8400);
  const [advance, setAdvance] = useState<number | null>(2500);
  const [panel, setPanel] = useState<number | null>(null);
  const [debt, setDebt] = useState<number | null>(0);

  return (
    <Page
      title="Para girişi"
      description={
        <>
          <code className="font-mono">CurrencyInput</code> tutarı yazarken biçimlendirir ve değeri sayı olarak
          verir. Para birimi, ayraçlar, hizalama ve sınırlar ayarlanır; istenirse işlem geçmişli bir hesap
          makinesi eklenir.
        </>
      }
    >
      <Demo
        title="Tutar alanı"
        description="Binlikler yazarken ayrılır, imleç yerinde kalır. Klavyeden nokta da virgül de ondalık ayracı sayılır; yapıştırılan “₺1.250,50” ya da “1,250.50” okunur. Alandan çıkınca kuruş sıfırlarla tamamlanır. Varsayılan hizalama sağdır."
        className="grid w-full max-w-xl gap-4"
        code={`<CurrencyInput aria-label="Fiyat" value={price} onValueChange={setPrice} />
<CurrencyInput aria-label="Not tutarı" value={note} onValueChange={setNote} align="start" placeholder="0,00" />`}
      >
        <Field label="Fiyat" htmlFor="cur-price" hint={raw(price)}>
          <CurrencyInput id="cur-price" value={price} onValueChange={setPrice} />
        </Field>
        <Field label="Sola yaslı" htmlFor="cur-start" hint={raw(note)}>
          <CurrencyInput
            id="cur-start"
            value={note}
            onValueChange={setNote}
            align="start"
            placeholder="0,00"
          />
        </Field>
      </Demo>

      <Demo
        title="Para birimi ve ayraçlar"
        description="Simge, simgenin yeri, ayraçlar ve kuruş hanesi currency ile locale'den gelir; her biri ayrı ayrı değiştirilebilir."
        className="grid w-full max-w-xl gap-4"
        code={`<CurrencyInput value={amount} onValueChange={setAmount} currency={currency} locale={currencies[currency]} />
<CurrencyInput value={lira} onValueChange={setLira} symbol="TL" symbolPosition="end" />
<CurrencyInput value={spaced} onValueChange={setSpaced} groupSeparator=" " currencyDisplay="code" />
<CurrencyInput value={yen} onValueChange={setYen} currency="JPY" />`}
      >
        <Segmented
          label="Para birimi"
          value={currency}
          onChange={setCurrency}
          options={[
            { value: "TRY", label: "TRY" },
            { value: "USD", label: "USD" },
            { value: "EUR", label: "EUR" },
          ]}
        />
        <Field label="Seçilen para birimi" htmlFor="cur-any" hint={`Yerel biçim: ${currencies[currency]}`}>
          <CurrencyInput
            id="cur-any"
            value={amount}
            onValueChange={setAmount}
            currency={currency}
            locale={currencies[currency]}
          />
        </Field>
        <Field label="Simge sonda" htmlFor="cur-tl">
          <CurrencyInput id="cur-tl" value={lira} onValueChange={setLira} symbol="TL" symbolPosition="end" />
        </Field>
        <Field label="Boşlukla ayrılmış, para birimi koduyla" htmlFor="cur-space">
          <CurrencyInput
            id="cur-space"
            value={spaced}
            onValueChange={setSpaced}
            groupSeparator=" "
            currencyDisplay="code"
          />
        </Field>
        <Field label="Kuruşsuz para birimi (JPY)" htmlFor="cur-yen">
          <CurrencyInput id="cur-yen" value={yen} onValueChange={setYen} currency="JPY" />
        </Field>
      </Demo>

      <Demo
        title="Sınırlar ve durumlar"
        description="min ve max alan bırakılınca uygulanır. allowNegative eksi tutara izin verir; telefonun sayı klavyesinde eksi olmadığından ± düğmesi çıkar. liveFormat kapatılırsa binlikler alan bırakılınca ayrılır."
        className="grid w-full max-w-xl gap-4"
        code={`<CurrencyInput value={fee} onValueChange={setFee} min={100} max={5000} />
<CurrencyInput value={balance} onValueChange={setBalance} allowNegative />
<CurrencyInput value={lazy} onValueChange={setLazy} liveFormat={false} />
<CurrencyInput value={debt} onValueChange={setDebt} aria-invalid={!debt} />
<CurrencyInput value={1500} onValueChange={save} disabled calculator />`}
      >
        <Field label="Başvuru ücreti" htmlFor="cur-fee" hint="100 ile 5.000 lira arası.">
          <CurrencyInput id="cur-fee" value={fee} onValueChange={setFee} min={100} max={5000} />
        </Field>
        <Field label="Bakiye" htmlFor="cur-balance" hint={raw(balance)}>
          <CurrencyInput id="cur-balance" value={balance} onValueChange={setBalance} allowNegative />
        </Field>
        <Field label="Sonradan biçimlenen" htmlFor="cur-lazy" hint={raw(lazy)}>
          <CurrencyInput id="cur-lazy" value={lazy} onValueChange={setLazy} liveFormat={false} />
        </Field>
        <Field label="Borç" htmlFor="cur-bad" error={debt ? undefined : "Tutar sıfırdan büyük olmalı."}>
          <CurrencyInput id="cur-bad" value={debt} onValueChange={setDebt} aria-invalid={!debt} />
        </Field>
        <Field label="Devre dışı" htmlFor="cur-off">
          <CurrencyInput id="cur-off" value={1500} onValueChange={() => {}} disabled calculator />
        </Field>
      </Demo>

      <Demo
        title="Hesap makineli"
        description="Sağdaki düğme, alandayken Alt+↓ ya da = hesap makinesini alandaki tutarla açar. Enter işlemi hesaplar, sonuçta bir daha Enter uygular; ⌘↵ ikisini birden yapar. Masaüstünde açılır pencere, telefonda alt sayfadır; telefonda geçmiş, tuş takımının yerine açılır."
        className="grid w-full max-w-xl gap-4"
        code={`<CurrencyInput value={total} onValueChange={setTotal} calculator min={0} />
<CurrencyInput value={advance} onValueChange={setAdvance} calculator mobile />`}
      >
        <Field label="Toplam tutar" htmlFor="cur-total" hint={raw(total)}>
          <CurrencyInput id="cur-total" value={total} onValueChange={setTotal} calculator min={0} />
        </Field>
        <Field
          label="Avans (telefon görünümü)"
          htmlFor="cur-advance"
          hint="mobile ile alt sayfa her ekranda açılır."
        >
          <CurrencyInput id="cur-advance" value={advance} onValueChange={setAdvance} calculator mobile />
        </Field>
      </Demo>

      <Demo
        title="Hesap makinesi paneli"
        description="Calculator tek başına da kullanılır. Yüzde, tahsilattaki gibi okunur: 1000 + %20 = 1200, 1000 − %10 = 900. Çarpma ve bölme toplamadan önce yapılır."
        className="grid justify-items-start gap-3"
        code={`<Calculator
  className="w-full max-w-xs"
  onConfirm={(value) => toast.success(formatMoney(value))}
/>`}
      >
        <Calculator
          className="w-full max-w-xs"
          onConfirm={(value) => {
            setPanel(value);
            toast.success(`${formatMoney(value)} uygulandı`);
          }}
        />
        <p className="text-muted-foreground text-sm">
          {panel === null ? "Henüz bir sonuç uygulanmadı." : `Son uygulanan: ${formatMoney(panel)}`}
        </p>
      </Demo>
    </Page>
  );
}
