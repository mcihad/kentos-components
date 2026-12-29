import {
  ActionSheet,
  ActionSheetContent,
  ActionSheetGroup,
  ActionSheetItem,
  ActionSheetSeparator,
  ActionSheetTrigger,
} from "@kentos/components/common/action-sheet";
import { Fab } from "@kentos/components/common/fab";
import { FoldingToolbar } from "@kentos/components/common/folding-toolbar";
import { Segmented } from "@kentos/components/common/segmented";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarMenu,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@kentos/components/common/toolbar";
import {
  PageAction,
  PageActionMenu,
  PageActionSeparator,
  PageActionToolbar,
  PageWrapper,
} from "@kentos/components/layout/page";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import { Card } from "@kentos/components/ui/card";
import { DropdownMenuItem, DropdownMenuSeparator } from "@kentos/components/ui/dropdown-menu";
import { Label } from "@kentos/components/ui/label";
import { Switch } from "@kentos/components/ui/switch";
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ArchiveIcon,
  BoldIcon,
  BoxesIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FilterIcon,
  ItalicIcon,
  LayoutGridIcon,
  ListIcon,
  PanelBottomIcon,
  PanelTopIcon,
  PencilIcon,
  PlusIcon,
  Redo2Icon,
  RefreshCwIcon,
  Share2Icon,
  Trash2Icon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";
import { type ComponentProps, useState } from "react";
import { toast } from "sonner";
import { Demo, OnPage, Page, PartList } from "../demo";

const projects = [
  { name: "e-Belediye", platform: ".NET", events: "12.480", errors: 14 },
  { name: "Su faturası ödeme", platform: "JavaScript", events: "8.205", errors: 3 },
  { name: "Kent kart", platform: "Android", events: "31.902", errors: 41 },
  { name: "Ruhsat başvuru", platform: ".NET", events: "2.117", errors: 0 },
  { name: "Mezarlık bilgi", platform: "JavaScript", events: "640", errors: 1 },
  { name: "Zabıta mobil", platform: "iOS", events: "5.330", errors: 7 },
  { name: "İmar durumu", platform: "Go", events: "1.904", errors: 2 },
  { name: "Çağrı merkezi", platform: ".NET", events: "9.771", errors: 9 },
  { name: "Otopark", platform: "Python", events: "3.415", errors: 0 },
];

/** Stands for the link of the application's router. */
function Link({ to, ...props }: ComponentProps<"a"> & { to: string }) {
  return <a href={`#${to}`} {...props} />;
}

function ProjectActions() {
  const say = (text: string) => () => toast(text);
  return (
    <>
      <PageActionToolbar label="Liste">
        <PageAction
          icon={RefreshCwIcon}
          label="Yenile"
          description="Listeyi sunucudan yeniden yükle"
          onClick={say("Liste yenilendi")}
        />
        <PageAction
          icon={FilterIcon}
          label="Filtrele"
          description="Platforma göre filtrele"
          onClick={say("Filtreler")}
        />
        <PageActionSeparator />
        <PageAction
          icon={DownloadIcon}
          label="Dışa aktar"
          description="CSV dosyası olarak indir"
          onClick={say("CSV hazırlanıyor")}
        />
        <PageAction
          icon={Undo2Icon}
          label="Geri al"
          description="Geri alınacak bir değişiklik yok"
          disabled
          onClick={say("Geri alındı")}
        />
      </PageActionToolbar>
      <PageActionMenu icon={EllipsisIcon} label="Diğer işlemler" hideLabel>
        <PageAction icon={CopyIcon} label="Bağlantıyı kopyala" onClick={say("Bağlantı kopyalandı")} />
        <PageAction
          icon={ArchiveIcon}
          label="Arşivlenen projeler"
          description="Arşivlenmiş proje yok"
          disabled
          asChild
        >
          <Link to="/data-table" />
        </PageAction>
        <PageActionSeparator />
        <PageAction
          icon={Trash2Icon}
          label="Seçilenleri sil"
          variant="destructive"
          description="Geri alınamaz"
          onClick={say("Silme onayı istenir")}
        />
      </PageActionMenu>
      <PageAction
        icon={PlusIcon}
        label="Proje oluştur"
        variant="default"
        description="Yeni bir uygulama için DSN alın"
        onClick={say("Yeni proje")}
      />
    </>
  );
}

/**
 * A page's actions as a toolbar: secondary actions in a frame, the primary
 * one beside it; some only for administrators, some inactive until a row is
 * selected.
 */
function PageToolbarExample() {
  const [admin, setAdmin] = useState(true);
  const [selected, setSelected] = useState(false);
  const say = (text: string) => () => toast(text);
  return (
    <div className="grid w-full gap-5">
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <div className="flex items-center gap-2.5">
          <Switch id="toolbar-admin" checked={admin} onCheckedChange={setAdmin} />
          <Label htmlFor="toolbar-admin">Yönetici yetkisi</Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Switch id="toolbar-selected" checked={selected} onCheckedChange={setSelected} />
          <Label htmlFor="toolbar-selected">Satır seçili</Label>
        </div>
      </div>
      <div className="flex min-w-0 justify-end">
        <Toolbar aria-label="Proje işlemleri" size="md" framed={false}>
          <ToolbarGroup framed>
            <ToolbarButton icon={RefreshCwIcon} label="Yenile" onClick={say("Liste yenilendi")} />
            <ToolbarButton icon={FilterIcon} label="Filtrele" showLabel onClick={say("Filtreler")} />
            <ToolbarSeparator />
            <ToolbarMenu
              icon={DownloadIcon}
              label="Dışa aktar"
              showLabel
              entries={[
                { label: "CSV dosyası", icon: FileTextIcon, onSelect: say("CSV hazırlanıyor") },
                { label: "Excel dosyası", icon: FileSpreadsheetIcon, onSelect: say("Excel hazırlanıyor") },
              ]}
            />
            <ToolbarSeparator />
            <ToolbarButton
              icon={ArchiveIcon}
              label="Arşivle"
              showLabel
              hidden={!admin}
              disabled={!selected}
              disabledReason="Önce listeden bir satır seçin"
              onClick={say("Arşivlendi")}
            />
            <ToolbarButton
              icon={Trash2Icon}
              label="Sil"
              showLabel
              tone="danger"
              hidden={!admin}
              disabled={!selected}
              disabledReason="Önce listeden bir satır seçin"
              onClick={say("Silme onayı istenir")}
            />
            <ToolbarSeparator />
            <ToolbarMenu icon={EllipsisIcon} label="Diğer işlemler">
              <DropdownMenuItem onSelect={say("Bağlantı kopyalandı")}>
                <CopyIcon /> Bağlantıyı kopyala
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={say("Paylaşım açıldı")}>
                <Share2Icon /> Paylaş
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled>
                <ArchiveIcon /> Arşivlenen projeler
              </DropdownMenuItem>
            </ToolbarMenu>
          </ToolbarGroup>
          <ToolbarButton
            icon={PlusIcon}
            label="Proje oluştur"
            showLabel
            tone="primary"
            hidden={!admin}
            onClick={say("Yeni proje")}
          />
        </Toolbar>
      </div>
    </div>
  );
}

const pageToolbarCode = `<Toolbar aria-label="Proje işlemleri" size="md" framed={false}>
  <ToolbarGroup framed>
    <ToolbarButton icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
    <ToolbarButton icon={FilterIcon} label="Filtrele" showLabel onClick={openFilters} />
    <ToolbarSeparator />
    {/* entries: a dropdown on desktop, a bottom sheet on phones */}
    <ToolbarMenu icon={DownloadIcon} label="Dışa aktar" showLabel entries={[
      { label: "CSV dosyası", icon: FileTextIcon, onSelect: exportCsv },
    ]} />
    <ToolbarSeparator />
    <ToolbarButton icon={ArchiveIcon} label="Arşivle" showLabel hidden={!can("proje.arsivle")} disabled={!selection} disabledReason="Önce listeden bir satır seçin" />
    <ToolbarButton icon={Trash2Icon} label="Sil" showLabel tone="danger" hidden={!can("proje.sil")} disabled={!selection} />
    <ToolbarSeparator />
    <ToolbarMenu icon={EllipsisIcon} label="Diğer işlemler">…</ToolbarMenu>
  </ToolbarGroup>
  <ToolbarButton icon={PlusIcon} label="Proje oluştur" showLabel tone="primary" onClick={create} />
</Toolbar>

// In a page the same actions are described once with PageAction*; with
// pageHeader="bar" PageWrapper draws them as this toolbar:
<PageAction icon={Trash2Icon} label="Sil" variant="destructive" hidden={!can("proje.sil")} disabled={!selection} />`;

function ProjectList() {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-3">
        {projects.map((p) => (
          <div key={p.name} className="card grid grid-cols-1 gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-semibold">{p.name}</p>
              <Badge variant={p.errors > 10 ? "destructive" : "secondary"}>{p.errors} hata</Badge>
            </div>
            <p className="text-muted-foreground text-sm">
              {p.platform} · son 24 saatte {p.events} olay
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Pagination() {
  return (
    <>
      <p className="truncate text-muted-foreground text-sm">9 projeden 1–9</p>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="sm" disabled>
          <ChevronLeftIcon />
          <span className="max-sm:sr-only">Önceki</span>
        </Button>
        <Button variant="outline" size="sm" disabled>
          <span className="max-sm:sr-only">Sonraki</span>
          <ChevronRightIcon />
        </Button>
      </div>
    </>
  );
}

function ExamplePage({ mobile, showFooter = true }: { mobile?: boolean; showFooter?: boolean }) {
  return (
    <PageWrapper
      mobile={mobile}
      className="min-h-full"
      icon={BoxesIcon}
      title="Projeler"
      description="Hata ve olay toplayan uygulamalarınız"
      meta={<Badge variant="outline">9</Badge>}
      actions={<ProjectActions />}
      footer={<Pagination />}
      showFooter={showFooter}
      footerFixed
    >
      <ProjectList />
    </PageWrapper>
  );
}

const pageCode = `<PageWrapper
  icon={BoxesIcon}
  title="Projeler"
  description="Hata ve olay toplayan uygulamalarınız"
  meta={<Badge variant="outline">9</Badge>}
  actions={
    <>
      <PageActionToolbar label="Liste">
        <PageAction icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
        <PageAction icon={FilterIcon} label="Filtrele" onClick={openFilters} />
        <PageActionSeparator />
        <PageAction icon={DownloadIcon} label="Dışa aktar" description="CSV dosyası olarak indir" onClick={exportCsv} />
        {/* While it is disabled, the description says why: here, in a menu, and on the phone. */}
        <PageAction icon={Undo2Icon} label="Geri al" description="Geri alınacak bir değişiklik yok" disabled={!changed} onClick={undo} />
      </PageActionToolbar>
      <PageActionMenu icon={EllipsisIcon} label="Diğer işlemler" hideLabel>
        <PageAction icon={CopyIcon} label="Bağlantıyı kopyala" onClick={copyLink} />
        <PageAction icon={ArchiveIcon} label="Arşivlenen projeler" description="Arşivlenmiş proje yok" disabled asChild>
          <Link to="/arsiv" />
        </PageAction>
        <PageActionSeparator />
        <PageAction icon={Trash2Icon} label="Seçilenleri sil" variant="destructive" onClick={remove} />
      </PageActionMenu>
      <PageAction icon={PlusIcon} label="Proje oluştur" variant="default" onClick={create} />
    </>
  }
  footer={<Pagination />}
  showFooter // the footer is hidden by default
  footerFixed
>
  <ProjectList />
</PageWrapper>`;

const parts: [string, string][] = [
  [
    "PageWrapper",
    "Sayfa çerçevesi: icon, title, description (slogan), meta, breadcrumb, filters, actions, footer + showFooter (varsayılan kapalı), footerFixed, padded. İçerik bütün genişliği doldurur; kenar boşlukları yoğunluk seçimine göre değişir.",
  ],
  [
    "PageHeader / PageBody / PageFooter",
    "Parçalar ayrı da kullanılabilir; başlığın altına sekme ya da filtre koymak için PageHeader'ın children'ı vardır.",
  ],
  [
    "PageAction",
    'Tek işlem. Başlıkta küçük düğme (ana işlem için variant="default"), menüde öğe, araç çubuğunda simge düğmesi, telefonda açıklamalı satır olur. Kapalı (disabled) bir işlemin açıklaması menüde de görünür: neden kapalı olduğunu orada söyleyin.',
  ],
  [
    "PageActionMenu",
    "Açılır menü; hideLabel ile yalnızca simge (“daha fazla”). Telefonda başlıklı grup olur.",
  ],
  ["PageActionToolbar", "Birleşik araç çubuğu; ok tuşlarıyla gezilir. Telefonda başlıklı grup olur."],
  [
    "PageActionSeparator / PageActionDesktop",
    "Bulunduğu yere uyan ayırıcı; yalnızca masaüstünde görünecek içerik (ör. arama kutusu).",
  ],
  [
    "Fab",
    "Yüzen işlem düğmesi; extended ile etiketli. Aşağı kaydırırken ve sayfanın sonunda kayarak gizlenir, yukarı kaydırınca geri gelir (useHideOnScroll); sayfanın altında onun için boş yer kalmaz.",
  ],
  [
    "ActionSheet",
    "Alttan açılan menü: tutamaçtan sürüklenerek kapatılır (hız ve mesafeye göre), Esc ve dışarı dokunmayla kapanır, öğeler sırayla belirir. Yalnızca transform ve opacity canlandırılır.",
  ],
  [
    "Toolbar",
    "Araç çubuğu: size (sm içerikte, md sayfa işlemleri), framed (tek çerçeve ya da yan yana çerçeveli gruplar ve tek düğmeler). ToolbarButton (tone: neutral, primary, danger; showLabel; hidden; disabled), ToolbarMenu (açılır menü), ToolbarGroup (framed), ToolbarToggleGroup / ToolbarToggleItem ve ToolbarSeparator. Ayraç yalnızca iki görünür denetimin arasında görünür; boş kalan grup ve araç çubuğu çizilmez.",
  ],
];

/** The page frame, actions, toolbar, floating button and bottom sheet. */
export function PageLayoutPage() {
  const [view, setView] = useState("list");
  const [footer, setFooter] = useState(true);
  const [unitTypes, setUnitTypes] = useState(true);
  return (
    <Page
      title="Sayfa düzeni"
      description="İçerik sayfalarının çerçevesi: simgeli başlık, slogan, işlemler, bütün genişliği dolduran gövde ve sabitlenebilen alt çubuk. Telefonda işlemler yüzen düğmeye taşınır ve alttan açılan bir menüde listelenir. Bu vitrinin her sayfası da bu bileşenle çizilir."
    >
      <Demo
        title="Tam sayfa"
        description="Araç çubuğu, “daha fazla” menüsü ve ana işlem başlıkta; sayfalama sabit alt çubukta. Alt çubuk varsayılan olarak kapalıdır, showFooter ile açılır. Alt çubuğun yüksekliği kenar çubuğunun alt bölümüyle aynıdır (--footer-h). Ekran daraldığında aynı örnek telefon düzenine geçer."
        className="block p-0 md:p-0"
        code={pageCode}
      >
        <div className="flex items-center gap-2.5 border-b px-4 py-3 text-sm">
          <Switch id="page-footer-toggle" checked={footer} onCheckedChange={setFooter} />
          <Label htmlFor="page-footer-toggle">Alt çubuğu göster</Label>
        </div>
        <div className="relative isolate h-[540px] overflow-y-auto overscroll-contain bg-background">
          <ExamplePage showFooter={footer} />
        </div>
      </Demo>
      <Demo
        title="Telefon"
        description="İşlemler sağ alttaki yüzen düğmede toplanır; düğme aşağı kaydırırken gizlenir, yukarı kaydırınca geri gelir. Dokununca alttan açılan menüde ana işlem en üstte, gruplar başlıklarıyla görünür. Menüyü tutamacından aşağı çekerek kapatabilirsiniz."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`// Normalde ekran genişliğine göre kendiliğinden seçilir.
<PageWrapper mobile …>…</PageWrapper>`}
      >
        <div className="relative isolate h-[min(680px,calc(100svh-11rem))] w-full max-w-[390px] overflow-y-auto overscroll-contain rounded-[2rem] border-8 border-(--border-strong) bg-background shadow-(--shadow-lg)">
          <ExamplePage mobile />
        </div>
      </Demo>
      <Demo
        title="Telefon: tek işlem"
        description="Sayfanın tek işlemi varsa yüzen düğme o işlemin kendisidir: simgesi ve adıyla görünür, dokununca menü açmadan çalışır (bağlantıysa gider). İşlem kapalıyken düğme solar ve dokununca açıklamasını, yani nedenini gösterir."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`<PageWrapper
  title="Birimler"
  actions={
    <PageAction
      icon={PlusIcon}
      label="Birim ekle"
      variant="default"
      description={types.length ? "Ağaca yeni bir birim ekler" : "Önce birim türlerini tanımlayın"}
      disabled={!types.length}
      onClick={add}
    />
  }
>`}
      >
        <div className="grid w-full max-w-[390px] gap-4">
          <div className="flex items-center justify-center gap-2.5">
            <Switch id="page-unit-types" checked={unitTypes} onCheckedChange={setUnitTypes} />
            <Label htmlFor="page-unit-types">Birim türleri tanımlı</Label>
          </div>
          <div className="relative isolate h-[min(520px,calc(100svh-11rem))] overflow-y-auto overscroll-contain rounded-[2rem] border-8 border-(--border-strong) bg-background shadow-(--shadow-lg)">
            <PageWrapper
              mobile
              className="min-h-full"
              icon={BoxesIcon}
              title="Birimler"
              description="Kurumun birim ağacı"
              actions={
                <PageAction
                  icon={PlusIcon}
                  label="Birim ekle"
                  variant="default"
                  description={unitTypes ? "Ağaca yeni bir birim ekler" : "Önce birim türlerini tanımlayın"}
                  disabled={!unitTypes}
                  onClick={() => toast.success("Birim ekleme açıldı")}
                />
              }
            >
              <ProjectList />
            </PageWrapper>
          </div>
        </div>
      </Demo>
      <Demo
        title="Alttan açılan menü"
        description="Her yerde kullanılabilir. Öğe seçilince menü kapanır; keepOpen ile açık kalır. Geniş ekranda ortada, alttan biraz yukarıda durur."
        code={`<ActionSheet>
  <ActionSheetTrigger asChild><Button variant="outline">Proje işlemleri</Button></ActionSheetTrigger>
  <ActionSheetContent title="e-Belediye" description=".NET · 14 açık hata">
    <ActionSheetItem icon={PencilIcon} label="Yeniden adlandır" onClick={rename} />
    <ActionSheetItem icon={Share2Icon} label="Paylaş" description="Bağlantıyı ekibe gönder" onClick={share} />
    <ActionSheetSeparator />
    <ActionSheetGroup label="Tehlikeli">
      <ActionSheetItem icon={Trash2Icon} label="Projeyi sil" variant="destructive" onClick={remove} />
    </ActionSheetGroup>
  </ActionSheetContent>
</ActionSheet>`}
      >
        <ActionSheet>
          <ActionSheetTrigger asChild>
            <Button variant="outline">Proje işlemleri</Button>
          </ActionSheetTrigger>
          <ActionSheetContent title="e-Belediye" description=".NET · 14 açık hata">
            <ActionSheetItem
              icon={PencilIcon}
              label="Yeniden adlandır"
              onClick={() => toast("Yeniden adlandır")}
            />
            <ActionSheetItem
              icon={Share2Icon}
              label="Paylaş"
              description="Bağlantıyı ekibe gönder"
              onClick={() => toast("Bağlantı kopyalandı")}
            />
            <ActionSheetItem icon={ArchiveIcon} label="Arşivle" onClick={() => toast("Arşivlendi")} />
            <ActionSheetSeparator />
            <ActionSheetGroup label="Tehlikeli">
              <ActionSheetItem
                icon={Trash2Icon}
                label="Projeyi sil"
                description="Olaylar ve ayarlar kalıcı olarak silinir"
                variant="destructive"
                onClick={() => toast("Silme onayı istenir")}
              />
            </ActionSheetGroup>
          </ActionSheetContent>
        </ActionSheet>
      </Demo>
      <Demo
        title="Sayfa araç çubuğu"
        description="Sayfanın işlemleri tek bir araç çubuğunda: ikincil işlemler çerçevede, ana işlem yanında dolgulu düğme. Düğmeler etiketli ya da yalnızca simgeli olur, bazıları açılır menüdür, ayraçlar grupları ayırır. Yetkisi olmayan kullanıcıda düğme hiç çizilmez (hidden); ayraç yalnızca iki görünür düğmenin arasında kalır. Seçim yokken Arşivle ve Sil pasiftir. Tek sekme durağıdır, içinde ok tuşlarıyla gezilir."
        className="block"
        code={pageToolbarCode}
      >
        <PageToolbarExample />
      </Demo>
      <Demo
        title="Katlanan araç çubuğu"
        description="Bir düzenleyicinin çubuğu: eldekine göre değişir ve hep tek satırdır. Sığmayan bölümler, en az gerekenden başlayarak sondaki düğmenin altına katlanır; yer açılınca geri gelir. named olan bir bölümün düğmeleri orada adlarıyla durur."
        className="block"
        code={`<FoldingToolbar aria-label="Düzenleme araçları" keepFocus parts={[
  { id: "history", label: "Geri al ve yinele", content: <History /> },
  { id: "marks", label: "Yazı", folds: 1, content: <Marks /> },
  { id: "place", label: "Metin hizası", folds: 2, content: <Place /> },
  { id: "lines", label: "Kenarlıklar", folds: 3, named: true, content: <Lines /> },
]} />`}
      >
        <EditorBar />
      </Demo>

      <Demo
        title="Araç çubuğu"
        description="İçerikteki sık işlemler için sıkışık araç çubuğu: görünüm değiştirme, yenileme. Simgeli düğmelerin adı ipucunda görünür."
        code={`<Toolbar aria-label="Liste">
  <ToolbarToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v)}>
    <ToolbarToggleItem value="list" icon={ListIcon} label="Liste" />
    <ToolbarToggleItem value="grid" icon={LayoutGridIcon} label="Izgara" />
  </ToolbarToggleGroup>
  <ToolbarSeparator />
  <ToolbarButton icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
  <ToolbarButton icon={DownloadIcon} label="Dışa aktar" showLabel />
</Toolbar>`}
      >
        <Toolbar aria-label="Liste">
          <ToolbarToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v)}>
            <ToolbarToggleItem value="list" icon={ListIcon} label="Liste" />
            <ToolbarToggleItem value="grid" icon={LayoutGridIcon} label="Izgara" />
          </ToolbarToggleGroup>
          <ToolbarSeparator />
          <ToolbarButton icon={RefreshCwIcon} label="Yenile" onClick={() => toast("Liste yenilendi")} />
          <ToolbarButton
            icon={DownloadIcon}
            label="Dışa aktar"
            showLabel
            onClick={() => toast("CSV hazırlanıyor")}
          />
        </Toolbar>
      </Demo>
      <Demo
        title="Yüzen işlem düğmesi"
        description="Telefon ekranının ana işlemi, başparmağın ulaştığı yerde. Etiketli (extended) ya da yalnızca simgeli olur; basınca hafifçe küçülür."
        code={`<Fab icon={PlusIcon} label="Proje oluştur" className="fixed right-4 bottom-4" />
<Fab icon={EllipsisIcon} label="İşlemler" extended />`}
      >
        <Fab icon={PlusIcon} label="Proje oluştur" onClick={() => toast("Yeni proje")} />
        <Fab icon={EllipsisIcon} label="İşlemler" extended onClick={() => toast("İşlemler")} />
      </Demo>
      <OnPage part="Parçalar">
        <PartList parts={parts}>
          İçe aktarma: <code>@kentos/components/layout/page</code>,{" "}
          <code>@kentos/components/common/action-sheet</code>, <code>common/fab</code>,{" "}
          <code>common/toolbar</code>.
        </PartList>
      </OnPage>
    </Page>
  );
}

/** The bar of an editor, in a frame whose width can be tried. */
function EditorBar() {
  const [on, setOn] = useState<string[]>(["Kalın", "Sola yasla"]);
  const [wide, setWide] = useState(true);
  const toggle = (name: string) =>
    setOn((now) => (now.includes(name) ? now.filter((one) => one !== name) : [...now, name]));
  const buttons = (tools: readonly (readonly [string, typeof BoldIcon])[]) =>
    tools.map(([name, icon]) => (
      <ToolbarButton
        key={name}
        icon={icon}
        label={name}
        pressed={on.includes(name)}
        onClick={() => toggle(name)}
      />
    ));
  return (
    <div className="grid gap-3">
      <Segmented
        label="Çubuğun genişliği"
        value={wide ? "wide" : "narrow"}
        onValueChange={(next) => setWide(next === "wide")}
        options={[
          { value: "wide", label: "Geniş" },
          { value: "narrow", label: "Dar" },
        ]}
      />
      <Card className={wide ? "p-1.5" : "max-w-72 p-1.5"}>
        <div className="flex">
          <FoldingToolbar
            aria-label="Düzenleme araçları"
            parts={[
              {
                id: "history",
                label: "Geri al ve yinele",
                content: (
                  <>
                    <ToolbarButton icon={Undo2Icon} label="Geri al" />
                    <ToolbarButton icon={Redo2Icon} label="Yinele" disabled />
                  </>
                ),
              },
              {
                id: "marks",
                label: "Yazı",
                folds: 1,
                content: buttons([
                  ["Kalın", BoldIcon],
                  ["İtalik", ItalicIcon],
                  ["Altı çizili", UnderlineIcon],
                ]),
              },
              {
                id: "place",
                label: "Metin hizası",
                folds: 2,
                content: buttons([
                  ["Sola yasla", AlignLeftIcon],
                  ["Ortala", AlignCenterIcon],
                  ["Sağa yasla", AlignRightIcon],
                ]),
              },
              {
                id: "lines",
                label: "Kenarlıklar",
                folds: 3,
                named: true,
                content: buttons([
                  ["Üst çizgi", PanelTopIcon],
                  ["Alt çizgi", PanelBottomIcon],
                ]),
              },
            ]}
          />
        </div>
      </Card>
    </div>
  );
}
