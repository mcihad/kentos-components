import { AppearancePanel } from "@kentos/components/common/appearance-panel";
import { DialogHost } from "@kentos/components/common/dialog-host";
import {
  AppShell,
  AppShellActions,
  AppShellBreadcrumb,
  AppShellHeader,
  AppShellMain,
  AppShellMenuButton,
  AppShellSidebar,
} from "@kentos/components/layout/app-shell";
import {
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarItem,
  SidebarSearch,
  SidebarTree,
  SidebarTreeBranch,
} from "@kentos/components/layout/sidebar";
import { useAppearance } from "@kentos/components/lib/theme";
import { BreadcrumbItem, BreadcrumbPage, BreadcrumbSeparator } from "@kentos/components/ui/breadcrumb";
import { Button } from "@kentos/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@kentos/components/ui/sheet";
import { Skeleton } from "@kentos/components/ui/skeleton";
import { Toaster, type ToastTone } from "@kentos/components/ui/sonner";
import { TooltipProvider } from "@kentos/components/ui/tooltip";
import {
  AppWindowIcon,
  BanknoteIcon,
  BellIcon,
  BellRingIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartColumnIcon,
  ChartSplineIcon,
  ClipboardListIcon,
  CodeXmlIcon,
  Columns3Icon,
  CompassIcon,
  DatabaseIcon,
  FileChartColumnIcon,
  FileTextIcon,
  FolderOpenIcon,
  FormInputIcon,
  HardHatIcon,
  HistoryIcon,
  IdCardIcon,
  LayersIcon,
  LayoutGridIcon,
  LayoutListIcon,
  LayoutTemplateIcon,
  ListChecksIcon,
  ListTreeIcon,
  type LucideIcon,
  MessageSquareWarningIcon,
  MessagesSquareIcon,
  MoonIcon,
  MousePointerClickIcon,
  PaletteIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PanelsLeftRightIcon,
  PanelsTopLeftIcon,
  PaperclipIcon,
  Rows3Icon,
  ScaleIcon,
  ShapesIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  SquareMenuIcon,
  SquarePenIcon,
  SunIcon,
  SwatchBookIcon,
  TableIcon,
  TextCursorInputIcon,
  WrenchIcon,
} from "lucide-react";
import { type ComponentType, lazy, Suspense, startTransition, useEffect, useRef, useState } from "react";
import { type PageMeta, PageMetaContext, ToastToneContext } from "./demo";

/**
 * A page loads when it is first shown, so the first load carries the frame
 * and the menu, not every demo. The `pages` list below stays eager: the menu
 * and its search read it.
 */
function lazyPage<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => load().then((m) => ({ default: m[name] })));
}
const AiChatPage = lazyPage(() => import("./pages/ai"), "AiChatPage");
const AiSourcesPage = lazyPage(() => import("./pages/ai"), "AiSourcesPage");
const AiStepsPage = lazyPage(() => import("./pages/ai"), "AiStepsPage");
const AuditPage = lazyPage(() => import("./pages/audit"), "AuditPage");
const BasicsPage = lazyPage(() => import("./pages/basics"), "BasicsPage");
const ButtonsPage = lazyPage(() => import("./pages/buttons"), "ButtonsPage");
const ChartsPage = lazyPage(() => import("./pages/charts"), "ChartsPage");
const ChoicesPage = lazyPage(() => import("./pages/choices"), "ChoicesPage");
const RecordPickersPage = lazyPage(() => import("./pages/record-pickers"), "RecordPickersPage");
const CodePage = lazyPage(() => import("./pages/code"), "CodePage");
const ContentPage = lazyPage(() => import("./pages/content"), "ContentPage");
const DataPage = lazyPage(() => import("./pages/data"), "DataPage");
const DataTablePage = lazyPage(() => import("./pages/data-table"), "DataTablePage");
const DatesPage = lazyPage(() => import("./pages/dates"), "DatesPage");
const DialogsPage = lazyPage(() => import("./pages/dialogs"), "DialogsPage");
const DrawerPage = lazyPage(() => import("./pages/drawer"), "DrawerPage");
const FeedbackPage = lazyPage(() => import("./pages/feedback"), "FeedbackPage");
const FilesPage = lazyPage(() => import("./pages/files"), "FilesPage");
const FieldWorkPage = lazyPage(() => import("./pages/field-work"), "FieldWorkPage");
const ReportsPage = lazyPage(() => import("./pages/reports"), "ReportsPage");
const BigFormPage = lazyPage(() => import("./pages/big-form"), "BigFormPage");
const FormLayoutPage = lazyPage(() => import("./pages/form-layout"), "FormLayoutPage");
const RangePage = lazyPage(() => import("./pages/range"), "RangePage");
const FormsPage = lazyPage(() => import("./pages/forms"), "FormsPage");
const InputsPage = lazyPage(() => import("./pages/inputs"), "InputsPage");
const LauncherPage = lazyPage(() => import("./pages/launcher"), "LauncherPage");
const LegalPage = lazyPage(() => import("./pages/legal"), "LegalPage");
const MarkdownPage = lazyPage(() => import("./pages/markdown"), "MarkdownPage");
const MenusPage = lazyPage(() => import("./pages/menus"), "MenusPage");
const MoneyPage = lazyPage(() => import("./pages/money"), "MoneyPage");
const NavigationPage = lazyPage(() => import("./pages/navigation"), "NavigationPage");
const NotificationsPage = lazyPage(() => import("./pages/notifications"), "NotificationsPage");
const OverlaysPage = lazyPage(() => import("./pages/overlays"), "OverlaysPage");
const OverviewPage = lazyPage(() => import("./pages/overview"), "OverviewPage");
const PageLayoutPage = lazyPage(() => import("./pages/page-layout"), "PageLayoutPage");
const PanelsPage = lazyPage(() => import("./pages/panels"), "PanelsPage");
const PatternsPage = lazyPage(() => import("./pages/patterns"), "PatternsPage");
const ShellPage = lazyPage(() => import("./pages/shell"), "ShellPage");
const SidebarPage = lazyPage(() => import("./pages/sidebar"), "SidebarPage");
const SidebarTreePage = lazyPage(() => import("./pages/sidebar-tree"), "SidebarTreePage");
const TabsPage = lazyPage(() => import("./pages/tabs"), "TabsPage");
const ThemingPage = lazyPage(() => import("./pages/theming"), "ThemingPage");
const TokensPage = lazyPage(() => import("./pages/tokens"), "TokensPage");
const TrFieldsPage = lazyPage(() => import("./pages/tr-fields"), "TrFieldsPage");

/** The branches of the menu tree; a page without one sits at the top of its group. */
const branches = {
  forms: { label: "Formlar", icon: SquarePenIcon },
  content: { label: "İçerik ve veri", icon: DatabaseIcon },
  ai: { label: "Yapay zekâ", icon: SparklesIcon },
  layers: { label: "Katmanlar ve bildirim", icon: LayersIcon },
  app: { label: "Uygulama ve gezinme", icon: CompassIcon },
};

type ShowcasePage = {
  id: string;
  label: string;
  group: string;
  branch?: keyof typeof branches;
  icon: LucideIcon;
  /** Component names on the page, so the menu search finds them. */
  keywords: string[];
  component: ComponentType;
};

const pages: ShowcasePage[] = [
  {
    id: "",
    label: "Genel bakış",
    group: "Başlangıç",
    icon: BookOpenIcon,
    keywords: ["kurulum", "giriş"],
    component: OverviewPage,
  },
  {
    id: "tokens",
    label: "Renkler ve tokenlar",
    group: "Başlangıç",
    icon: SwatchBookIcon,
    keywords: ["renk", "yazı", "token", "font"],
    component: TokensPage,
  },
  {
    id: "theming",
    label: "Görünüm ve temalar",
    group: "Başlangıç",
    icon: PaletteIcon,
    keywords: ["tema", "koyu", "yoğunluk", "AppearancePanel"],
    component: ThemingPage,
  },
  {
    id: "buttons",
    label: "Düğmeler",
    group: "Bileşenler",
    branch: "forms",
    icon: MousePointerClickIcon,
    keywords: ["Button", "ButtonGroup", "SplitButton", "loading", "yükleniyor", "buton"],
    component: ButtonsPage,
  },
  {
    id: "forms",
    label: "Form elemanları",
    group: "Bileşenler",
    branch: "forms",
    icon: FormInputIcon,
    keywords: [
      "Input",
      "Select",
      "Checkbox",
      "Switch",
      "RadioGroup",
      "Field",
      "Segmented",
      "Textarea",
      "SignaturePad",
      "imza",
      "tutanak",
      "signatureToSvg",
    ],
    component: FormsPage,
  },
  {
    id: "form-layout",
    label: "Form yerleşimi",
    group: "Bileşenler",
    branch: "forms",
    icon: Columns3Icon,
    keywords: [
      "FormLayout",
      "FormSection",
      "FormGroup",
      "FormActions",
      "FormErrorSummary",
      "FormRows",
      "FormNav",
      "FormViewMenu",
      "CheckField",
      "kolon",
      "sütun",
      "etiket",
      "sıkı",
      "rahat",
      "bölüm",
      "tablo",
    ],
    component: FormLayoutPage,
  },
  {
    id: "inputs",
    label: "Girdiler",
    group: "Bileşenler",
    branch: "forms",
    icon: TextCursorInputIcon,
    keywords: [
      "InputGroup",
      "ButtonInput",
      "InputGroupAction",
      "düğmeli alan",
      "kısayol",
      "SearchInput",
      "PasswordInput",
      "NumberInput",
      "Textarea",
      "OtpInput",
      "arama",
      "parola",
      "sayı",
      "kod",
      "2FA",
    ],
    component: InputsPage,
  },
  {
    id: "tr-fields",
    label: "Kimlik ve iletişim alanları",
    group: "Bileşenler",
    branch: "forms",
    icon: IdCardIcon,
    keywords: [
      "PhoneInput",
      "TcknInput",
      "IbanInput",
      "PlateInput",
      "VknInput",
      "ParcelInput",
      "plateMessages",
      "vknMessages",
      "parcelMessages",
      "plaka",
      "araç",
      "vergi kimlik no",
      "VKN",
      "ada",
      "parsel",
      "tapu",
      "phoneMessages",
      "tcknMessages",
      "ibanMessages",
      "AddressPicker",
      "formatAddress",
      "changeAddress",
      "emptyAddress",
      "adres",
      "il",
      "ilçe",
      "mahalle",
      "sokak",
      "posta kodu",
      "useMaskedInput",
      "formatPhone",
      "maskPhone",
      "maskTckn",
      "maskIban",
      "telefon",
      "TC kimlik no",
      "kimlik",
      "IBAN",
      "KVKK",
      "maske",
    ],
    component: TrFieldsPage,
  },
  {
    id: "money",
    label: "Para girişi",
    group: "Bileşenler",
    branch: "forms",
    icon: BanknoteIcon,
    keywords: [
      "CurrencyInput",
      "Calculator",
      "DebtList",
      "lateFee",
      "borç",
      "taksit",
      "gecikme zammı",
      "emlak vergisi",
      "ödeme",
      "formatMoney",
      "para",
      "tutar",
      "döviz",
      "kuruş",
      "ondalık",
      "hesap makinesi",
    ],
    component: MoneyPage,
  },
  {
    id: "files",
    label: "Dosya ve görsel",
    group: "Bileşenler",
    branch: "forms",
    icon: PaperclipIcon,
    keywords: [
      "PhotoCapture",
      "stampPhoto",
      "getLocation",
      "saha fotoğrafı",
      "konum",
      "kamera",
      "tutanak",
      "FileUpload",
      "ImageViewer",
      "ImageGallery",
      "validateFiles",
      "BarcodeScanner",
      "barkod",
      "karekod",
      "QR",
      "kod tara",
      "PdfViewer",
      "PDF",
      "PDF görüntüleyici",
      "dosya",
      "yükleme",
      "ek",
      "belge",
      "fotoğraf",
      "kamera",
      "görsel",
      "galeri",
      "sürükle bırak",
      "yakınlaştır",
    ],
    component: FilesPage,
  },
  {
    id: "choices",
    label: "Seçim bileşenleri",
    group: "Bileşenler",
    branch: "forms",
    icon: ListChecksIcon,
    keywords: [
      "Combobox",
      "MultiSelect",
      "AssigneePicker",
      "personel",
      "birim",
      "havale",
      "atama",
      "müdürlük",
      "CheckboxCard",
      "CheckboxGroup",
      "SwitchList",
      "RadioCard",
      "SwitchCard",
      "kart",
      "çoklu seçim",
      "onay kutusu",
      "anahtar",
      "ayarlar",
    ],
    component: ChoicesPage,
  },
  {
    id: "range",
    label: "Aralık seçimi",
    group: "Bileşenler",
    branch: "forms",
    icon: SlidersHorizontalIcon,
    keywords: [
      "Slider",
      "SliderInput",
      "RangeInput",
      "RangeBrush",
      "RangeChart",
      "kaydırıcı",
      "dönem",
      "fırça",
      "en az",
      "en çok",
      "dağılım",
    ],
    component: RangePage,
  },
  {
    id: "record-pickers",
    label: "Kayıt seçiciler",
    group: "Bileşenler",
    branch: "forms",
    icon: TableIcon,
    keywords: [
      "KeyValueSelect",
      "EntitySelect",
      "EntityPicker",
      "EntityMultiSelect",
      "ForeignSelect",
      "batchResolve",
      "çoklu seçim",
      "anahtar değer",
      "key value",
      "lookup",
      "birim tipi",
      "stok tipi",
      "yabancı anahtar",
      "foreign key",
      "ilişki",
      "varlık seç",
      "tablodan seç",
      "değer ekle",
    ],
    component: RecordPickersPage,
  },
  {
    id: "dates",
    label: "Tarihler",
    group: "Bileşenler",
    branch: "forms",
    icon: CalendarDaysIcon,
    keywords: [
      "Calendar",
      "DatePicker",
      "DateRangePicker",
      "TimePicker",
      "DateTimePicker",
      "PickerField",
      "ScheduleView",
      "DeadlineChip",
      "legalDeadline",
      "deadlineStatus",
      "addBusinessDays",
      "businessDaysBetween",
      "turkishHolidays",
      "workCalendar",
      "iş günü",
      "resmî tatil",
      "bayram",
      "yasal süre",
      "son gün",
      "randevu takvimi",
      "gün görünümü",
      "hafta görünümü",
      "takvim",
      "tarih",
      "saat",
      "zaman",
      "randevu",
      "aralık",
      "dönem",
    ],
    component: DatesPage,
  },
  {
    id: "content",
    label: "İçerik düzeni",
    group: "Bileşenler",
    branch: "content",
    icon: LayoutListIcon,
    keywords: [
      "Card",
      "kart",
      "Accordion",
      "akordeon",
      "DescriptionList",
      "InlineEdit",
      "yerinde düzenleme",
      "satır içi düzenleme",
      "ApprovalFlow",
      "onay zinciri",
      "paraf",
      "imza",
      "EBYS",
      "Timeline",
      "zaman çizelgesi",
      "ActivityFeed",
      "etkinlik akışı",
      "hareket geçmişi",
      "yorum",
      "dl",
    ],
    component: ContentPage,
  },
  {
    id: "basics",
    label: "Temel parçalar",
    group: "Bileşenler",
    branch: "content",
    icon: ShapesIcon,
    keywords: [
      "RelativeTime",
      "göreli zaman",
      "FilterBar",
      "FilterFacetChip",
      "filtre",
      "FilterChip",
      "çip",
      "süzgeç",
      "TagInput",
      "etiket",
      "Stepper",
      "adım",
      "sihirbaz",
      "Wizard",
      "WizardStep",
      "çok adımlı form",
      "TreeView",
      "ağaç",
    ],
    component: BasicsPage,
  },
  {
    id: "code",
    label: "Kod ve veri",
    group: "Bileşenler",
    branch: "content",
    icon: CodeXmlIcon,
    keywords: [
      "CodeBlock",
      "kod",
      "JsonViewer",
      "JSON",
      "StackTrace",
      "yığın izi",
      "stack trace",
      "LogViewer",
      "günlük",
      "log",
      "useVirtualizer",
    ],
    component: CodePage,
  },
  {
    id: "markdown",
    label: "Markdown",
    group: "Bileşenler",
    branch: "content",
    icon: FileTextIcon,
    keywords: [
      "Markdown",
      "MarkdownViewer",
      "MarkdownEditor",
      "parseMarkdown",
      "belge",
      "rapor",
      "kılavuz",
      "editör",
      "md",
    ],
    component: MarkdownPage,
  },
  {
    id: "panels",
    label: "Paneller ve listeler",
    group: "Bileşenler",
    branch: "content",
    icon: PanelsLeftRightIcon,
    keywords: [
      "ResizablePanelGroup",
      "ResizablePanel",
      "ResizableHandle",
      "bölünmüş",
      "split",
      "boyutlandır",
      "VirtualList",
      "sanal liste",
      "sonsuz kaydırma",
      "infinite",
    ],
    component: PanelsPage,
  },
  {
    id: "data",
    label: "Veri gösterimi",
    group: "Bileşenler",
    branch: "content",
    icon: ChartColumnIcon,
    keywords: ["StatStrip", "tablo", "grafik", "StackedBars", "Sparkline", "Avatar", "CopyButton"],
    component: DataPage,
  },
  {
    id: "data-table",
    label: "Veri tablosu",
    group: "Bileşenler",
    branch: "content",
    icon: Rows3Icon,
    keywords: [
      "PermissionMatrix",
      "permissionChanges",
      "yetki",
      "yetki matrisi",
      "rol",
      "izin",
      "DataTable",
      "Pagination",
      "tablo",
      "sayfalama",
      "sıralama",
      "sütun",
      "server side",
      "sunucu",
    ],
    component: DataTablePage,
  },
  {
    id: "reports",
    label: "Rapor görüntüleyici",
    group: "Bileşenler",
    branch: "content",
    icon: FileChartColumnIcon,
    keywords: [
      "ReportViewer",
      "ReportParameterForm",
      "useReportParameterForm",
      "ReportViewerApi",
      "rapor",
      "rapor görüntüleyici",
      "parametre",
      "parametre formu",
      "dışa aktar",
      "yazdır",
      "PDF",
      "Excel",
      "içindekiler",
      "küçük resim",
      "kırılım",
      "KentOS Rapor",
    ],
    component: ReportsPage,
  },
  {
    id: "audit",
    label: "Denetim kaydı",
    group: "Bileşenler",
    branch: "content",
    icon: HistoryIcon,
    keywords: ["AuditList", "AuditViewer", "audit", "denetim", "geri al", "değişiklik", "geçmiş", "log"],
    component: AuditPage,
  },
  {
    id: "field-work",
    label: "Saha ve denetim",
    group: "Bileşenler",
    branch: "content",
    icon: HardHatIcon,
    keywords: [
      "InspectionChecklist",
      "SyncQueue",
      "SyncQueueButton",
      "RouteList",
      "BeforeAfter",
      "saha",
      "denetim",
      "denetim formu",
      "kontrol listesi",
      "uygunsuzluk",
      "çevrimdışı",
      "gönderim kuyruğu",
      "rota",
      "durak",
      "güzergâh",
      "yol tarifi",
      "önce sonra",
      "karşılaştırma",
      "fotoğraf",
    ],
    component: FieldWorkPage,
  },
  {
    id: "charts",
    label: "Grafikler",
    group: "Bileşenler",
    branch: "content",
    icon: ChartSplineIcon,
    keywords: ["EChart", "ECharts", "grafik", "chart", "sankey", "radar", "takvim", "ısı haritası"],
    component: ChartsPage,
  },
  {
    id: "legal",
    label: "Mevzuat ve KVKK",
    group: "Bileşenler",
    branch: "content",
    icon: ScaleIcon,
    keywords: ["LegalChip", "KvkkChip", "mevzuat", "kanun", "madde", "KVKK", "kişisel veri", "hukuk"],
    component: LegalPage,
  },
  {
    id: "ai",
    label: "Sohbet",
    group: "Bileşenler",
    branch: "ai",
    icon: MessagesSquareIcon,
    keywords: [
      "ChatThread",
      "ChatMessage",
      "ChatMessageActions",
      "PromptInput",
      "PromptAttachment",
      "PromptSuggestions",
      "closeStreamingMarkdown",
      "useStickToBottom",
      "yapay zekâ",
      "yapay zeka",
      "YZ",
      "AI",
      "asistan",
      "sohbet",
      "chat",
      "mesaj",
      "komut",
      "prompt",
    ],
    component: AiChatPage,
  },
  {
    id: "ai-steps",
    label: "Düşünme ve araçlar",
    group: "Bileşenler",
    branch: "ai",
    icon: WrenchIcon,
    keywords: ["Reasoning", "ToolCall", "düşünme", "araç çağrısı", "tool call", "onay", "yapay zekâ", "AI"],
    component: AiStepsPage,
  },
  {
    id: "ai-sources",
    label: "Kaynaklar ve bildirim",
    group: "Bileşenler",
    branch: "ai",
    icon: BookOpenIcon,
    keywords: [
      "SourceList",
      "Citation",
      "citationLinks",
      "AiDisclosure",
      "kaynak",
      "atıf",
      "yapay zekâ ile üretildi",
      "yapay zekâ",
      "AI",
    ],
    component: AiSourcesPage,
  },
  {
    id: "feedback",
    label: "Geri bildirim",
    group: "Bileşenler",
    branch: "layers",
    icon: BellIcon,
    keywords: [
      "Alert",
      "Badge",
      "Skeleton",
      "toast",
      "Toaster",
      "sonner",
      "bildirim",
      "EmptyState",
      "ErrorState",
      "SuccessState",
      "başarı",
      "tamamlandı",
    ],
    component: FeedbackPage,
  },
  {
    id: "notifications",
    label: "Bildirimler ve bağlantı",
    group: "Bileşenler",
    branch: "layers",
    icon: BellRingIcon,
    keywords: [
      "NotificationPanel",
      "NotificationList",
      "ConnectionBanner",
      "useOnline",
      "bildirim",
      "bildirimler",
      "zil",
      "okunmamış",
      "bağlantı",
      "çevrimdışı",
      "internet",
    ],
    component: NotificationsPage,
  },
  {
    id: "overlays",
    label: "Katmanlar",
    group: "Bileşenler",
    branch: "layers",
    icon: LayersIcon,
    keywords: ["Dialog", "Sheet", "Popover", "DropdownMenu", "Tooltip", "HoverCard", "Command"],
    component: OverlaysPage,
  },
  {
    id: "drawer",
    label: "Çekmece",
    group: "Bileşenler",
    branch: "layers",
    icon: PanelRightIcon,
    keywords: ["Drawer", "panel", "yan panel", "bottom sheet", "resizable", "boyut", "inspector"],
    component: DrawerPage,
  },
  {
    id: "menus",
    label: "Menüler",
    group: "Bileşenler",
    branch: "layers",
    icon: SquareMenuIcon,
    keywords: [
      "DropdownMenu",
      "ContextMenu",
      "ActionMenu",
      "sağ tık",
      "bağlam menüsü",
      "açılır menü",
      "uzun bas",
    ],
    component: MenusPage,
  },
  {
    id: "dialogs",
    label: "Diyaloglar",
    group: "Bileşenler",
    branch: "layers",
    icon: MessageSquareWarningIcon,
    keywords: [
      "AlertDialog",
      "ConfirmDialog",
      "UnsavedChangesDialog",
      "useUnsavedChanges",
      "isDirty",
      "createLeaveGate",
      "kaydedilmemiş değişiklikler",
      "sayfadan çık",
      "MessageDialog",
      "InputDialog",
      "BusyDialog",
      "ProgressDialog",
      "LoadingDialog",
      "CountdownDialog",
      "onay",
      "prompt",
      "Progress",
      "Spinner",
    ],
    component: DialogsPage,
  },
  {
    id: "shell",
    label: "Uygulama kabuğu",
    group: "Bileşenler",
    branch: "app",
    icon: AppWindowIcon,
    keywords: ["AppShell", "app bar", "üst çubuk", "alt menü", "bottom nav", "banner", "iskelet", "layout"],
    component: ShellPage,
  },
  {
    id: "sidebar",
    label: "Kenar çubuğu",
    group: "Bileşenler",
    branch: "app",
    icon: PanelLeftIcon,
    keywords: ["Sidebar", "menü", "navigasyon"],
    component: SidebarPage,
  },
  {
    id: "sidebar-tree",
    label: "Ağaç menü",
    group: "Bileşenler",
    branch: "app",
    icon: ListTreeIcon,
    keywords: ["SidebarTree", "SidebarTreeBranch", "kenar çubuğu", "ağaç", "tree", "menü"],
    component: SidebarTreePage,
  },
  {
    id: "page",
    label: "Sayfa düzeni",
    group: "Bileşenler",
    branch: "app",
    icon: PanelsTopLeftIcon,
    keywords: ["PageWrapper", "PageAction", "Toolbar", "ActionSheet", "Fab", "footer", "alt menü"],
    component: PageLayoutPage,
  },
  {
    id: "navigation",
    label: "Gezinme ve düzen",
    group: "Bileşenler",
    branch: "app",
    icon: LayoutTemplateIcon,
    keywords: ["Collapsible", "ScrollArea", "Separator", "Kbd"],
    component: NavigationPage,
  },
  {
    id: "tabs",
    label: "Sekmeler",
    group: "Bileşenler",
    branch: "app",
    icon: FolderOpenIcon,
    keywords: ["Tabs", "TabsList", "TabsTrigger", "TabsNav", "sekme", "rozet", "kapatılabilir", "lazy"],
    component: TabsPage,
  },
  {
    id: "launcher",
    label: "Modül ekranı",
    group: "Bileşenler",
    branch: "app",
    icon: LayoutGridIcon,
    keywords: [
      "ModuleLauncher",
      "ModuleGrid",
      "ModuleTile",
      "uygulama",
      "başlatıcı",
      "launcher",
      "dashboard",
      "modül",
    ],
    component: LauncherPage,
  },
  {
    id: "patterns",
    label: "Sayfa kalıpları",
    group: "Örnekler",
    icon: TableIcon,
    keywords: ["liste", "form", "boş durum"],
    component: PatternsPage,
  },
  {
    id: "big-form",
    label: "Büyük form",
    group: "Örnekler",
    icon: ClipboardListIcon,
    keywords: ["FormLayout", "form", "ruhsat", "yüzlerce alan", "bölüm menüsü", "alan ara"],
    component: BigFormPage,
  },
];

/** What the main area shows while a page's code loads. */
function PageFallback() {
  return (
    <div role="status" aria-label="Sayfa yükleniyor" className="grid gap-4 p-4 md:p-(--gutter)">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function currentId() {
  return window.location.hash.replace(/^#\/?/, "").split("#")[0] ?? "";
}

/** The showcase site: a sidebar of sections and the selected page. */
export function App() {
  const [toastTone, setToastTone] = useState<ToastTone>("plain");
  const [active, setActive] = useState(currentId);
  const [appearance, setAppearance] = useState(false);
  const { resolved, setAppearance: set } = useAppearance();
  useEffect(() => {
    // A transition keeps the page on screen while the next one loads.
    const on = () => startTransition(() => setActive(currentId()));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  // Back to the top once the next page is in place, not when its link is followed.
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page changes.
  useEffect(() => {
    if (first.current) first.current = false;
    else window.scrollTo(0, 0);
  }, [active]);
  const index = Math.max(
    0,
    pages.findIndex((p) => p.id === active),
  );
  const page = pages[index];
  const Current = page?.component ?? OverviewPage;
  const neighbour = (p: ShowcasePage | undefined) => (p ? { href: `#/${p.id}`, label: p.label } : undefined);
  const meta: PageMeta = {
    icon: page?.icon,
    prev: neighbour(pages[index - 1]),
    next: neighbour(pages[index + 1]),
  };
  const groups = [...new Set(pages.map((p) => p.group))];
  // Pages inside a branch go without icons: the connector lines place them.
  const menuItem = (p: ShowcasePage) => (
    <SidebarItem
      key={p.id}
      icon={p.branch ? undefined : p.icon}
      label={p.label}
      keywords={p.keywords}
      active={active === p.id}
      asChild
    >
      {/* biome-ignore lint/a11y/useAnchorContent: SidebarItem renders the icon and label inside. */}
      <a href={`#/${p.id}`} />
    </SidebarItem>
  );
  return (
    <TooltipProvider>
      <AppShell sidebarStorageKey="kentos-showcase-sidebar">
        <AppShellSidebar label="Vitrin menüsü">
          <SidebarHeader>
            <SidebarBrand
              logo={<span className="font-bold text-sm">K</span>}
              title="KentOS Bileşenleri"
              subtitle="Vitrin · v0.1"
              chevron={false}
              onClick={() => {
                window.location.hash = "#/";
              }}
            />
          </SidebarHeader>
          <SidebarSearch placeholder="Bileşen ara" />
          <SidebarContent label="Bölümler" emptyText="Eşleşen bileşen yok">
            {groups.map((g) => (
              <SidebarGroup key={g} label={g}>
                <SidebarTree aria-label={g}>
                  {pages
                    .filter((p) => p.group === g)
                    .map((p, i, list) => {
                      if (!p.branch) return menuItem(p);
                      // The branch stands where its first page does.
                      if (list.findIndex((other) => other.branch === p.branch) !== i) return null;
                      const { label, icon } = branches[p.branch];
                      return (
                        <SidebarTreeBranch key={p.branch} icon={icon} label={label}>
                          {list.filter((other) => other.branch === p.branch).map((other) => menuItem(other))}
                        </SidebarTreeBranch>
                      );
                    })}
                </SidebarTree>
              </SidebarGroup>
            ))}
          </SidebarContent>
          <SidebarFooter>
            <SidebarItem icon={PaletteIcon} label="Görünümü özelleştir" onClick={() => setAppearance(true)} />
          </SidebarFooter>
        </AppShellSidebar>
        <AppShellHeader>
          <AppShellMenuButton />
          <AppShellBreadcrumb>
            <BreadcrumbItem>{page?.group}</BreadcrumbItem>
            <BreadcrumbSeparator />
            {page?.branch ? (
              <>
                <BreadcrumbItem>
                  <span className="truncate">{branches[page.branch].label}</span>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            ) : null}
            <BreadcrumbItem>
              <BreadcrumbPage>{page?.label}</BreadcrumbPage>
            </BreadcrumbItem>
          </AppShellBreadcrumb>
          <AppShellActions>
            <Button
              variant="ghost"
              size="icon"
              aria-label={resolved === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
              onClick={() => set({ mode: resolved === "dark" ? "light" : "dark" })}
            >
              {resolved === "dark" ? <SunIcon /> : <MoonIcon />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAppearance(true)}>
              <PaletteIcon />
              <span className="max-sm:sr-only">Görünüm</span>
            </Button>
          </AppShellActions>
        </AppShellHeader>
        <AppShellMain contained={false}>
          <PageMetaContext.Provider value={meta}>
            <ToastToneContext.Provider value={{ tone: toastTone, setTone: setToastTone }}>
              <Suspense fallback={<PageFallback />}>
                <Current key={page?.id} />
              </Suspense>
            </ToastToneContext.Provider>
          </PageMetaContext.Provider>
        </AppShellMain>
      </AppShell>
      <Sheet open={appearance} onOpenChange={setAppearance}>
        <SheetContent side="right" className="w-[min(22rem,100vw)] gap-0 overflow-y-auto sm:max-w-none">
          <SheetHeader>
            <SheetTitle>Görünüm</SheetTitle>
            <SheetDescription>
              Seçimler bütün bileşenlere anında uygulanır ve bu tarayıcıda saklanır.
            </SheetDescription>
          </SheetHeader>
          <AppearancePanel className="px-4 pb-6" />
        </SheetContent>
      </Sheet>
      <Toaster position="bottom-right" tone={toastTone} />
      <DialogHost />
    </TooltipProvider>
  );
}
