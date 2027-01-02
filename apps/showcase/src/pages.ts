import {
  AppWindowIcon,
  BanknoteIcon,
  BellIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartSplineIcon,
  ClipboardListIcon,
  CodeXmlIcon,
  Columns3Icon,
  CompassIcon,
  DraftingCompassIcon,
  FileChartColumnIcon,
  HardHatIcon,
  IdCardIcon,
  LayoutListIcon,
  ListChecksIcon,
  type LucideIcon,
  MessageSquareWarningIcon,
  MessagesSquareIcon,
  MousePointerClickIcon,
  PaletteIcon,
  PanelRightIcon,
  PaperclipIcon,
  Rows3Icon,
  ScaleIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  SquareMenuIcon,
  SwatchBookIcon,
  TableIcon,
  TextCursorInputIcon,
  WorkflowIcon,
} from "lucide-react";
import { type ComponentType, lazy } from "react";

/*
 * The menu: sections, their branches, and one page per component. A page is
 * a part of an area file in pages/: `demos` names the Demo titles it shows
 * (scripts/docs-check.mjs wants every demo on exactly one page).
 */

export type ShowcasePage = {
  id: string;
  label: string;
  group: string;
  branch?: string;
  icon: LucideIcon;
  /** Component names on the page, so the menu search finds them. */
  keywords: string[];
  component: ComponentType;
  /** Set when the page is a part of its area file. */
  description?: string;
  demos?: readonly string[];
};

/** An area file loads when one of its pages is first shown; the list itself is eager, the menu reads it. */
function area<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => load().then((m) => ({ default: m[name] })));
}
const AiChatPage = area(() => import("./pages/ai"), "AiChatPage");
const AiSourcesPage = area(() => import("./pages/ai"), "AiSourcesPage");
const AiStepsPage = area(() => import("./pages/ai"), "AiStepsPage");
const AuditPage = area(() => import("./pages/audit"), "AuditPage");
const AdvancedFilterPage = area(() => import("./pages/advanced-filter"), "AdvancedFilterPage");
const BasicsPage = area(() => import("./pages/basics"), "BasicsPage");
const BigFormPage = area(() => import("./pages/big-form"), "BigFormPage");
const ButtonsPage = area(() => import("./pages/buttons"), "ButtonsPage");
const ChartsPage = area(() => import("./pages/charts"), "ChartsPage");
const ChoicesPage = area(() => import("./pages/choices"), "ChoicesPage");
const CodePage = area(() => import("./pages/code"), "CodePage");
const CodeEditorPage = area(() => import("./pages/code-editor"), "CodeEditorPage");
const ColorPickerPage = area(() => import("./pages/color-picker"), "ColorPickerPage");
const ContentPage = area(() => import("./pages/content"), "ContentPage");
const DataPage = area(() => import("./pages/data"), "DataPage");
const DataTablePage = area(() => import("./pages/data-table"), "DataTablePage");
const DatesPage = area(() => import("./pages/dates"), "DatesPage");
const DesignToolsPage = area(() => import("./pages/design-tools"), "DesignToolsPage");
const DialogsPage = area(() => import("./pages/dialogs"), "DialogsPage");
const DrawerPage = area(() => import("./pages/drawer"), "DrawerPage");
const EntryTablePage = area(() => import("./pages/entry-table"), "EntryTablePage");
const LedgerSheetPage = area(() => import("./pages/ledger-sheet"), "LedgerSheetPage");
const SheetTablePage = area(() => import("./pages/sheet-table"), "SheetTablePage");
const ExplorerPage = area(() => import("./pages/explorer"), "ExplorerPage");
const FeedbackPage = area(() => import("./pages/feedback"), "FeedbackPage");
const FieldWorkPage = area(() => import("./pages/field-work"), "FieldWorkPage");
const FilesPage = area(() => import("./pages/files"), "FilesPage");
const FormFieldsPage = area(() => import("./pages/form-fields"), "FormFieldsPage");
const FormLayoutPage = area(() => import("./pages/form-layout"), "FormLayoutPage");
const FormTabsPage = area(() => import("./pages/form-tabs"), "FormTabsPage");
const FormsPage = area(() => import("./pages/forms"), "FormsPage");
const InputsPage = area(() => import("./pages/inputs"), "InputsPage");
const LabelPage = area(() => import("./pages/label"), "LabelPage");
const LauncherPage = area(() => import("./pages/launcher"), "LauncherPage");
const LegalPage = area(() => import("./pages/legal"), "LegalPage");
const MapPage = area(() => import("./pages/map"), "MapPage");
const MarkdownPage = area(() => import("./pages/markdown"), "MarkdownPage");
const MenusPage = area(() => import("./pages/menus"), "MenusPage");
const TagBadgePage = area(() => import("./pages/tag-badge"), "TagBadgePage");
const MeterPage = area(() => import("./pages/meter"), "MeterPage");
const TwoSidedBarPage = area(() => import("./pages/two-sided-bar"), "TwoSidedBarPage");
const ShareListPage = area(() => import("./pages/share-list"), "ShareListPage");
const MoneyPage = area(() => import("./pages/money"), "MoneyPage");
const MonthPickerPage = area(() => import("./pages/month-picker"), "MonthPickerPage");
const NavRailPage = area(() => import("./pages/nav-rail"), "NavRailPage");
const NavigationPage = area(() => import("./pages/navigation"), "NavigationPage");
const NotificationsPage = area(() => import("./pages/notifications"), "NotificationsPage");
const OverlaysPage = area(() => import("./pages/overlays"), "OverlaysPage");
const OverviewPage = area(() => import("./pages/overview"), "OverviewPage");
const PageLayoutPage = area(() => import("./pages/page-layout"), "PageLayoutPage");
const PanelsPage = area(() => import("./pages/panels"), "PanelsPage");
const PatternsPage = area(() => import("./pages/patterns"), "PatternsPage");
const PictureEditorPage = area(() => import("./pages/picture-editor"), "PictureEditorPage");
const ProgressPage = area(() => import("./pages/progress"), "ProgressPage");
const RangePage = area(() => import("./pages/range"), "RangePage");
const RatingPage = area(() => import("./pages/rating"), "RatingPage");
const RecordPickersPage = area(() => import("./pages/record-pickers"), "RecordPickersPage");
const ReportsPage = area(() => import("./pages/reports"), "ReportsPage");
const ShellPage = area(() => import("./pages/shell"), "ShellPage");
const SidebarPage = area(() => import("./pages/sidebar"), "SidebarPage");
const SidebarTreePage = area(() => import("./pages/sidebar-tree"), "SidebarTreePage");
const SiteMenuPage = area(() => import("./pages/site-menu"), "SiteMenuPage");
const SpinnerPage = area(() => import("./pages/spinner"), "SpinnerPage");
const TabsPage = area(() => import("./pages/tabs"), "TabsPage");
const TextDiffPage = area(() => import("./pages/text-diff"), "TextDiffPage");
const ThemingPage = area(() => import("./pages/theming"), "ThemingPage");
const TokensPage = area(() => import("./pages/tokens"), "TokensPage");
const TourPage = area(() => import("./pages/tour"), "TourPage");
const TrFieldsPage = area(() => import("./pages/tr-fields"), "TrFieldsPage");
const WindowDialogPage = area(() => import("./pages/window-dialog"), "WindowDialogPage");

type Entry = Omit<ShowcasePage, "group" | "branch" | "icon">;
/** A whole area file as one page. */
const whole = (id: string, label: string, keywords: string, component: ComponentType): Entry => ({
  id,
  label,
  keywords: keywords.split(", "),
  component,
});
/** Some demos of an area file as a page. */
const part = (
  id: string,
  label: string,
  description: string,
  keywords: string,
  component: ComponentType,
  demos: readonly string[],
): Entry => ({ ...whole(id, label, keywords, component), description, demos });

type Branch = { label: string; icon: LucideIcon; pages: Entry[] };
type Section = { label: string; pages?: (Entry & { icon: LucideIcon })[]; branches?: Branch[] };

const sections: Section[] = [
  {
    label: "Başlangıç",
    pages: [
      { ...whole("", "Genel bakış", "kurulum, giriş", OverviewPage), icon: BookOpenIcon },
      {
        ...whole("tokens", "Renkler ve tokenlar", "renk, yazı, token, font", TokensPage),
        icon: SwatchBookIcon,
      },
      {
        ...whole("theming", "Görünüm ve temalar", "tema, koyu, yoğunluk, AppearancePanel", ThemingPage),
        icon: PaletteIcon,
      },
    ],
  },
  {
    label: "Formlar",
    branches: [
      {
        label: "Düğmeler",
        icon: MousePointerClickIcon,
        pages: [
          part(
            "button",
            "Düğme",
            "Bir işlemi başlatır: altı varyant, sekiz boyut, simge ve yükleniyor durumu.",
            "Button, buton, loading, yükleniyor",
            ButtonsPage,
            ["Varyantlar", "Boyutlar", "Simgeli düğmeler", "Yükleniyor durumu"],
          ),
          part(
            "disabled-reason",
            "Devre dışı düğmenin nedeni",
            "Şimdilik kullanılamayan düğme nedenini söyler: üzerine gelince, klavyeyle, dokununca.",
            "DisabledReason, disabled, pasif, neden, kapalı düğme",
            ButtonsPage,
            ["Devre dışı düğmenin nedeni"],
          ),
          part(
            "button-group",
            "Düğme grubu",
            "Birbirine bağlı düğmeleri tek parça olarak yan yana dizer.",
            "ButtonGroup",
            ButtonsPage,
            ["Düğme grubu"],
          ),
          part(
            "split-button",
            "Bölünmüş düğme",
            "Asıl işlem ile yanındaki menüde benzer işlemler.",
            "SplitButton",
            ButtonsPage,
            ["Bölünmüş düğme"],
          ),
          part(
            "toggle",
            "Geçiş düğmesi",
            "Basılı kalan düğmeler: biçimlendirme, filtre açıp kapama.",
            "Toggle, ToggleGroup",
            FormsPage,
            ["Geçiş düğmeleri"],
          ),
          part(
            "fab",
            "Yüzen işlem düğmesi",
            "Telefonda sayfanın asıl işlemini başparmağın altında tutar.",
            "Fab, FAB",
            PageLayoutPage,
            ["Yüzen işlem düğmesi"],
          ),
        ],
      },
      {
        label: "Metin girişi",
        icon: TextCursorInputIcon,
        pages: [
          part(
            "input",
            "Metin alanı ve Field",
            "Her kontrol bir etiketle gelir; Field etiketi, kontrolü ve altındaki ipucunu ya da hata mesajını bir arada tutar.",
            "Input, Field, Textarea, Label, form",
            FormsPage,
            ["Metin alanları ve Field"],
          ),
          whole("label", "Etiket", "Label, etiket, form", LabelPage),
          part(
            "input-group",
            "Ekli alan",
            "Metin alanına birim, simge, düğme ya da kısayol ekler.",
            "InputGroup, ButtonInput, InputGroupAction, düğmeli alan, kısayol",
            InputsPage,
            ["Ekli alanlar", "Düğmeli alan", "Kendi düzeniniz"],
          ),
          part(
            "search-input",
            "Arama alanı",
            "Yazdıkça arayan, tek dokunuşla temizlenen alan.",
            "SearchInput, arama",
            InputsPage,
            ["Arama alanı"],
          ),
          part(
            "password-input",
            "Parola alanı",
            "Parolayı gösterip gizleyen alan.",
            "PasswordInput, parola, şifre",
            InputsPage,
            ["Parola alanı"],
          ),
          part(
            "number-input",
            "Sayı alanı",
            "Artırma ve azaltma düğmeli sayı girişi.",
            "NumberInput, sayı",
            InputsPage,
            ["Sayı alanı"],
          ),
          part(
            "textarea",
            "Uzayan metin alanı",
            "Yazdıkça büyüyen çok satırlı alan.",
            "Textarea, çok satırlı",
            InputsPage,
            ["Uzayan metin alanı"],
          ),
          part(
            "otp-input",
            "Tek kullanımlık kod",
            "SMS ya da doğrulama uygulamasından gelen kod için.",
            "OtpInput, kod, 2FA",
            InputsPage,
            ["Tek kullanımlık kod"],
          ),
          part(
            "tag-input",
            "Etiket alanı",
            "Bir alana birden çok kısa değer yazmak için.",
            "TagInput, etiket",
            BasicsPage,
            ["Etiket alanı"],
          ),
          part(
            "inline-edit",
            "Yerinde düzenleme",
            "Okunan bir değeri, sayfadan ayrılmadan yerinde değiştirir.",
            "InlineEdit, satır içi düzenleme",
            ContentPage,
            ["Yerinde düzenleme"],
          ),
        ],
      },
      {
        label: "Seçim",
        icon: ListChecksIcon,
        pages: [
          part("select", "Seçim kutusu", "Kısa listelerden bir değer.", "Select", FormsPage, [
            "Seçim kutusu",
          ]),
          part(
            "segmented",
            "Segment seçici",
            "Hepsi görünen iki ile beş seçenekten biri.",
            "Segmented, SegmentedOption, sekme",
            FormsPage,
            ["Segment seçici", "Segment seçici: boyutlar ve görünümler"],
          ),
          part(
            "checkbox",
            "Onay kutusu",
            "Formla birlikte kaydedilen evet ya da hayır.",
            "Checkbox",
            FormsPage,
            ["Onay kutusu"],
          ),
          part(
            "checkbox-group",
            "Onay kutusu listesi",
            "Başlıkları, sınırı ve toplu seçimi olan onay kutuları.",
            "CheckboxGroup, çoklu seçim",
            ChoicesPage,
            ["Onay kutusu listesi"],
          ),
          part("switch", "Anahtar", "Hemen etkili olan açma ve kapama.", "Switch", FormsPage, ["Anahtar"]),
          part(
            "switch-list",
            "Ayar listesi",
            "Alt alta anahtarlı ayarlar; kaydederken bekler, olmazsa geri döner.",
            "SwitchList, SwitchRow, ayarlar",
            ChoicesPage,
            ["Ayar listesi"],
          ),
          part(
            "radio-group",
            "Radyo grubu",
            "Alt alta okunan seçeneklerden biri.",
            "RadioGroup, RadioGroupItem",
            FormsPage,
            ["Radyo grubu"],
          ),
          part(
            "choice-card",
            "Seçim kartları",
            "Açıklaması olan seçenekler için kart biçiminde radyo, onay kutusu ve anahtar.",
            "RadioCard, CheckboxCard, SwitchCard, kart",
            ChoicesPage,
            ["Radyo kartları", "Resimli kartlar", "Onay kutusu kartları", "Anahtar kartları"],
          ),
          part(
            "combobox",
            "Combobox",
            "Uzun listede yazarak arayıp birini seçmek için.",
            "Combobox, arama",
            ChoicesPage,
            ["Combobox", "Combobox: yazılan değer ve zincir", "Combobox: filtrelerin yanında"],
          ),
          part(
            "tree-select",
            "Ağaçtan seçim",
            "Hesap planı ya da birim ağacı gibi basamaklı listelerden biri.",
            "TreeSelect, ağaç, hesap planı, hesap kodu, birim, dosya planı, basamaklı seçim, hiyerarşi",
            ChoicesPage,
            ["Ağaçtan seçim"],
          ),
          part(
            "multi-select",
            "Çoklu seçim",
            "Listeden birden çok değer.",
            "MultiSelect, MultiSelectButton, filtre",
            ChoicesPage,
            ["Çoklu seçim", "Araç çubuğunda çoklu seçim"],
          ),
          whole(
            "color-picker",
            "Renk seçici",
            "ColorPicker, renk, palet, katman rengi, hex",
            ColorPickerPage,
          ),
          whole("rating", "Puanlama", "Rating, puan, yıldız, yüz ifadesi, memnuniyet, anket", RatingPage),
        ],
      },
      {
        label: "Kayıt seçiciler",
        icon: TableIcon,
        pages: [
          part(
            "key-value-select",
            "Değer listesi seçici",
            "Kodu ve adı olan kısa tanım listelerinden seçer; eksik değer oradan eklenir.",
            "KeyValueSelect, anahtar değer, lookup, birim tipi, stok tipi, değer ekle",
            RecordPickersPage,
            ["Değer listesi", "Listesi de seçilen değer"],
          ),
          part(
            "entity-select",
            "Kayıt seçici",
            "Kaydı bir tablodan arayarak seçer.",
            "EntitySelect, EntityPicker, varlık seç, tablodan seç",
            RecordPickersPage,
            ["Tablodan kayıt seçimi", "Kayıt seçici: filtreler ve tam ekran"],
          ),
          part(
            "entity-multi-select",
            "Çoklu kayıt seçici",
            "Bir tablodan birden çok kayıt seçer.",
            "EntityMultiSelect, çoklu seçim",
            RecordPickersPage,
            ["Birden çok kayıt"],
          ),
          part(
            "foreign-select",
            "Yabancı anahtar seçici",
            "Yalnız anahtarı saklanan kaydı adıyla gösterir ve değiştirir.",
            "ForeignSelect, batchResolve, foreign key, ilişki",
            RecordPickersPage,
            ["Yabancı anahtar", "Listede toplu çözümleme"],
          ),
          part(
            "assignee-picker",
            "Personel ve birim seçici",
            "Bir işi kişiye ya da birime havale etmek için.",
            "AssigneePicker, personel, birim, havale, atama, müdürlük",
            ChoicesPage,
            ["Personel ve birim seçici"],
          ),
        ],
      },
      {
        label: "Aralık",
        icon: SlidersHorizontalIcon,
        pages: [
          part("slider", "Kaydırıcı", "Bir ölçek üzerinde yaklaşık değer.", "Slider, kaydırıcı", RangePage, [
            "Kaydırıcı",
          ]),
          part(
            "slider-input",
            "Kaydırıcı ve kutu",
            "Kaydırarak ya da yazarak seçilen sayı.",
            "SliderInput",
            RangePage,
            ["Kaydırıcı ve kutu"],
          ),
          part(
            "range-input",
            "Sayı aralığı",
            "En az ve en çok değerler, dağılım grafiğiyle birlikte.",
            "RangeInput, en az, en çok, dağılım",
            RangePage,
            ["Sayı aralığı"],
          ),
          part(
            "range-brush",
            "Aralık fırçası",
            "Bir şeridin üzerinde parmakla ya da fareyle aralık çizer.",
            "RangeBrush, fırça",
            RangePage,
            ["Aralık fırçası"],
          ),
          part(
            "range-chart",
            "Grafikten dönem seçimi",
            "Grafiğin altındaki şeritten dönem seçer.",
            "RangeChart, dönem",
            RangePage,
            ["Grafikten dönem seçimi"],
          ),
        ],
      },
      {
        label: "Kimlik ve adres",
        icon: IdCardIcon,
        pages: [
          part(
            "phone-input",
            "Telefon numarası",
            "Yazdıkça biçimlenen telefon alanı.",
            "PhoneInput, phoneMessages, anyPhoneMessages, telefon, yurt dışı, santral, 0850, 444",
            TrFieldsPage,
            ["Telefon numarası", "Kurum ve yurt dışı telefonu"],
          ),
          part(
            "tckn-input",
            "TC kimlik numarası",
            "Denetim basamaklarını da sınayan kimlik numarası alanı.",
            "TcknInput, tcknMessages, kimlik, KVKK",
            TrFieldsPage,
            ["TC kimlik numarası"],
          ),
          part(
            "vkn-input",
            "Vergi kimlik numarası",
            "On haneli vergi kimlik numarası.",
            "VknInput, vknMessages, VKN",
            TrFieldsPage,
            ["Vergi kimlik numarası"],
          ),
          part(
            "iban-input",
            "IBAN",
            "Dörderli gruplanan ve sınanan IBAN alanı.",
            "IbanInput, ibanMessages, banka",
            TrFieldsPage,
            ["IBAN"],
          ),
          part(
            "plate-input",
            "Araç plakası",
            "İl kodunu bilen plaka alanı.",
            "PlateInput, plateMessages, plaka",
            TrFieldsPage,
            ["Araç plakası"],
          ),
          part(
            "parcel-input",
            "Ada ve parsel",
            "Ada ile parseli yan yana alır.",
            "ParcelInput, parcelMessages, tapu",
            TrFieldsPage,
            ["Ada ve parsel"],
          ),
          part(
            "address-picker",
            "Adres",
            "İlden sokağa kadar birbirine bağlı seçimler.",
            "AddressPicker, formatAddress, changeAddress, emptyAddress, il, ilçe, mahalle, sokak, posta kodu",
            TrFieldsPage,
            ["Adres", "Adres: listeler sunucudan", "Adres: zorunlu alanlar ve hata mesajları"],
          ),
          part(
            "masks",
            "Maske yardımcıları",
            "Kimlik ve telefon bilgilerini biçimleyen, gizleyen işlevler.",
            "useMaskedInput, formatPhone, maskPhone, maskTckn, maskIban, maske",
            TrFieldsPage,
            ["Yardımcı işlevler"],
          ),
        ],
      },
      {
        label: "Para",
        icon: BanknoteIcon,
        pages: [
          part(
            "currency-input",
            "Tutar alanı",
            "Kuruşu ve binlik ayracı bilen para girişi.",
            "CurrencyInput, formatMoney, amountInWords, numberInWords, para, tutar, döviz, kuruş, yazıyla, rakam, makbuz",
            MoneyPage,
            ["Tutar alanı", "Yazıyla tutar", "Para birimi ve ayraçlar", "Sınırlar ve durumlar"],
          ),
          part(
            "calculator",
            "Hesap makinesi",
            "Tutar alanının yanında ya da tek başına açılan hesap makinesi.",
            "Calculator",
            MoneyPage,
            ["Hesap makineli", "Hesap makinesi paneli"],
          ),
          part(
            "debt-list",
            "Borç ve taksit listesi",
            "Ödenecek taksitleri gecikme zammıyla birlikte seçtirir.",
            "DebtList, lateFee, borç, taksit, gecikme zammı, emlak vergisi, ödeme",
            MoneyPage,
            ["Borç ve taksit listesi"],
          ),
        ],
      },
      {
        label: "Tarih ve saat",
        icon: CalendarDaysIcon,
        pages: [
          part("calendar", "Takvim", "Sayfada açık duran ay görünümü.", "Calendar, takvim", DatesPage, [
            "Takvim",
          ]),
          part(
            "date-picker",
            "Tarih seçici",
            "Takvimden seçilen ya da yazılan gün.",
            "DatePicker, tarih",
            DatesPage,
            ["Tarih seçici", "Yazılabilir tarih"],
          ),
          part(
            "date-range-picker",
            "Tarih aralığı seçici",
            "Başlangıç ve bitiş günü.",
            "DateRangePicker, dönem, aralık",
            DatesPage,
            ["Tarih aralığı seçici"],
          ),
          whole(
            "month-picker",
            "Ay ve yıl seçici",
            "MonthPicker, YearPicker, ay, yıl, dönem, tahakkuk, bütçe",
            MonthPickerPage,
          ),
          part(
            "time-picker",
            "Saat seçici",
            "Saat ve dakika; mesai saatleriyle sınırlanabilir.",
            "TimePicker, saat, zaman",
            DatesPage,
            ["Saat seçici", "Mesai saatleri", "Yazılabilir saat"],
          ),
          part(
            "date-time-picker",
            "Tarih ve saat seçici",
            "Gün ile saati birlikte alır.",
            "DateTimePicker, useTypedValue, yazılan tarih, yazılan saat, form",
            DatesPage,
            ["Tarih ve saat seçici", "Formda yazılan tarih ve saat"],
          ),
          part(
            "picker-field",
            "PickerField",
            "Kendi seçicinizi aynı alan görünümüyle kurmak için.",
            "PickerField",
            DatesPage,
            ["Kendi seçicin: PickerField"],
          ),
          part(
            "schedule",
            "Randevu takvimi",
            "Gün ve hafta görünümlü randevu çizelgesi.",
            "ScheduleView, randevu, gün görünümü, hafta görünümü",
            DatesPage,
            ["Randevu takvimi", "Çakışan randevular ve kapalı saatler"],
          ),
          part(
            "deadline",
            "Yasal süre",
            "Son güne ne kadar kaldığını gösterir; iş günü ve resmî tatilleri hesaplar.",
            "DeadlineChip, legalDeadline, deadlineStatus, addBusinessDays, businessDaysBetween, turkishHolidays, workCalendar, iş günü, resmî tatil, bayram, son gün",
            DatesPage,
            ["Yasal süre rozeti", "İş günü ve son gün hesabı"],
          ),
        ],
      },
      {
        label: "Form düzeni",
        icon: Columns3Icon,
        pages: [
          part(
            "form-layout",
            "Form yerleşimi",
            "Kolonlar, etiket yeri, aralık ve görünüm bir kez seçilir, bütün alanlar ona uyar.",
            "FormLayout, FormGroup, FormViewMenu, FormViewOptions, FormViewPreview, FormViewProvider, CheckField, kolon, sütun, etiket, sıkı, rahat, ön izleme",
            FormLayoutPage,
            [
              "Yerleşimi seçmek",
              "Uygulamanın form düzeni",
              "Kolonlar ve alan genişliği",
              "Etiketin yeri",
              "Aralık",
              "Çizgili form",
            ],
          ),
          part(
            "form-fields",
            "Formda alanlar",
            "Kitteki bütün alanlar bir formda, seçilen görünümde ve durumda.",
            "bütün alanlar, çizgili form, para, düğmeli alan, kayıt seçici, boş, dolu, hatalı, kapalı",
            FormFieldsPage,
            ["Bütün alanlar bir formda"],
          ),
          part(
            "form-section",
            "Form bölümleri",
            "Uzun formu katlanan bölümlere ayırır ve aralarında gezdirir.",
            "FormSection, FormNav, bölüm, yüzlerce alan",
            FormLayoutPage,
            ["Bölümler", "Yüzlerce alan"],
          ),
          part(
            "form-tabs",
            "Sekmeli form",
            "Kalabalık formu sekmelere ayırır; kapalı sekmedeki hata da görünür.",
            "FormTabs, sekme, kalabalık form, hata sayısı",
            FormTabsPage,
            ["Sekmeli form penceresi"],
          ),
          part(
            "form-rows",
            "Tekrarlanan kayıtlar",
            "Hissedar, kalem gibi tekrarlanan satırlar.",
            "FormRows, tablo, satır ekle",
            FormLayoutPage,
            ["Tekrarlanan kayıtlar"],
          ),
          part(
            "form-errors",
            "Form hataları",
            "Hata özeti ve hep görünen kaydetme çubuğu.",
            "FormErrorSummary, FormActions, FormError, hata, kaydet",
            FormLayoutPage,
            ["Hatalar ve alt çubuk", "Formun bütünüyle ilgili hata"],
          ),
          part(
            "wizard",
            "Sihirbaz",
            "Adım adım doldurulan form.",
            "Wizard, WizardStep, çok adımlı form",
            BasicsPage,
            ["Sihirbaz", "Sihirbaz: ikinci adım"],
          ),
          part(
            "stepper",
            "Adımlar",
            "Bir işin hangi adımda olduğunu gösterir.",
            "Stepper, adım",
            BasicsPage,
            ["Adımlar"],
          ),
        ],
      },
    ],
  },
  {
    label: "İçerik ve veri",
    branches: [
      {
        label: "İçerik",
        icon: LayoutListIcon,
        pages: [
          part("card", "Kart", "Birbiriyle ilgili içeriği çerçeveler.", "Card, kart", ContentPage, ["Kart"]),
          part(
            "accordion",
            "Akordeon",
            "Başlığına basınca açılan bölümler.",
            "Accordion, akordeon",
            ContentPage,
            ["Açılır bölümler"],
          ),
          part(
            "collapsible",
            "Açılır bölüm",
            "Tek bir ayrıntıyı gizleyip gösterir.",
            "Collapsible",
            NavigationPage,
            ["Açılır bölüm"],
          ),
          part(
            "description-list",
            "Etiket–değer listesi",
            "Bir kaydın bilgilerini etiketleriyle gösterir.",
            "DescriptionList, dl",
            ContentPage,
            ["Etiket–değer listesi", "Bir kaydın bilgileri"],
          ),
          whole(
            "map",
            "Harita",
            "MapView, MapBases, MapSketchCard, MapPanel, MapPanelSection, MapSign, MapKey, SwingIcon, BenchIcon, lejant, desen, simge, mahalle, CoordinateMenu, CoordinateImport, openStreetMap, googleSatellite, harita, altlık, uydu, pano, konum, çizim, çizmek, katman, numara, koordinat, NCN, KML, GeoJSON, OpenStreetMap",
            MapPage,
          ),
          part("avatar", "Avatar", "Kişinin resmi ya da baş harfleri.", "Avatar", DataPage, ["Avatar"]),
          part("badge", "Rozet", "Durumu ya da türü bir iki sözcükle söyler.", "Badge, rozet", FeedbackPage, [
            "Rozetler",
          ]),
          whole(
            "tag-badge",
            "Etiketler",
            "TagBadge, TagList, TagColorPicker, etiket, tag, renk, +3",
            TagBadgePage,
          ),
          part(
            "copy-button",
            "Kopyalanabilir değer",
            "Kimlik ve bağlantıları tek dokunuşla kopyalar.",
            "CopyButton",
            DataPage,
            ["Kopyalanabilir değerler"],
          ),
          part(
            "relative-time",
            "Göreli zaman",
            "“3 dk önce” gibi, kendini yenileyen zaman.",
            "RelativeTime",
            BasicsPage,
            ["Göreli zaman"],
          ),
          part(
            "format",
            "Biçimlendirme",
            "Sayı, tarih ve süreyi Türkçe yazan işlevler.",
            "formatNumber, formatDate, biçim",
            DataPage,
            ["Biçimlendirme yardımcıları"],
          ),
          part("kbd", "Kısayol tuşları", "Klavye kısayolunu tuş olarak gösterir.", "Kbd", NavigationPage, [
            "Kısayol tuşları",
          ]),
          part("separator", "Ayraç", "Yatay ya da dikey ince çizgi.", "Separator", NavigationPage, ["Ayraç"]),
          part("scroll-area", "Kaydırma alanı", "Kendi içinde kayan alan.", "ScrollArea", NavigationPage, [
            "Kaydırma alanı",
          ]),
          part(
            "resizable",
            "Boyutlandırılabilir paneller",
            "Aradaki çizgiden genişliği değişen paneller.",
            "ResizablePanelGroup, ResizablePanel, ResizableHandle, bölünmüş, split",
            PanelsPage,
            ["Boyutlandırılabilir paneller"],
          ),
        ],
      },
      {
        label: "Tasarım yüzeyi",
        icon: DraftingCompassIcon,
        pages: [
          part(
            "dock-layout",
            "Yerleşen paneller",
            "Bir çizimin çevresindeki sekmeli, katlanan paneller; dar pencerede çizimin üzerine gelir.",
            "DockLayout, DockPanel, useDock, panel, sekme, tasarımcı, IDE",
            DesignToolsPage,
            ["Yerleşen paneller"],
          ),
          part(
            "object-inspector",
            "Nesne gözlemcisi",
            "Seçili olanın özelliklerini ad ve hücre olarak gösterir ve değiştirir.",
            "ObjectInspector, InspectorText, InspectorNumber, InspectorSelect, InspectorColor, InspectorFont, InspectorPadding, InspectorBorders, InspectorAlign, InspectorFlags, InspectorChoice, özellik, property grid",
            DesignToolsPage,
            ["Nesne gözlemcisi"],
          ),
          part(
            "toolbox",
            "Araç kutusu",
            "Bir çizime konabilecek araçlar: bas, çift bas ya da sürükle.",
            "Toolbox, GridSizePicker, ToolbarPanel, AlignmentPad, araç, palet, sürükle bırak, tablo boyutu, alan listesi, renk, hizalama",
            DesignToolsPage,
            ["Araç kutusu", "Uzun adlar", "Panel açan düğmeler"],
          ),
          part(
            "ruler",
            "Cetvel",
            "Bir çizimin kenarındaki ölçü.",
            "Ruler, cetvel, milimetre",
            DesignToolsPage,
            ["Cetvel"],
          ),
          part(
            "code-field",
            "Kod kutusu",
            "Formül, SQL ve JSON için renkli yazma alanı.",
            "CodeField, kod, SQL, JSON, ifade, formül",
            DesignToolsPage,
            ["Kod kutusu", "Tamamlayan kod kutusu"],
          ),
          part(
            "template-field",
            "Alanlı yazı",
            "İçinde sonradan dolacak yerler olan yazı, bir mektup birleştirmedeki gibi.",
            "TemplateField, mektup, birleştirme, alan, etiket, şablon",
            DesignToolsPage,
            ["Alanlı yazı"],
          ),
          part(
            "rich-text-editor",
            "Biçimli yazı",
            "Başlık, liste, tablo ve renkle yazılan metin; içinde sonradan dolacak yerler durabilir.",
            "RichTextEditor, biçimli yazı, zengin metin, mektup, HTML, kalın, liste, tablo",
            DesignToolsPage,
            ["Biçimli yazı"],
          ),
        ],
      },
      {
        label: "Tablo ve liste",
        icon: Rows3Icon,
        pages: [
          part("table", "Tablo", "Yalın tablo parçaları.", "Table", DataPage, ["Tablo"]),
          part(
            "data-table",
            "Veri tablosu",
            "Sıralanan, sayfalanan ve telefonda satırlara dönüşen tablo.",
            "DataTable, sıralama, sütun, server side, sunucu, ağaç tablo, tree table, alt satır, MarkedText, işaretli metin, TableExport, dışa aktar, Excel, XLSX, OpenOffice, ODS, CSV, metin belgesi, indir, OverflowTip, üç nokta, uzun metin, ipucu, çoklu seçim, toplu işlem, onay kutusu, checkable, bulkActions, toplam, yekûn, alt toplam",
            DataTablePage,
            [
              "Tarayıcıda sıralama ve sayfalama",
              "Sunucu tarafında sıralama ve sayfalama",
              "Çoklu seçim ve toplu işlem",
              "Toplam satırı",
              "Tek satır hücreler",
              "Dışa aktarma",
              "Kart içinde, imleçli liste",
              "Geniş tablo",
              "Satır düğmeleri",
              "Başlıklı satırlar",
              "Ağaç satırları",
              "İçindekiler gibi okunan ağaç",
              "Durumlar",
              "Telefon görünümü",
              "Telefon satırı",
            ],
          ),
          whole(
            "entry-table",
            "Tutar yazma tablosu",
            "EntryTable, tutar girişi, toplu giriş, bütçe, tahmin, Excel gibi, yapıştır, Enter ile alt satır, klavye",
            EntryTablePage,
          ),
          whole(
            "ledger-sheet",
            "Defter sayfası",
            "LedgerSheet, muhasebe fişi, borç, alacak, hesap kodu, yevmiye, satır, klavye, mizan, kalem",
            LedgerSheetPage,
          ),
          whole(
            "sheet-table",
            "Resmî tablo",
            "SheetTable, cetvel, icmal, rapor, iki katlı başlık, geniş tablo, ızgara, grid, sabit sütun, binlerce satır",
            SheetTablePage,
          ),
          part(
            "record-list",
            "Kayıt satırları",
            "Birkaç kaydı, adı, açıklaması ve işlemleriyle satır satır gösterir.",
            "RecordList, RecordRow, liste, satır, üye, anahtar, oturum, seçim, uzaklık",
            DataPage,
            ["Kayıt satırları", "Kaydı açan satırlar", "Birini seçen dar satırlar"],
          ),
          part(
            "pagination",
            "Sayfalama",
            "Uzun listede sayfalar arasında gezdirir.",
            "Pagination",
            DataTablePage,
            ["Sayfalama"],
          ),
          part(
            "permission-matrix",
            "Yetki matrisi",
            "Rollerin yetkilerini tek tabloda değiştirir.",
            "PermissionMatrix, permissionChanges, yetki, rol, izin",
            DataTablePage,
            ["Yetki matrisi"],
          ),
          part(
            "filter-bar",
            "Filtre çubuğu",
            "Listeyi daraltan çipler.",
            "FilterBar, FilterFacetChip, FilterChip, çip, filtre",
            BasicsPage,
            ["Filtre çipleri", "Filtre çubuğu", "Filtre çubuğu: bitişik", "Filtre çubuğu: yazılan filtre"],
          ),
          part(
            "advanced-filter",
            "Gelişmiş filtre",
            "Koşullar ve iç içe “Tümü”, “Herhangi biri” grupları; sağdan karartmasız panel, telefonda alttan sayfa.",
            "AdvancedFilterPanel, AdvancedFilterButton, FilterBuilder, FilterForm, gelişmiş filtre, koşul, grup, ve, veya, filtre oluşturucu, filtre formu, şablon",
            AdvancedFilterPage,
            ["Gelişmiş filtre", "Filtre formu", "Filtre oluşturucu"],
          ),
          part(
            "tree-view",
            "Ağaç görünümü",
            "İç içe birim, klasör ve izinler; işaret kutuları ve arama.",
            "TreeView, filterTree, ağaç, işaret kutusu, çoklu seçim, izin, arama",
            BasicsPage,
            ["Ağaç görünümü", "Ağaç görünümü: işaret kutuları", "Ağaç görünümü: arama"],
          ),
          part(
            "virtual-list",
            "Sanal liste",
            "Binlerce satırı takılmadan kaydırır.",
            "VirtualList, sonsuz kaydırma, infinite",
            PanelsPage,
            ["Sanal liste"],
          ),
        ],
      },
      {
        label: "Akış ve onay",
        icon: WorkflowIcon,
        pages: [
          part(
            "timeline",
            "Zaman çizelgesi",
            "Bir işin aşamalarını sırayla gösterir.",
            "Timeline",
            ContentPage,
            ["Zaman çizelgesi"],
          ),
          part(
            "line-stops",
            "Hattın noktaları",
            "Bir hattın geçtiği noktalar, aralarındaki uzaklıkla.",
            "LineStops, LineStop, durak, güzergâh, hat, baca, akış yönü, uzaklık",
            ContentPage,
            ["Hattın noktaları"],
          ),
          part(
            "activity-feed",
            "Etkinlik akışı",
            "Kim, ne zaman, ne yaptı; yorumlarla birlikte.",
            "ActivityFeed, hareket geçmişi, yorum",
            ContentPage,
            ["Etkinlik akışı", "Etkinlik akışı: yükleniyor ve boş"],
          ),
          part(
            "approval-flow",
            "Onay zinciri",
            "Paraf ve imza sırası.",
            "ApprovalFlow, paraf, imza, EBYS",
            ContentPage,
            ["Onay zinciri"],
          ),
          whole(
            "audit-log",
            "Denetim kaydı",
            "AuditList, AuditViewer, audit, denetim, geri al, değişiklik, geçmiş, log",
            AuditPage,
          ),
        ],
      },
      {
        label: "Grafikler",
        icon: ChartSplineIcon,
        pages: [
          whole(
            "charts",
            "EChart",
            "EChart, ECharts, grafik, chart, sankey, radar, takvim, ısı haritası",
            ChartsPage,
          ),
          part(
            "stat-strip",
            "Sayı kartları",
            "Sayfanın başındaki özet sayılar.",
            "StatStrip, istatistik",
            DataPage,
            ["Sayı kartları"],
          ),
          whole("meter", "Doluluk çubuğu", "Meter, doluluk, kota, bütçe, ödenek, eşik, hedef", MeterPage),
          whole(
            "two-sided-bar",
            "İki yanlı çubuk",
            "TwoSidedBar, borç, alacak, giren, çıkan, karşılaştırma, T hesabı",
            TwoSidedBarPage,
          ),
          whole(
            "share-list",
            "Pay şeridi ve listesi",
            "ShareStrip, ShareList, pay, oran, dağılım, zemin, yüzde",
            ShareListPage,
          ),
          part(
            "stacked-bars",
            "Yığılmış çubuk grafik",
            "Bir bütünün küçük dağılımı.",
            "StackedBars",
            DataPage,
            ["Yığılmış çubuk grafik"],
          ),
          part("sparkline", "Mini grafik", "Satır içinde eğilim çizgisi.", "Sparkline", DataPage, [
            "Mini grafik",
          ]),
        ],
      },
      {
        label: "Dosya ve medya",
        icon: PaperclipIcon,
        pages: [
          whole(
            "explorer",
            "Dizinler",
            "Explorer, ExplorerItem, ExplorerPath, FolderGlyph, SheetGlyph, klasör, dizin, dosya gezgini, taşıma",
            ExplorerPage,
          ),
          part(
            "file-upload",
            "Dosya yükleme",
            "Sürükleyip bırakılan ya da kamerayla çekilen dosyalar.",
            "FileUpload, validateFiles, yükleme, ek, belge, sürükle bırak",
            FilesPage,
            [
              "Dosya listesi: her durum",
              "Canlı yükleme",
              "Kamera ve tek dosya",
              "Yerini dolduran kutu",
              "Seçilen dosyaları denetleme",
            ],
          ),
          part(
            "image-viewer",
            "Galeri ve görüntüleyici",
            "Resimleri büyütür, kaydırarak gezdirir.",
            "ImageViewer, ImageGallery, ImagePreview, galeri, yakınlaştır, büyüt",
            FilesPage,
            ["Galeri ve görüntüleyici", "Tek görsel"],
          ),
          part(
            "photo-capture",
            "Saha fotoğrafı",
            "Çekilen fotoğrafa zaman ve konum basar.",
            "PhotoCapture, stampPhoto, getLocation, konum, kamera, tutanak",
            FilesPage,
            ["Saha fotoğrafı"],
          ),
          part(
            "barcode-scanner",
            "Barkod ve QR okuyucu",
            "Kamerayla barkod ve karekod okur.",
            "BarcodeScanner, karekod, kod tara",
            FilesPage,
            ["Barkod ve QR okuyucu", "Kamera yoksa: elle yazma ve fotoğraf"],
          ),
          whole(
            "picture-editor",
            "Resim üstünde gösterme",
            "PictureEditor, drawPicture, takePagePicture, ekran görüntüsü, çizim, ok, not, kırpma, gizleme, geri bildirim",
            PictureEditorPage,
          ),
          part("pdf-viewer", "PDF görüntüleyici", "PDF belgesini sayfada açar.", "PdfViewer", FilesPage, [
            "PDF görüntüleyici",
            "PDF açılamadığında",
          ]),
          part(
            "signature-pad",
            "İmza alanı",
            "Parmak, kalem ya da fareyle imza.",
            "SignaturePad, signatureToSvg, imza, tutanak",
            FormsPage,
            ["İmza alanı", "İmza alanı: boş ve zorunlu", "İmza alanı: devre dışı ve salt okunur"],
          ),
        ],
      },
      {
        label: "Kod ve belge",
        icon: CodeXmlIcon,
        pages: [
          part(
            "code-block",
            "Kod bloğu",
            "Renklendirilmiş, kopyalanabilir kod.",
            "CodeBlock, CodeMark, kod, bulgu, işaretli satır",
            CodePage,
            ["Kod bloğu", "Uzun bir komut", "İşaretli satırlar"],
          ),
          whole(
            "code-editor",
            "Kod düzenleyici",
            "CodeEditor, CodeMark, editör, betik, script, bash, shell, kod yazma, bulgu",
            CodeEditorPage,
          ),
          whole(
            "text-diff",
            "Metin karşılaştırma",
            "TextDiff, diffLines, diff, fark, sürüm, karşılaştır, eklenen, silinen satır",
            TextDiffPage,
          ),
          part("json-viewer", "JSON görüntüleyici", "Katlanan JSON ağacı.", "JsonViewer", CodePage, [
            "JSON görüntüleyici",
          ]),
          part(
            "stack-trace",
            "Yığın izi",
            "Hata yığınını okunur kılar.",
            "StackTrace, stack trace",
            CodePage,
            ["Yığın izi"],
          ),
          part(
            "log-viewer",
            "Günlük görüntüleyici",
            "Uzun günlükleri filtreler ve canlı izler.",
            "LogViewer, log, useVirtualizer",
            CodePage,
            ["Günlük görüntüleyici"],
          ),
          part(
            "qr-code",
            "QR kod",
            "Telefonla okunacak kod çizer.",
            "QrCode, qrModules, qrPath, karekod, kimlik doğrulayıcı, otpauth",
            CodePage,
            ["QR kod"],
          ),
          part(
            "markdown-viewer",
            "Markdown görüntüleyici",
            "Markdown belgesini okutur.",
            "Markdown, MarkdownViewer, parseMarkdown, md, kılavuz",
            MarkdownPage,
            ["Belge görüntüleyici", "Kart içinde"],
          ),
          part(
            "markdown-editor",
            "Markdown düzenleyici",
            "Araç çubuklu Markdown editörü.",
            "MarkdownEditor, editör",
            MarkdownPage,
            ["Düzenleyici"],
          ),
        ],
      },
    ],
  },
  {
    label: "Belediye işleri",
    branches: [
      {
        label: "Raporlar",
        icon: FileChartColumnIcon,
        pages: [
          part(
            "report-viewer",
            "Rapor görüntüleyici",
            "Raporu çalıştırır, gezdirir ve dışa aktarır.",
            "ReportViewer, ReportViewerApi, rapor, dışa aktar, yazdır, PDF, Excel, kırılım",
            ReportsPage,
            ["Görüntüleyici"],
          ),
          part(
            "report-parameter-form",
            "Rapor parametreleri",
            "Raporun parametre formu, tek başına.",
            "ReportParameterForm, useReportParameterForm, parametre",
            ReportsPage,
            ["Parametre formu tek başına"],
          ),
        ],
      },
      {
        label: "Saha",
        icon: HardHatIcon,
        pages: [
          part(
            "inspection-checklist",
            "Denetim listesi",
            "Sahada doldurulan kontrol listesi.",
            "InspectionChecklist, denetim formu, kontrol listesi, uygunsuzluk",
            FieldWorkPage,
            ["Denetim listesi", "Tamamlanmış denetim"],
          ),
          part(
            "sync-queue",
            "Gönderim kuyruğu",
            "Bağlantı yokken biriken kayıtlar.",
            "SyncQueue, SyncQueueButton, çevrimdışı",
            FieldWorkPage,
            ["Gönderim kuyruğu", "Uygulama çubuğunda kuyruk düğmesi"],
          ),
          part(
            "route-list",
            "Rota listesi",
            "Günün durakları ve yol tarifi.",
            "RouteList, rota, durak, güzergâh",
            FieldWorkPage,
            ["Rota listesi"],
          ),
          part(
            "before-after",
            "Önce ve sonra",
            "İki fotoğrafı üst üste karşılaştırır.",
            "BeforeAfter, karşılaştırma, fotoğraf",
            FieldWorkPage,
            ["Önce ve sonra", "Yan yana ve eksik fotoğraf"],
          ),
        ],
      },
      {
        label: "Mevzuat",
        icon: ScaleIcon,
        pages: [
          part(
            "legal-chip",
            "Mevzuat çipi",
            "Dayanak maddeyi ve önemini gösterir.",
            "LegalChip, mevzuat, kanun, madde, hukuk",
            LegalPage,
            ["Önem dereceleri", "Etiketin yanında", "Birden fazla madde"],
          ),
          part("kvkk-chip", "KVKK çipi", "Kişisel veri uyarısı.", "KvkkChip, KVKK, kişisel veri", LegalPage, [
            "KVKK çipi",
          ]),
        ],
      },
    ],
  },
  {
    label: "Yapay zekâ",
    branches: [
      {
        label: "Sohbet",
        icon: MessagesSquareIcon,
        pages: [
          part(
            "chat",
            "Asistan sohbeti",
            "Konuşma akışı ve komut kutusu bir arada.",
            "ChatThread, useStickToBottom, closeStreamingMarkdown, YZ, AI, asistan, sohbet",
            AiChatPage,
            ["Asistan sohbeti"],
          ),
          part(
            "chat-message",
            "Mesaj",
            "Akan, kesilen ve hata veren mesajlar.",
            "ChatMessage, ChatMessageActions, mesaj, AI",
            AiChatPage,
            ["Mesaj durumları"],
          ),
          part(
            "prompt-input",
            "Komut kutusu",
            "Dosya eklenebilen yazma kutusu.",
            "PromptInput, PromptAttachment, prompt, AI",
            AiChatPage,
            ["Komut kutusu"],
          ),
          part(
            "prompt-suggestions",
            "Önerilen sorular",
            "Konuşmayı başlatan öneriler.",
            "PromptSuggestions, AI",
            AiChatPage,
            ["Önerilen sorular"],
          ),
        ],
      },
      {
        label: "Yanıtın dayanağı",
        icon: SparklesIcon,
        pages: [
          part(
            "tool-call",
            "Düşünme ve araçlar",
            "Asistanın düşünmesi ve onay isteyen araç çağrıları.",
            "Reasoning, ToolCall, araç çağrısı, onay, AI",
            AiStepsPage,
            ["Düşünme ve araç çağrısı", "Araç durumları ve onay"],
          ),
          part(
            "source-list",
            "Kaynaklar ve atıflar",
            "Yanıtın dayandığı belgeler.",
            "SourceList, Citation, citationLinks, kaynak, atıf, AI",
            AiSourcesPage,
            ["Kaynaklar ve atıflar"],
          ),
          part(
            "ai-disclosure",
            "Yapay zekâ bildirimi",
            "İçeriğin yapay zekâyla üretildiğini söyler.",
            "AiDisclosure, AI",
            AiSourcesPage,
            ["Yapay zekâ bildirimi"],
          ),
        ],
      },
    ],
  },
  {
    label: "Bildirim ve katmanlar",
    branches: [
      {
        label: "Geri bildirim",
        icon: BellIcon,
        pages: [
          part("alert", "Uyarı kutusu", "Sayfada kalan bilgi, uyarı ve hata.", "Alert", FeedbackPage, [
            "Uyarı kutuları",
          ]),
          part(
            "toast",
            "Bildirim (toast)",
            "Olanı doğrulayan, kendiliğinden kaybolan kısa mesaj.",
            "toast, Toaster, sonner",
            FeedbackPage,
            ["Bildirimler (toast)"],
          ),
          part(
            "states",
            "Durum ekranları",
            "İçerik yokken, hata olduğunda ya da iş bittiğinde gösterilenler.",
            "EmptyState, ErrorState, SuccessState, başarı, boş",
            FeedbackPage,
            ["Boş ve hata durumları", "Başarı durumu"],
          ),
          part("skeleton", "İskelet", "Yüklenirken içeriğin biçimi.", "Skeleton, yükleniyor", FeedbackPage, [
            "İskelet",
          ]),
          whole("progress", "İlerleme çubuğu", "Progress, ilerleme, yüzde", ProgressPage),
          whole("spinner", "Bekleme simgesi", "Spinner, yükleniyor, bekliyor", SpinnerPage),
          part(
            "notifications",
            "Bildirim paneli",
            "Zil düğmesi ve bildirim listesi.",
            "NotificationPanel, NotificationList, zil, okunmamış",
            NotificationsPage,
            ["Bildirim paneli", "Bildirim listesi", "Boş ve yükleniyor"],
          ),
          part(
            "connection-banner",
            "Bağlantı şeridi",
            "İnternet kesildiğini ve geldiğini söyler.",
            "ConnectionBanner, useOnline, çevrimdışı, internet",
            NotificationsPage,
            ["Bağlantı şeridi", "Canlı bağlantı durumu"],
          ),
        ],
      },
      {
        label: "Diyaloglar",
        icon: MessageSquareWarningIcon,
        pages: [
          part(
            "dialog",
            "Diyalog",
            "Sayfanın önünde açılan, odağı içinde tutan pencere.",
            "Dialog, DialogBody",
            OverlaysPage,
            ["Diyalog", "Uzun form", "İç içe katmanlar"],
          ),
          whole(
            "window-dialog",
            "Pencere",
            "WindowDialog, WindowDialogForm, WindowDialogMain, WindowDialogAside, form penceresi, adımlı pencere, sihirbaz, modal, taşınır, boyutlanır, tam ekran, SidePanel, SidePanelArea",
            WindowDialogPage,
          ),
          part(
            "message-dialog",
            "Mesaj diyaloğu",
            "Okunduğunun bilinmesi gereken tek mesaj.",
            "MessageDialog, AlertDialog",
            DialogsPage,
            ["Mesaj (alert dialog)"],
          ),
          part(
            "confirm-dialog",
            "Onay diyaloğu",
            "Geri alınamayan işlerden önce sorar.",
            "ConfirmDialog, onay",
            DialogsPage,
            ["Onay"],
          ),
          part("input-dialog", "Girdi diyaloğu", "Tek bir değer ister.", "InputDialog, prompt", DialogsPage, [
            "Girdi",
          ]),
          part(
            "busy-dialog",
            "Meşgul diyaloğu",
            "İş sürerken ekranı bekletir.",
            "BusyDialog, Spinner",
            DialogsPage,
            ["Meşgul"],
          ),
          part(
            "progress-dialog",
            "İlerleme diyaloğu",
            "Uzun işin yüzdesini gösterir.",
            "ProgressDialog, Progress",
            DialogsPage,
            ["İlerleme"],
          ),
          part(
            "loading-dialog",
            "Yükleniyor diyaloğu",
            "İçeriği gelirken açılan diyalog.",
            "LoadingDialog",
            DialogsPage,
            ["Yükleniyor"],
          ),
          part(
            "countdown-dialog",
            "Geri sayım diyaloğu",
            "Süre dolunca işlemi yapar.",
            "CountdownDialog",
            DialogsPage,
            ["Geri sayım"],
          ),
          part(
            "unsaved-changes",
            "Kaydedilmemiş değişiklikler",
            "Formdan çıkarken uyarır.",
            "UnsavedChangesDialog, useUnsavedChanges, isDirty, createLeaveGate, sayfadan çık, çekmece",
            DialogsPage,
            ["Kaydedilmemiş değişiklikler", "Çekmecede form"],
          ),
          part(
            "dialog-host",
            "Komutla açma",
            "Diyaloğu bir işlevden açıp yanıtını bekler.",
            "DialogHost, confirm, alert",
            DialogsPage,
            ["Komutla açma"],
          ),
        ],
      },
      {
        label: "Paneller ve ipuçları",
        icon: PanelRightIcon,
        pages: [
          part("sheet", "Yan panel", "Ekranın kenarından açılan panel.", "Sheet, yan panel", OverlaysPage, [
            "Yan panel",
          ]),
          whole("drawer", "Çekmece", "Drawer, panel, bottom sheet, resizable, boyut, inspector", DrawerPage),
          part("popover", "Açılır pencere", "Düğmenin yanında açılan küçük alan.", "Popover", OverlaysPage, [
            "Açılır pencere",
          ]),
          part("tooltip", "İpucu", "Üzerine gelince çıkan kısa açıklama.", "Tooltip", OverlaysPage, [
            "İpucu",
          ]),
          part("hover-card", "Önizleme kartı", "Bağlantının önizlemesi.", "HoverCard", OverlaysPage, [
            "Önizleme kartı",
          ]),
          whole("tour", "Tanıtım turu", "Tour, useTour, tur, ilk giriş, tanıtım, onboarding", TourPage),
        ],
      },
      {
        label: "Menüler",
        icon: SquareMenuIcon,
        pages: [
          part(
            "dropdown-menu",
            "Açılır menü",
            "Düğmeden açılan işlemler; telefonda alttan sayfa olur.",
            "DropdownMenu, ActionMenu",
            MenusPage,
            ["Açılır menü", "Geçiş ve kişi menüsü"],
          ),
          part(
            "dropdown-menu-base",
            "Temel menü",
            "Menünün ham parçaları.",
            "DropdownMenu, DropdownMenuItem",
            OverlaysPage,
            ["Temel menü"],
          ),
          part(
            "context-menu",
            "Sağ tık menüsü",
            "Sağ tıkla ya da uzun basınca açılır.",
            "ContextMenu, ActionContextMenu, bağlam menüsü, uzun bas",
            MenusPage,
            ["Sağ tık menüsü", "Satırlarda"],
          ),
          part(
            "action-sheet",
            "Alttan açılan menü",
            "Telefonda işlemleri alttan açar.",
            "ActionSheet",
            PageLayoutPage,
            ["Alttan açılan menü"],
          ),
          part(
            "command",
            "Komut paleti",
            "Klavyeyle her yere gitmek için.",
            "Command, CommandDialog",
            OverlaysPage,
            ["Komut paleti"],
          ),
        ],
      },
    ],
  },
  {
    label: "Uygulama",
    branches: [
      {
        label: "Uygulama kabuğu",
        icon: AppWindowIcon,
        pages: [
          whole(
            "app-shell",
            "Uygulama kabuğu",
            "AppShell, app bar, üst çubuk, alt menü, bottom nav, banner, iskelet, layout, PageTabs, AppShellPageActions, sekme, açık sayfalar",
            ShellPage,
          ),
          whole("sidebar", "Kenar çubuğu", "Sidebar, menü, navigasyon", SidebarPage),
          whole(
            "sidebar-tree",
            "Ağaç menü",
            "SidebarTree, SidebarTreeBranch, kenar çubuğu, tree",
            SidebarTreePage,
          ),
          whole(
            "nav-rail",
            "Ray menü",
            "NavRail, navigation rail, ray, dar menü, simge menü, alt sekme, bottom nav",
            NavRailPage,
          ),
          whole(
            "launcher",
            "Modül ekranı",
            "ModuleLauncher, ModuleGrid, ModuleTile, uygulama, başlatıcı, launcher, dashboard, modül",
            LauncherPage,
          ),
        ],
      },
      {
        label: "Sayfa ve gezinme",
        icon: CompassIcon,
        pages: [
          part(
            "page",
            "Sayfa düzeni",
            "Başlığı, işlemleri ve içeriğiyle bir sayfanın iskeleti.",
            "PageWrapper, PageAction, footer, alt menü",
            PageLayoutPage,
            ["Tam sayfa", "Telefon", "Telefon: tek işlem", "Parçalar"],
          ),
          part(
            "toolbar",
            "Araç çubuğu",
            "Sayfanın ya da listenin işlem düğmeleri.",
            "Toolbar, PageActionToolbar, FoldingToolbar, katlanan araç çubuğu",
            PageLayoutPage,
            ["Sayfa araç çubuğu", "Araç çubuğu", "Katlanan araç çubuğu"],
          ),
          whole(
            "tabs",
            "Sekmeler",
            "Tabs, TabsList, TabsTrigger, TabsNav, TabsMenu, useTabsOverflow, sekme, rozet, kapatılabilir, lazy, taşan sekmeler, diğer sekmeler",
            TabsPage,
          ),
          part(
            "breadcrumb",
            "Konum çubuğu",
            "Sayfanın nerede olduğunu gösterir.",
            "Breadcrumb",
            NavigationPage,
            ["Konum (breadcrumb)"],
          ),
          whole(
            "site-menu",
            "Site menüsü",
            "SiteMenu, NavigationMenu, üst menü, vatandaş, web sitesi",
            SiteMenuPage,
          ),
        ],
      },
    ],
  },
  {
    label: "Örnekler",
    pages: [
      { ...whole("patterns", "Sayfa kalıpları", "liste, form, boş durum", PatternsPage), icon: TableIcon },
      {
        ...whole(
          "big-form",
          "Büyük form",
          "FormLayout, form, ruhsat, yüzlerce alan, bölüm menüsü, alan ara",
          BigFormPage,
        ),
        icon: ClipboardListIcon,
      },
    ],
  },
];

/** Every page, in menu order. */
export const pages: ShowcasePage[] = sections.flatMap(({ label: group, pages: top = [], branches = [] }) => [
  ...top.map((page) => ({ ...page, group })),
  ...branches.flatMap(({ label: branch, icon, pages: list }) =>
    list.map((page) => ({ ...page, group, branch, icon })),
  ),
]);

/** The menu's branches with their icons; a page without one sits at the top of its section. */
export const branchIcons: Record<string, LucideIcon> = Object.fromEntries(
  sections.flatMap(({ branches = [] }) => branches.map(({ label, icon }) => [label, icon])),
);

/** Addresses of the area pages there were before each component had its own. */
export const movedPages: Record<string, string> = {
  buttons: "button",
  forms: "input",
  inputs: "input-group",
  "tr-fields": "phone-input",
  money: "currency-input",
  files: "file-upload",
  choices: "combobox",
  range: "range-brush",
  "record-pickers": "key-value-select",
  dates: "calendar",
  content: "card",
  basics: "filter-bar",
  code: "code-block",
  markdown: "markdown-viewer",
  panels: "resizable",
  "design-tools": "dock-layout",
  data: "stat-strip",
  reports: "report-viewer",
  audit: "audit-log",
  "field-work": "inspection-checklist",
  legal: "legal-chip",
  ai: "chat",
  "ai-steps": "tool-call",
  "ai-sources": "source-list",
  feedback: "alert",
  overlays: "dialog",
  menus: "dropdown-menu",
  dialogs: "message-dialog",
  shell: "app-shell",
  navigation: "breadcrumb",
};
