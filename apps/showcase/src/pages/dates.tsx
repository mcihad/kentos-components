import { Calendar } from "@kentos/components/common/calendar";
import { DatePicker, DateRangePicker } from "@kentos/components/common/date-picker";
import { DateTimePicker } from "@kentos/components/common/date-time-picker";
import { DeadlineChip } from "@kentos/components/common/deadline-chip";
import { Field } from "@kentos/components/common/field";
import { NumberInput } from "@kentos/components/common/input-group";
import { PickerField } from "@kentos/components/common/picker-field";
import {
  type ScheduleEvent,
  type ScheduleUnavailable,
  ScheduleView,
  type ScheduleViewMode,
} from "@kentos/components/common/schedule";
import { Segmented } from "@kentos/components/common/segmented";
import { TimePicker } from "@kentos/components/common/time-picker";
import { type DeadlineUnit, legalDeadline, turkishHolidays } from "@kentos/components/lib/business-days";
import {
  addDays,
  type DateRange,
  daysInRange,
  formatDay,
  formatDayLong,
  formatRange,
  today,
} from "@kentos/components/lib/date";
import { formatTimeSpan } from "@kentos/components/lib/schedule";
import { formatTime, timeOfDay, withTime } from "@kentos/components/lib/time";
import { useIsMobile } from "@kentos/components/lib/use-mobile";
import { cn } from "@kentos/components/lib/utils";
import { Button } from "@kentos/components/ui/button";
import { CalendarRangeIcon } from "lucide-react";
import { useState } from "react";
import { Demo, Page } from "../demo";

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

const quarters = ["1. çeyrek (Oca–Mar)", "2. çeyrek (Nis–Haz)", "3. çeyrek (Tem–Eyl)", "4. çeyrek (Eki–Ara)"];

/** A picker of its own on PickerField: the field, the × and the dropdown or sheet come ready. */
function QuarterPicker({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [quarter, setQuarter] = useState<string | null>(null);
  const sheet = useIsMobile();
  return (
    <PickerField
      slot="quarter-field"
      id={id}
      icon={CalendarRangeIcon}
      open={open}
      onOpenChange={setOpen}
      text={quarter}
      placeholder="Çeyrek seçin"
      sheetTitle="Çeyrek seçin"
      onClear={quarter ? () => setQuarter(null) : undefined}
      clearLabel="Çeyreği temizle"
      sheet={sheet}
      popoverProps={{ className: "w-(--radix-popover-trigger-width)", "aria-label": "Çeyrekler" }}
    >
      <ul className="grid gap-0.5 p-1.5 max-md:w-full">
        {quarters.map((q, i) => (
          <li key={q}>
            <button
              type="button"
              // The dropdown does not take the focus itself: the chosen (or first) row does, as the calendar does.
              // biome-ignore lint/a11y/noAutofocus: a picker that opens on request moves the focus into itself.
              autoFocus={!sheet && (q === quarter || (!quarter && i === 0))}
              aria-pressed={q === quarter}
              onClick={() => {
                setQuarter(q);
                setOpen(false);
              }}
              className={cn(
                "flex h-10 w-full items-center rounded-md px-2.5 text-left text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:h-(--control-h-sm)",
                q === quarter && "bg-(--surface-selected) font-medium text-(--text-brand)",
              )}
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
    </PickerField>
  );
}

/** Appointments around today, so the week view always has something to show. */
function sampleSchedule(): ScheduleEvent[] {
  const at = (days: number, hour: number, minute = 0) => withTime(addDays(today(), days), hour * 60 + minute);
  return [
    { id: 1, start: at(-1, 10), end: at(-1, 11), title: "Evlilik ön görüşmesi", subtitle: "Masa 3" },
    { id: 2, start: at(0, 9), end: at(0, 9, 30), title: "Nikah başvurusu", subtitle: "Ayşe Yılmaz · Masa 1" },
    {
      id: 3,
      start: at(0, 9, 30),
      end: at(0, 10),
      title: "Nikah işlemi",
      subtitle: "Salon 2",
      tone: "success",
    },
    {
      id: 4,
      start: at(0, 9, 30),
      end: at(0, 11),
      title: "Tören hazırlığı",
      subtitle: "Salon 1",
      tone: "info",
    },
    {
      id: 5,
      start: at(0, 10, 30),
      end: at(0, 11),
      title: "Belge teslimi",
      subtitle: "Masa 2",
      tone: "neutral",
    },
    {
      id: 6,
      start: at(0, 14),
      end: at(0, 15, 30),
      title: "Toplu nikah töreni",
      subtitle: "Büyük salon",
      tone: "warning",
    },
    { id: 7, start: at(1, 11), end: at(1, 12), title: "Şahit görüşmesi", subtitle: "Masa 1" },
    {
      id: 8,
      start: at(2, 15),
      end: at(2, 16),
      title: "Nikah başvurusu",
      subtitle: "Mehmet Kaya",
      tone: "danger",
    },
    { id: 9, start: at(3, 9), end: at(3, 10), title: "Randevu planlama toplantısı" },
  ];
}

/** Lunch every day for three weeks either side of today: nobody books it. */
function sampleLunch(): ScheduleUnavailable[] {
  return Array.from({ length: 43 }, (_, i) => {
    const day = addDays(today(), i - 21);
    return { start: withTime(day, 12 * 60), end: withTime(day, 13 * 60) };
  });
}

/** Calendar, ScheduleView, DatePicker, DateRangePicker, TimePicker and DateTimePicker. */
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
  const [events, setEvents] = useState(sampleSchedule);
  const [lunchBreaks] = useState(sampleLunch);
  const [scheduleView, setScheduleView] = useState<ScheduleViewMode>("week");
  const [scheduleDate, setScheduleDate] = useState(today);
  const [scheduleNote, setScheduleNote] = useState("Boş bir saate ya da bir randevuya basın.");
  const [overlapDay] = useState(today);

  return (
    <Page
      title="Tarihler"
      description={
        <>
          Takvim Türkçedir ve haftalar pazartesi başlar. Günler klavyeyle seçilir: oklar gün ve hafta, Page
          Up/Down ay (Shift ile yıl), Home/End haftanın başı ve sonu. Başlıktaki ay adı ay ızgarasını, yıl
          kaydırılabilir yıl listesini açar; telefonda günlerin üzerinde yana kaydırmak ayı değiştirir. Tarih
          alanları masaüstünde açılır panel, telefonda alttan açılan sayfadır. Saat seçiciler 24 saatlik
          "09:30" yazar; tarih ve saat seçici ikisini tek satırda toplar.{" "}
          <code className="font-mono">ScheduleView</code> randevuları gün ya da hafta saat ızgarasında
          gösterir.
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
        title="Randevu takvimi"
        description="Gün ve hafta görünümü, saat ızgarası üzerinde. Çakışan randevular yan yana durur, bugünde kırmızı bir çizgi şu anı gösterir, öğle arası taralı ve seçilemez. Boş bir saate basmak yeni randevu ekler; randevuya basmak onu seçer. Telefonda hafta görünümü tek güne dönüşür: üstte haftanın yedi günü şeridi gün seçtirir, ızgara üzerinde sağa ya da sola kaydırmak günü değiştirir (şeritteki gün düğmeleri aynısını yapar; ok düğmeleri haftayı atlar); saat etiketleri sabit kalır ve satırlar 40 piksel. Klavyede randevular sırayla odaklanır, boş saatler tek durak olup oklarla, Home/End ve Page Up/Down ile gezilir."
        className="grid w-full max-w-5xl gap-3"
        code={`<ScheduleView
  events={events}
  view={view}
  onViewChange={setView}
  date={date}
  onDateChange={setDate}
  startHour={8}
  endHour={18}
  slotMinutes={30}
  unavailable={lunchBreaks}
  onEventClick={(event) => setNote(event.title)}
  onSlotClick={(start, end) => book(start, end)}
/>

// events: [{ id, start: Date, end: Date, title, subtitle?, tone? }, …]
// lunchBreaks: [{ start: Date, end: Date }, …]`}
      >
        <ScheduleView
          events={events}
          view={scheduleView}
          onViewChange={setScheduleView}
          date={scheduleDate}
          onDateChange={setScheduleDate}
          unavailable={lunchBreaks}
          onEventClick={(event) =>
            setScheduleNote(`Seçilen randevu: ${formatTimeSpan(event)}, ${event.title}`)
          }
          onSlotClick={(start, end) => {
            setEvents((list) => [
              ...list,
              {
                id: `yeni-${start.getTime()}`,
                start,
                end,
                title: "Yeni randevu",
                subtitle: "Henüz atanmadı",
                tone: "success",
              },
            ]);
            setScheduleNote(`Eklendi: ${formatDayLong(start)}, ${formatTimeSpan({ start, end })}`);
          }}
        />
        <p className="text-sm" aria-live="polite">
          {scheduleNote}
        </p>
      </Demo>

      <Demo
        title="Çakışan randevular ve kapalı saatler"
        description="Sabah dört randevu: ikisi aynı anda başlar, biri sonradan girer; çakışanlar yan yana, çakışmayanlar tam genişlikte durur. 15 dakikalık dilimler, 11:30–12:00 arası kapalı (taralı). Çizgi, 10:20 gösteren sabit bir saate göre çizilir."
        className="grid w-full max-w-3xl gap-3"
        code={`<ScheduleView
  events={events}
  defaultView="day"
  startHour={9}
  endHour={13}
  slotMinutes={15}
  unavailable={[{ start: at(11, 30), end: at(12, 0) }]}
  now={at(10, 20)}
  className="h-96"
/>`}
      >
        <ScheduleView
          events={[
            {
              id: "a",
              start: withTime(overlapDay, 9 * 60),
              end: withTime(overlapDay, 10 * 60),
              title: "Başvuru kabulü",
              subtitle: "Masa 1",
            },
            {
              id: "b",
              start: withTime(overlapDay, 9 * 60),
              end: withTime(overlapDay, 9 * 60 + 45),
              title: "Evrak kontrolü",
              subtitle: "Masa 2",
              tone: "info",
            },
            {
              id: "c",
              start: withTime(overlapDay, 9 * 60 + 30),
              end: withTime(overlapDay, 11 * 60),
              title: "Tören hazırlığı",
              subtitle: "Salon 1",
              tone: "warning",
            },
            {
              id: "d",
              start: withTime(overlapDay, 10 * 60 + 15),
              end: withTime(overlapDay, 10 * 60 + 30),
              title: "Kısa görüşme",
              tone: "neutral",
            },
            {
              id: "e",
              start: withTime(overlapDay, 11 * 60),
              end: withTime(overlapDay, 11 * 60 + 30),
              title: "Nikah işlemi",
              subtitle: "Salon 2",
              tone: "success",
            },
          ]}
          defaultView="day"
          startHour={9}
          endHour={13}
          slotMinutes={15}
          unavailable={[{ start: withTime(overlapDay, 11 * 60 + 30), end: withTime(overlapDay, 12 * 60) }]}
          now={withTime(overlapDay, 10 * 60 + 20)}
          className="h-96"
        />
      </Demo>

      <Demo
        title="Tarih seçici"
        description='Alan seçili günü "26 Kas 2026" biçiminde yazar. Altta "Bugün" kısayolu vardır; clearable seçimi silen × ekler.'
        className="grid w-full max-w-xl gap-(--form-gap)"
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
        description='editable alanı metin kutusu yapar: rakamlar yazıldıkça noktalar eklenir ("15031987" → "15.03.1987"), tam ve izin verilen bir gün hemen uygulanır; geçersiz ya da seçilemeyen bir gün alanı kırmızı yapar, altına nedenini yazar ve değeri değiştirmez; form da böyle bir metinle gönderilmez. Ortadaki düzeltmeler Enter ya da alandan çıkınca okunur; "2026-11-26" yapıştırılabilir. Takvim simgeden (ya da Alt+↓) açılır. Doğum tarihi gibi uzak günler için yıl listesiyle birlikte kullanın. "87" gibi iki haneli yıl 1987 okunur.'
        className="grid w-full max-w-xl gap-(--form-gap)"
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
        className="grid w-full max-w-xl gap-(--form-gap)"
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
        className="grid w-full max-w-xl gap-(--form-gap)"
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
        className="grid w-full max-w-xl gap-(--form-gap)"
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
        description='editable alanı metin kutusu yapar: "930" yazınca "09:30" olur, iki nokta kendiliğinden eklenir; tam ve izin verilen saat hemen uygulanır, eksik olan ("9" → 09:00) Enter ya da alandan çıkınca okunur. Listede olmayan dakikalar da yazılabilir (09:07). Geçersiz ya da min/max dışındaki saat alanı kırmızı yapar, nedenini altına yazar ve değeri değiştirmez; form da böyle bir metinle gönderilmez. Liste simgeden (ya da Alt+↓) açılır; telefonda sayısal klavye gelir.'
        className="grid w-full max-w-xl gap-(--form-gap)"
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
        className="grid w-full max-w-xl gap-(--form-gap)"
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

      <TypedFormDemo />

      <Demo
        title="Kendi seçicin: PickerField"
        description="Tarih ve saat seçicilerin ortak kabuğu: değeri gösteren düğme (ya da yazılabilir alan), × düğmesi ve masaüstünde açılır panel, telefonda alttan açılan sayfa. İçeriği (liste, takvim) siz verirsiniz; değeri seçici tutar. Açılan panel odağı kendisi almaz: klavye için seçili satıra odağı siz verirsiniz. Telefonda ve dokunmatik ekranlarda × düğmesinin vuruş alanı 40 pikseldir."
        className="grid w-full max-w-xl gap-(--form-gap)"
        code={`<PickerField
  slot="quarter-field"
  icon={CalendarRangeIcon}
  open={open}
  onOpenChange={setOpen}
  text={quarter}
  placeholder="Çeyrek seçin"
  sheetTitle="Çeyrek seçin"
  onClear={quarter ? () => setQuarter(null) : undefined}
  clearLabel="Çeyreği temizle"
  sheet={useIsMobile()}
  popoverProps={{ className: "w-(--radix-popover-trigger-width)" }}
>
  {/* Açılan panel odağı almaz: seçili satıra autoFocus verin (telefon sayfası kendi odağını alır). */}
  <ul>…</ul>
</PickerField>`}
      >
        <Field
          label="Çeyrek"
          htmlFor="pf-quarter"
          hint="Liste masaüstünde açılır panelde, telefonda alt sayfada açılır."
        >
          <QuarterPicker id="pf-quarter" />
        </Field>
      </Demo>
      <DeadlineDemo />
      <BusinessDaysDemo />
    </Page>
  );
}

const publishFrom = new Date(2026, 10, 26, 14, 45);

/** A form with days and times that are typed: it is not sent with a text that says none. */
function TypedFormDemo() {
  const [from, setFrom] = useState(publishFrom);
  const [wrong, setWrong] = useState(false);
  const [remind, setRemind] = useState<string | null>("09:00");
  const [until, setUntil] = useState<Date | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // The values that are given back can be the ones the fields have: only a new key takes a wrong text away.
  const [given, setGiven] = useState(0);
  const takeBack = () => {
    setFrom(publishFrom);
    setRemind("09:00");
    setUntil(null);
    setGiven((times) => times + 1);
  };
  return (
    <Demo
      title="Formda yazılan tarih ve saat"
      description='Bir alanda gün ya da saat söylemeyen bir metin dururken form gönderilmez: odak o alana gider, altında nedeni yazar. "Günlük hatırlatma" alanına "9:3" ya da "18" yazıp doğrudan Kaydet&apos;e basın. Tamamlanmamış ama okunabilen bir metin ("10") gönderilmeden önce okunur, Esc son değeri geri getirir. Formun bunun için bir şey yapması gerekmez. onValidityChange, değerden türeyen bir metni (burada ilk alanın altındaki gün) gizlemek ve <form> kullanmayan bir ekranda kaydetmeyi durdurmak içindir.'
      className="w-full max-w-xl"
      code={`<form noValidate onSubmit={save}>
  <DateTimePicker
    key={given}
    value={from}
    onValueChange={(next) => next && setFrom(next)}
    onValidityChange={(problem) => setWrong(problem !== null)}
    editable
  />
  <TimePicker key={given} value={remind} onValueChange={setRemind} editable clearable min="08:00" max="17:30" />
  <DatePicker key={given} value={until} onValueChange={setUntil} editable clearable />
  <Button type="submit">Kaydet</Button>
  {/* Alanlara yeni bir key verir (given), böylece yanlış yazılan metin de gider. */}
  <Button type="button" variant="outline" onClick={takeBack}>Geri al</Button>
</form>

// <form> kullanmayan bir ekranda
<Button disabled={wrong} onClick={save}>Kaydet</Button>`}
    >
      <form
        noValidate
        aria-label="Duyuru yayını"
        className="grid w-full gap-(--form-gap)"
        onSubmit={(e) => {
          e.preventDefault();
          setSaved(
            [
              `${formatDay(from)} ${formatTime(timeOfDay(from))}`,
              remind ? `hatırlatma ${remind}` : "hatırlatma yok",
              until ? `bitiş ${formatDay(until)}` : "süresiz",
            ].join(", "),
          );
        }}
      >
        <Field
          label="Yayın başlangıcı"
          htmlFor="tf-from"
          required
          hint={
            // It keeps its place, or the button below would move away from under a press.
            <span className={cn(wrong && "invisible")}>
              {formatDayLong(from)}, saat {formatTime(timeOfDay(from))}
            </span>
          }
        >
          {/* It is never empty: an emptied field shows its last value again. */}
          <DateTimePicker
            key={given}
            id="tf-from"
            value={from}
            onValueChange={(next) => next && setFrom(next)}
            onValidityChange={(problem) => setWrong(problem !== null)}
            editable
          />
        </Field>
        <Field
          label="Günlük hatırlatma"
          htmlFor="tf-remind"
          hint="08:00–17:30 arası. Boş bırakırsanız hatırlatılmaz."
        >
          <TimePicker
            key={given}
            id="tf-remind"
            value={remind}
            onValueChange={setRemind}
            editable
            clearable
            min="08:00"
            max="17:30"
          />
        </Field>
        <Field label="Yayın bitişi" htmlFor="tf-until" hint="Boş bırakırsanız süresiz yayınlanır.">
          <DatePicker key={given} id="tf-until" value={until} onValueChange={setUntil} editable clearable />
        </Field>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap gap-2">
            <Button type="submit">Kaydet</Button>
            <Button type="button" variant="outline" onClick={takeBack}>
              Geri al
            </Button>
          </div>
          <p role="status" className="min-w-0 text-muted-foreground text-sm">
            {saved ? `Kaydedilen: ${saved}` : "Henüz kaydedilmedi."}
          </p>
        </div>
      </form>
    </Demo>
  );
}

// A fixed "today" keeps the examples (and their screenshots) the same every day.
const demoToday = new Date(2026, 11, 7);

function DeadlineDemo() {
  return (
    <Demo
      title="Yasal süre rozeti"
      description="DeadlineChip bir işin son gününe ne kaldığını yazar: süre varken nötr, en çok 3 iş günü kalınca ve son gün uyarı, süre geçince tehlike renginde. Kalan süre iş günüyle sayılır (hafta sonları ve resmî tatiller düşülür); count “days” ile takvim günü sayar. completedAt verilince işin süresinde mi, kaç gün geç mi bittiğini söyler. Son gün ekran okuyucuya ve fareyle üzerine gelince tam tarihle okunur. Örneklerde bugün 7 Aralık 2026 Pazartesi."
      className="flex w-full max-w-xl flex-wrap gap-2"
      code={`const due = legalDeadline(received, 15, "businessDays");
<DeadlineChip due={due} />
<DeadlineChip due={due} count="days" />
<DeadlineChip due={due} showDate />
<DeadlineChip due={due} completedAt={answeredAt} />`}
    >
      <DeadlineChip now={demoToday} due={new Date(2026, 11, 18)} />
      <DeadlineChip now={demoToday} due={new Date(2026, 11, 18)} count="days" />
      <DeadlineChip now={demoToday} due={new Date(2026, 11, 10)} showDate />
      <DeadlineChip now={demoToday} due={demoToday} />
      <DeadlineChip now={demoToday} due={new Date(2026, 11, 4)} />
      <DeadlineChip now={demoToday} due={new Date(2026, 11, 4)} completedAt={new Date(2026, 11, 3)} />
      <DeadlineChip now={demoToday} due={new Date(2026, 11, 4)} completedAt={demoToday} size="sm" />
    </Demo>
  );
}

const unitOptions = [
  { value: "businessDays", label: "İş günü" },
  { value: "days", label: "Gün" },
  { value: "months", label: "Ay" },
] as const;

function BusinessDaysDemo() {
  const [start, setStart] = useState<Date | null>(new Date(2026, 11, 2));
  const [amount, setAmount] = useState<number | null>(30);
  const [unit, setUnit] = useState<DeadlineUnit>("days");
  const due = start && amount !== null ? legalDeadline(start, amount, unit) : null;
  const skipped =
    start && due
      ? [start.getFullYear(), due.getFullYear()]
          .filter((year, i, years) => years.indexOf(year) === i)
          .flatMap((year) => turkishHolidays(year))
          .filter((h) => h.date > start && h.date <= due)
      : [];
  return (
    <Demo
      title="İş günü ve son gün hesabı"
      description="legalDeadline, başlangıç gününü saymadan süreyi ekler. İş günü süresinde yalnızca çalışma günleri sayılır; gün ve ay sürelerinde son gün tatile ya da hafta sonuna denk gelirse süre ilk iş gününe uzar (HMK 93). Resmî tatiller (bayram arifeleri ve 28 Ekim öğleden sonra dahil) kütüphanede hazırdır; idari izin gibi sonradan ilan edilen günler workCalendar({ extra }) ile eklenir. Diyanet'in henüz ilan etmediği yılların bayramları tahminidir."
      className="grid w-full max-w-xl gap-(--form-gap)"
      code={`const due = legalDeadline(start, amount, unit);   // unit: "businessDays" | "days" | "weeks" | "months"
turkishHolidays(2027);                               // [{ date, name, half?, estimated? }, …]
const calendar = workCalendar({ extra: [{ date: new Date(2026, 11, 31), name: "İdari izin" }] });
legalDeadline(start, 15, "businessDays", calendar);`}
    >
      <div className="grid gap-(--form-gap) sm:grid-cols-2">
        <Field label="Başvuru tarihi" htmlFor="bd-start">
          <DatePicker id="bd-start" value={start} onValueChange={setStart} />
        </Field>
        <Field label="Süre" htmlFor="bd-amount">
          <NumberInput id="bd-amount" value={amount} onValueChange={setAmount} min={1} max={365} />
        </Field>
      </div>
      <Segmented label="Süre birimi" value={unit} onValueChange={setUnit} options={unitOptions} />
      {due ? (
        <div className="grid gap-2 rounded-md border bg-card p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Son gün: {formatDayLong(due)}</span>
            <DeadlineChip now={demoToday} due={due} />
          </div>
          {skipped.length > 0 ? (
            <ul className="grid gap-1 text-muted-foreground text-xs">
              {skipped.map((h) => (
                <li key={h.date.getTime()}>
                  {formatDay(h.date)} · {h.name}
                  {h.half ? " (yarım gün)" : ""}
                  {h.estimated ? " · tahmini" : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-xs">Arada resmî tatil yok.</p>
          )}
        </div>
      ) : null}
    </Demo>
  );
}
