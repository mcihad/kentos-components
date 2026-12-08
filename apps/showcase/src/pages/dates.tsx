import { Calendar } from "@kentos/components/common/calendar";
import { DatePicker, DateRangePicker } from "@kentos/components/common/date-picker";
import { DateTimePicker } from "@kentos/components/common/date-time-picker";
import { Field } from "@kentos/components/common/field";
import { TimePicker } from "@kentos/components/common/time-picker";
import {
  addDays,
  type DateRange,
  daysInRange,
  formatDay,
  formatRange,
  today,
} from "@kentos/components/lib/date";
import { formatTime, timeOfDay, withTime } from "@kentos/components/lib/time";
import { useState } from "react";
import { Demo, Page } from "../demo";

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

/** Calendar, DatePicker, DateRangePicker, TimePicker and DateTimePicker. */
export function DatesPage() {
  const [day, setDay] = useState<Date | null>(today());
  const [range, setRange] = useState<DateRange>({ from: addDays(today(), -9), to: addDays(today(), -3) });
  const [due, setDue] = useState<Date | null>(null);
  const [meeting, setMeeting] = useState<Date | null>(addDays(today(), 3));
  const [period, setPeriod] = useState<DateRange>({ from: addDays(today(), -6), to: today() });
  const [report, setReport] = useState<DateRange>({ from: null, to: null });
  const [birth, setBirth] = useState<Date | null>(null);
  const [start, setStart] = useState<Date | null>(new Date(2024, 8, 2));
  const [opens, setOpens] = useState<string | null>("09:30");
  const [closes, setCloses] = useState<string | null>("17:00");
  const [shift, setShift] = useState<string | null>("08:30");
  const [typed, setTyped] = useState<string | null>("09:30");
  const [lunch, setLunch] = useState<string | null>("12:15");
  const [appointment, setAppointment] = useState<Date | null>(withTime(addDays(today(), 2), 14 * 60 + 30));
  const [deadline, setDeadline] = useState<Date | null>(withTime(addDays(today(), 7), 17 * 60));

  return (
    <Page
      title="Tarihler"
      description={
        <>
          Takvim Türkçedir ve haftalar pazartesi başlar. Günler klavyeyle seçilir: oklar gün ve hafta, Page
          Up/Down ay (Shift ile yıl), Home/End haftanın başı ve sonu. Başlıktaki ay adı ay ızgarasını, yıl
          kaydırılabilir yıl listesini açar; telefonda günlerin üzerinde yana kaydırmak ayı değiştirir. Tarih
          alanları masaüstünde açılır panel, telefonda alttan açılan sayfadır. Saat seçiciler 24 saatlik
          "09:30" yazar; tarih ve saat seçici ikisini tek satırda toplar.
        </>
      }
    >
      <Demo
        title="Takvim"
        description="Tek gün ya da aralık seçer. Bugün renkli ve noktalıdır; min/max dışındaki ve isDisabled ile kapatılan günler seçilemez. Başlıkta ay ve yıl ayrı düğmelerdir: yıl → ay → gün üç dokunuştur. Yıl listesi min/max ile, yoksa 100 yıl geri ve 30 yıl ileri uzanır."
        className="items-start gap-6"
        code={`<Calendar value={day} onValueChange={setDay} />
<Calendar mode="range" value={range} onValueChange={setRange} />`}
      >
        <div className="card">
          <Calendar value={day} onValueChange={setDay} />
          <p className="border-t px-4 py-2.5 text-muted-foreground text-sm">
            {day ? formatDay(day) : "Gün seçilmedi"}
          </p>
        </div>
        <div className="card">
          <Calendar mode="range" value={range} onValueChange={setRange} />
          <p className="border-t px-4 py-2.5 text-muted-foreground text-sm">
            {range.from && range.to
              ? `${formatRange(range.from, range.to)} (${daysInRange(range.from, range.to)} gün)`
              : range.from
                ? "Bitiş gününü seçin"
                : "Aralık seçilmedi"}
          </p>
        </div>
      </Demo>

      <Demo
        title="Tarih seçici"
        description='Alan seçili günü "26 Kas 2026" biçiminde yazar. Altta "Bugün" kısayolu vardır; clearable seçimi silen × ekler.'
        className="grid w-full max-w-xl gap-4"
        code={`<DatePicker value={due} onValueChange={setDue} clearable />
<DatePicker
  value={meeting}
  onValueChange={setMeeting}
  min={today()}
  max={addDays(today(), 60)}
  isDisabled={isWeekend}
/>`}
      >
        <Field label="Son tarih" htmlFor="dp-due" hint={due ? `Değer: ${due.toDateString()}` : "Seçim yok"}>
          <DatePicker id="dp-due" value={due} onValueChange={setDue} clearable />
        </Field>
        <Field label="Toplantı günü" htmlFor="dp-meeting" hint="Önümüzdeki 60 gün, hafta içi.">
          <DatePicker
            id="dp-meeting"
            value={meeting}
            onValueChange={setMeeting}
            min={today()}
            max={addDays(today(), 60)}
            isDisabled={isWeekend}
          />
        </Field>
        <Field label="Hatalı" htmlFor="dp-bad" error="Bir tarih seçin.">
          <DatePicker id="dp-bad" value={null} onValueChange={() => {}} aria-invalid />
        </Field>
        <Field label="Devre dışı" htmlFor="dp-off">
          <DatePicker id="dp-off" value={today()} onValueChange={() => {}} disabled />
        </Field>
      </Demo>

      <Demo
        title="Yazılabilir tarih"
        description='editable alanı metin kutusu yapar: rakamlar yazıldıkça noktalar eklenir ("15031987" → "15.03.1987"), tam ve izin verilen bir gün hemen uygulanır; geçersiz ya da seçilemeyen bir gün alanı kırmızı yapar, altına nedenini yazar ve değeri değiştirmez. Ortadaki düzeltmeler Enter ya da alandan çıkınca okunur; "2026-11-26" yapıştırılabilir. Takvim simgeden (ya da Alt+↓) açılır. Doğum tarihi gibi uzak günler için yıl listesiyle birlikte kullanın. "87" gibi iki haneli yıl 1987 okunur.'
        className="grid w-full max-w-xl gap-4"
        code={`<DatePicker value={birth} onValueChange={setBirth} editable max={today()} clearable />
<DatePicker value={start} onValueChange={setStart} editable />`}
      >
        <Field
          label="Doğum tarihi"
          htmlFor="dp-birth"
          hint={birth ? `Değer: ${formatDay(birth)}` : "Örn. 15.03.1987 ya da 15031987"}
        >
          <DatePicker id="dp-birth" value={birth} onValueChange={setBirth} editable max={today()} clearable />
        </Field>
        <Field label="İşe başlama" htmlFor="dp-start">
          <DatePicker id="dp-start" value={start} onValueChange={setStart} editable />
        </Field>
      </Demo>

      <Demo
        title="Tarih aralığı seçici"
        description="Solda hazır aralıklar (telefonda kaydırılabilir çipler), yanında iki ay. Hazır aralık ya da bitiş günü seçilince aralık uygulanır. maxDays aralığın uzunluğunu sınırlar."
        className="grid w-full max-w-xl gap-4"
        code={`<DateRangePicker value={period} onValueChange={setPeriod} />
<DateRangePicker
  value={report}
  onValueChange={setReport}
  max={today()}
  maxDays={31}
  clearable
  presets={[
    { label: "Son 7 gün", range: () => ({ from: addDays(today(), -6), to: today() }) },
    { label: "Son 14 gün", range: () => ({ from: addDays(today(), -13), to: today() }) },
  ]}
/>`}
      >
        <Field label="Dönem" htmlFor="drp-period">
          <DateRangePicker id="drp-period" value={period} onValueChange={setPeriod} />
        </Field>
        <Field label="Rapor aralığı" htmlFor="drp-report" hint="En çok 31 gün, bugüne kadar.">
          <DateRangePicker
            id="drp-report"
            value={report}
            onValueChange={setReport}
            max={today()}
            maxDays={31}
            clearable
            presets={[
              { label: "Son 7 gün", range: () => ({ from: addDays(today(), -6), to: today() }) },
              { label: "Son 14 gün", range: () => ({ from: addDays(today(), -13), to: today() }) },
              { label: "Son 30 gün", range: () => ({ from: addDays(today(), -29), to: today() }) },
            ]}
          />
        </Field>
      </Demo>

      <Demo
        title="Saat seçici"
        description='Alan seçili saati "09:30" biçiminde yazar ve adım aralığında (varsayılan 15 dk) kaydırılabilir bir liste açar; liste seçili saatte açılır, ok tuşlarıyla gezilir, Enter seçer. Telefonda alttan açılan sayfada saat ve dakika sütunları ile "Vazgeç" / "Tamam" düğmeleri çıkar; "Tamam"a basılana kadar değer değişmez. clearable seçimi silen × ekler.'
        className="grid w-full max-w-xl gap-4"
        code={`<TimePicker value={opens} onValueChange={setOpens} />
<TimePicker value={closes} onValueChange={setCloses} clearable />
<TimePicker value="09:30" onValueChange={() => {}} disabled />`}
      >
        <Field label="Açılış saati" htmlFor="tp-opens" hint={opens ? `Değer: ${opens}` : "Seçim yok"}>
          <TimePicker id="tp-opens" value={opens} onValueChange={setOpens} />
        </Field>
        <Field label="Kapanış saati" htmlFor="tp-closes" hint="Temizlenebilir.">
          <TimePicker id="tp-closes" value={closes} onValueChange={setCloses} clearable />
        </Field>
        <Field label="Devre dışı" htmlFor="tp-off">
          <TimePicker id="tp-off" value="09:30" onValueChange={() => {}} disabled />
        </Field>
      </Demo>

      <Demo
        title="Mesai saatleri"
        description="min ve max listeyi sınırlar, step adımı belirler: burada 08:00–17:30 arası 30 dakikalık adımlar. Telefonda son saatin dakika sütunu yalnızca izin verilenleri gösterir (17. saatte 00 ve 30); saat değişince dakika, o saatte varsa korunur, yoksa en yakınına gider."
        className="grid w-full max-w-xl gap-4"
        code={`<TimePicker value={shift} onValueChange={setShift} min="08:00" max="17:30" step={30} />`}
      >
        <Field label="Vardiya başlangıcı" htmlFor="tp-shift" hint="08:00–17:30, 30 dakikalık adımlar.">
          <TimePicker
            id="tp-shift"
            value={shift}
            onValueChange={setShift}
            min="08:00"
            max="17:30"
            step={30}
          />
        </Field>
      </Demo>

      <Demo
        title="Yazılabilir saat"
        description='editable alanı metin kutusu yapar: "930" yazınca "09:30" olur, iki nokta kendiliğinden eklenir; tam ve izin verilen saat hemen uygulanır, eksik olan ("9.5" → 09:05) Enter ya da alandan çıkınca okunur. Listede olmayan dakikalar da yazılabilir (09:07). Geçersiz ya da min/max dışındaki saat alanı kırmızı yapar ve nedenini altına yazar. Liste simgeden (ya da Alt+↓) açılır; telefonda sayısal klavye gelir.'
        className="grid w-full max-w-xl gap-4"
        code={`<TimePicker value={typed} onValueChange={setTyped} editable clearable />
<TimePicker value={lunch} onValueChange={setLunch} editable min="12:00" max="13:30" step={5} />`}
      >
        <Field
          label="Randevu saati"
          htmlFor="tp-typed"
          hint={typed ? `Değer: ${typed}` : "Örn. 09:30 ya da 930"}
        >
          <TimePicker id="tp-typed" value={typed} onValueChange={setTyped} editable clearable />
        </Field>
        <Field label="Öğle arası" htmlFor="tp-lunch" hint="12:00–13:30 arası.">
          <TimePicker
            id="tp-lunch"
            value={lunch}
            onValueChange={setLunch}
            editable
            min="12:00"
            max="13:30"
            step={5}
          />
        </Field>
      </Demo>

      <Demo
        title="Tarih ve saat seçici"
        description="Bir Date değerini tarih ve saat alanı olarak tek satırda düzenler; 360 piksel genişlikte de sığar. Gün değişince saat, saat değişince gün korunur; min ve max yalnızca kendi günlerinin saatlerini sınırlar (bugünden önceki günler seçilemez, bugün için geçmiş saatler listelenmez). Alanlar boşken ilk seçilen gün 09:00 alır. × düğmesi değeri tümden temizler; saat alanı boşaltılırsa gün korunur ve saat 09:00'a döner."
        className="grid w-full max-w-xl gap-4"
        code={`<DateTimePicker value={appointment} onValueChange={setAppointment} />
<DateTimePicker
  value={deadline}
  onValueChange={setDeadline}
  min={new Date()}
  step={30}
  editable
  clearable
/>`}
      >
        <Field
          label="Randevu"
          htmlFor="dtp-appointment"
          hint={
            appointment
              ? `Değer: ${formatDay(appointment)}, ${formatTime(timeOfDay(appointment))}`
              : "Seçim yok"
          }
        >
          <DateTimePicker id="dtp-appointment" value={appointment} onValueChange={setAppointment} />
        </Field>
        <Field
          label="Son teslim"
          htmlFor="dtp-deadline"
          hint="Şimdiden sonra, 30 dakikalık adımlar; yazılabilir."
        >
          <DateTimePicker
            id="dtp-deadline"
            value={deadline}
            onValueChange={setDeadline}
            min={new Date()}
            step={30}
            editable
            clearable
          />
        </Field>
      </Demo>
    </Page>
  );
}
