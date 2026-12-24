import { Calculator } from "@kentos/components/common/calculator";
import { CurrencyInput } from "@kentos/components/common/currency-input";
import { DebtList } from "@kentos/components/common/debt-list";
import { DescriptionItem, DescriptionList } from "@kentos/components/common/description-list";
import { Field } from "@kentos/components/common/field";
import { Segmented } from "@kentos/components/common/segmented";
import { type DebtItem, lateFee } from "@kentos/components/lib/debt";
import { formatMoney } from "@kentos/components/lib/money";
import { amountInWords } from "@kentos/components/lib/number-words";
import { formatShortcut } from "@kentos/components/lib/shortcut";
import { Button } from "@kentos/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const currencies = {
  TRY: "tr-TR",
  USD: "en-US",
  EUR: "de-DE",
} as const;

const raw = (value: number | null) => (value === null ? "Değer: boş" : `Değer: ${value}`);

function AmountInWordsDemo() {
  const [amount, setAmount] = useState<number | null>(12650.35);
  return (
    <Demo
      title="Yazıyla tutar"
      description="Makbuz, ödeme emri ve sözleşmede tutarın yanına yazısı da konur. amountInWords, Türk Dil Kurumunun senet ve çek kuralıyla sözcükleri bitişik yazar; akan metin için joined: false ayrı yazar. Sayıların yazısı için numberInWords vardır: “15 (on beş) gün”."
      className="grid w-full max-w-xl gap-4"
      code={`amountInWords(12650.35)                      // "onikibinaltıyüzelliTL,otuzbeşkr."
amountInWords(12650.35, { joined: false })   // "on iki bin altı yüz elli lira otuz beş kuruş"
numberInWords(15)                            // "on beş"`}
    >
      <Field label="Tutar">
        <CurrencyInput value={amount} onValueChange={setAmount} min={0} max={999_999_999_999} />
      </Field>
      <DescriptionList>
        <DescriptionItem label="Makbuzda">
          {amount === null ? "–" : `Yalnız ${amountInWords(amount)}`}
        </DescriptionItem>
        <DescriptionItem label="Metin içinde">
          {amount === null ? "–" : amountInWords(amount, { joined: false })}
        </DescriptionItem>
      </DescriptionList>
    </Demo>
  );
}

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

      <AmountInWordsDemo />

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
          onValueChange={setCurrency}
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
        description={`Sağdaki düğme, alandayken Alt+↓ ya da = hesap makinesini alandaki tutarla açar. Enter işlemi hesaplar, sonuçta bir daha Enter uygular; ${formatShortcut("mod+enter")} ikisini birden yapar. Masaüstünde açılır pencere, telefonda alt sayfadır; telefonda geçmiş, tuş takımının yerine açılır.`}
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
      <DebtDemo />
    </Page>
  );
}

// A fixed "today" keeps how late each item is (and the screenshots) the same every day.
const debtToday = new Date(2026, 11, 7);
// The rate is the application's to give; this one is only for the example.
const sampleRate = 0.045;
const debt = (item: Omit<DebtItem, "penalty">): DebtItem => ({
  ...item,
  penalty: item.paid ? undefined : lateFee(item.amount, item.due, sampleRate, debtToday) || undefined,
});
const debts: DebtItem[] = [
  debt({
    id: "emlak-25-2",
    title: "Emlak Vergisi 2025 / 2. taksit",
    category: "Emlak Vergisi",
    reference: "Tahakkuk 2025-118842",
    amount: 1840.6,
    due: new Date(2025, 10, 30),
  }),
  debt({
    id: "emlak-26-1",
    title: "Emlak Vergisi 2026 / 1. taksit",
    category: "Emlak Vergisi",
    reference: "Tahakkuk 2026-031207",
    amount: 1985.4,
    due: new Date(2026, 4, 31),
  }),
  debt({
    id: "emlak-26-2",
    title: "Emlak Vergisi 2026 / 2. taksit",
    category: "Emlak Vergisi",
    reference: "Tahakkuk 2026-031208",
    amount: 1985.4,
    due: new Date(2026, 11, 7),
  }),
  debt({
    id: "ctv-26-2",
    title: "Çevre Temizlik Vergisi 2026 / 2. taksit",
    category: "Çevre Temizlik Vergisi",
    amount: 312,
    due: new Date(2026, 10, 30),
  }),
  debt({
    id: "su-10",
    title: "Su faturası Ekim 2026",
    category: "Su",
    amount: 486.25,
    due: new Date(2026, 10, 15),
    paid: true,
  }),
  debt({
    id: "su-11",
    title: "Su faturası Kasım 2026",
    category: "Su",
    amount: 521.9,
    due: new Date(2026, 11, 15),
  }),
];

function DebtDemo() {
  const [picked, setPicked] = useState<string[]>(["emlak-25-2"]);
  return (
    <Demo
      title="Borç ve taksit listesi"
      description="DebtList vatandaşın borçlarını türüne göre gruplar: son ödeme günü, kaç gün geciktiği ve gecikme zammı her satırda yazar; ödenenler soluk görünür ve seçilemez. Satırın tamamı seçim alanıdır. sequential ile her türde en eski borç önce ödenir: bir taksit seçilince öncekiler de seçilir, kaldırılınca sonrakiler de kalkar. Seçilenlerin toplamı, ana para ve gecikme zammı altta yazar; telefonda bu özet ekranın altına yapışır ve Öde düğmesi yanında durur. Gecikme zammını uygulama verir; lateFee 6183 sayılı Kanun'daki gibi ay ve gün kesriyle hesaplar (örnekte oran %4,5, bugün 7 Aralık 2026)."
      className="grid w-full max-w-2xl"
      code={`const debts = items.map((d) => ({ ...d, penalty: lateFee(d.amount, d.due, rate) }));
<DebtList
  items={debts}
  value={picked}
  onValueChange={setPicked}
  sequential
  actions={(totals) => (
    <Button disabled={!totals.count} onClick={() => pay(picked)}>Öde</Button>
  )}
/>`}
    >
      <DebtList
        items={debts}
        value={picked}
        onValueChange={setPicked}
        sequential
        now={debtToday}
        actions={(totals) => (
          <Button
            disabled={!totals.count}
            onClick={() => toast.success(`${formatMoney(totals.total)} ödeme sayfasına aktarılıyor.`)}
          >
            Öde
          </Button>
        )}
      />
    </Demo>
  );
}
