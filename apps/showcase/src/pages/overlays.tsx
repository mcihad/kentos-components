import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@kentos/components/common/drawer";
import { Field } from "@kentos/components/common/field";
import { Kbd } from "@kentos/components/common/kbd";
import { formatShortcut } from "@kentos/components/lib/shortcut";
import { Button } from "@kentos/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@kentos/components/ui/command";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@kentos/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@kentos/components/ui/dropdown-menu";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@kentos/components/ui/hover-card";
import { Input } from "@kentos/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@kentos/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@kentos/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@kentos/components/ui/tooltip";
import { BugIcon, ChevronDownIcon, FolderIcon, PlusIcon, SaveIcon, SettingsIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

/**
 * A drawer with a form, whose button opens a dialog with a form of its own over it. Adding a kind closes only the
 * dialog, and the drawer's form is not submitted; a toast pressed while the dialog is open leaves it open.
 */
function NestedLayers() {
  const [kinds, setKinds] = useState(["Müdürlük", "Şube"]);
  const [submits, setSubmits] = useState(0);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button variant="outline">Birim panelini aç</Button>
      </DrawerTrigger>
      <DrawerContent size="sm">
        <form
          className="flex min-h-0 flex-1 flex-col"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSubmits((count) => count + 1);
          }}
        >
          <DrawerHeader>
            <DrawerTitle>Birim</DrawerTitle>
            <DrawerDescription>Türü listede yoksa diyalogla ekleyin.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="grid content-start gap-(--form-gap) text-sm">
            <p>Türler: {kinds.join(", ")}</p>
            <p>Panelin formu {submits} kez gönderildi.</p>
            <Dialog open={adding} onOpenChange={setAdding}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" className="justify-self-start">
                  <PlusIcon />
                  Tür ekle
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-sm">
                <form
                  className="grid gap-(--section-gap)"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    const kind = name.trim();
                    if (!kind) return;
                    setKinds((list) => [...list, kind]);
                    setName("");
                    setAdding(false);
                  }}
                >
                  <DialogHeader>
                    <DialogTitle>Tür ekle</DialogTitle>
                    <DialogDescription>Eklenen tür paneldeki listeye girer.</DialogDescription>
                  </DialogHeader>
                  <Field label="Tür adı" htmlFor="nested-kind">
                    <Input id="nested-kind" value={name} onChange={(event) => setName(event.target.value)} />
                  </Field>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => toast.info("Tür adını yazıp Ekle'ye basın")}
                    >
                      Bildirim göster
                    </Button>
                    <Button type="submit">
                      <PlusIcon />
                      Ekle
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </DrawerBody>
          <DrawerFooter>
            <DrawerClose asChild>
              <Button type="button" variant="outline">
                Vazgeç
              </Button>
            </DrawerClose>
            <Button type="submit">
              <SaveIcon />
              Kaydet
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}

/** Dialogs, sheets, popovers, menus, tooltips and the command palette. */
export function OverlaysPage() {
  const [palette, setPalette] = useState(false);
  return (
    <Page
      title="Katmanlar"
      description="Sayfanın üstünde açılan bileşenler. Hepsi odağı içinde tutar, Escape ile kapanır ve ekran okuyuculara başlığını söyler; diyalog ve yan panellerde DialogTitle/SheetTitle zorunludur (görünmesi istenmiyorsa sr-only)."
    >
      <Demo
        title="Diyalog"
        description="Onay ve kısa formlar için. Silme gibi geri alınamaz işlemlerde onayı yazdırın ve düğmeyi destructive yapın."
        code={`<Dialog>
  <DialogTrigger asChild><Button variant="destructive">Projeyi sil</Button></DialogTrigger>
  <DialogContent className="sm:max-w-md">
    <DialogHeader>
      <DialogTitle>Kalem silinsin mi?</DialogTitle>
      <DialogDescription>Bu işlem geri alınamaz.</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <Button variant="ghost">Vazgeç</Button>
      <Button variant="destructive">Kalıcı olarak sil</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>`}
      >
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="destructive">Projeyi sil</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Kalem silinsin mi?</DialogTitle>
              <DialogDescription>
                Bu işlem geri alınamaz. Onaylamak için projenin kısa adını yazın:{" "}
                <code className="font-mono">kalem</code>
              </DialogDescription>
            </DialogHeader>
            <Input className="font-mono text-sm" aria-label="Projenin kısa adı" />
            <DialogFooter>
              <Button variant="ghost">Vazgeç</Button>
              <Button variant="destructive">Kalıcı olarak sil</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Demo>
      <Demo
        title="Uzun form"
        description="Diyalog ekrandan büyümez: telefonda da ortada açılır, içerik ondan uzunsa içinde kayar. Alanları DialogBody'ye koyun; başlık ve düğmeler yerinde kalır. Klavye açıkken diyalog görünür alanın ortasına sığar; dokunmatik ekranda klavye, alana dokununca açılır."
        code={`<DialogContent>
  <DialogHeader>
    <DialogTitle>Yeni kullanıcı</DialogTitle>
    <DialogDescription>Hesap kurum adına açılır.</DialogDescription>
  </DialogHeader>
  <DialogBody className="grid gap-(--form-gap)">
    <Field label="Ad soyad" htmlFor="ad"><Input id="ad" /></Field>
    …
  </DialogBody>
  <DialogFooter>
    <Button variant="ghost">Vazgeç</Button>
    <Button>Kullanıcıyı ekle</Button>
  </DialogFooter>
</DialogContent>`}
      >
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Uzun formu aç</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Yeni kullanıcı</DialogTitle>
              <DialogDescription>
                Hesap kurum adına açılır; bilgileri kişi sonradan güncelleyemez.
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="grid gap-(--form-gap)">
              {[
                ["ad", "Ad soyad"],
                ["eposta", "E-posta"],
                ["telefon", "Telefon"],
                ["birim", "Birim"],
                ["unvan", "Unvan"],
                ["sicil", "Sicil numarası"],
                ["oda", "Oda"],
                ["dahili", "Dahili numara"],
              ].map(([id, label]) => (
                <Field key={id} label={label} htmlFor={`uzun-${id}`}>
                  <Input id={`uzun-${id}`} />
                </Field>
              ))}
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost">Vazgeç</Button>
              <Button>Kullanıcıyı ekle</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Demo>
      <Demo
        title="İç içe katmanlar"
        description="Bir katmanın içinden açılan katman yalnız kendisini kapatır: diyalogdaki form gönderilince yalnız diyalog kapanır, alttaki panelin formu gönderilmez. Escape de yalnız en üstteki katmanı kapatır. Bildirimler her katmanın üstünde durur; bir bildirime basmak alttaki diyaloğu kapatmaz."
        code={`<Drawer>
  <DrawerContent>
    <form onSubmit={saveUnit}>
      …
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <form onSubmit={addKind}>…</form>
        </DialogContent>
      </Dialog>
    </form>
  </DrawerContent>
</Drawer>`}
      >
        <NestedLayers />
      </Demo>
      <Demo
        title="Yan panel"
        description="Bağlamı kaybetmeden ayrıntı ya da ayar göstermek için; mobilde menü için soldan açılır."
        code={`<Sheet>
  <SheetTrigger asChild><Button variant="outline">Ayrıntılar</Button></SheetTrigger>
  <SheetContent side="right">
    <SheetHeader>
      <SheetTitle>KALEM-1A</SheetTitle>
      <SheetDescription>NullReferenceException</SheetDescription>
    </SheetHeader>
  </SheetContent>
</Sheet>`}
      >
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline">Ayrıntılar</Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>KALEM-1A</SheetTitle>
              <SheetDescription>NullReferenceException · OrderService.CreateOrder</SheetDescription>
            </SheetHeader>
            <p className="px-(--panel-p) text-muted-foreground text-sm">Panel içeriği burada kayar.</p>
          </SheetContent>
        </Sheet>
      </Demo>
      <Demo
        title="Açılır pencere"
        description="Bir düğmenin yanında açılan küçük alan: filtre, kısa ayar."
        code={`<Popover>
  <PopoverTrigger asChild><Button variant="outline">Filtre</Button></PopoverTrigger>
  <PopoverContent>…</PopoverContent>
</Popover>`}
      >
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Filtre</Button>
          </PopoverTrigger>
          <PopoverContent className="grid gap-2">
            <p className="font-medium text-sm">Ortam</p>
            <Input placeholder="production" />
          </PopoverContent>
        </Popover>
      </Demo>
      <Demo
        title="Temel menü"
        description="Ham DropdownMenu. Telefonda alttan sayfa olarak açılması için ActionMenu kullanın."
        code={`<DropdownMenu>
  <DropdownMenuTrigger asChild><Button variant="outline">İşlemler <ChevronDownIcon /></Button></DropdownMenuTrigger>
  <DropdownMenuContent align="start">
    <DropdownMenuLabel>Hata</DropdownMenuLabel>
    <DropdownMenuItem>Çöz</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem variant="destructive">Sil</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>`}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">
              İşlemler
              <ChevronDownIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuLabel>Hata</DropdownMenuLabel>
            <DropdownMenuItem>Çöz</DropdownMenuItem>
            <DropdownMenuItem>Yoksay</DropdownMenuItem>
            <DropdownMenuItem>Bana ata</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">Sil</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Demo>
      <Demo
        title="İpucu"
        description="Kısa açıklama içindir ve TooltipProvider gerektirir. İpuçları dokunmatik ekranda açılmaz; düğme olmayan bir öğeyi (zaman, avatar) açıklayan ipucu openOnTap ile dokununca açılır."
        code={`<TooltipProvider>…</TooltipProvider> // uygulama kökünde

<Tooltip>
  <TooltipTrigger asChild><Button size="icon" variant="ghost" aria-label="Ayarlar"><SettingsIcon /></Button></TooltipTrigger>
  <TooltipContent>Ayarlar</TooltipContent>
</Tooltip>

<Tooltip openOnTap>
  <TooltipTrigger asChild><span>3 dk önce</span></TooltipTrigger>
  <TooltipContent>3 Aralık 2026 14:32</TooltipContent>
</Tooltip>`}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon" variant="ghost" aria-label="Ayarlar">
              <SettingsIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Ayarlar</TooltipContent>
        </Tooltip>
        <Tooltip openOnTap>
          <TooltipTrigger asChild>
            <span className="text-muted-foreground text-sm underline decoration-dotted underline-offset-4">
              3 dk önce
            </span>
          </TooltipTrigger>
          <TooltipContent>3 Aralık 2026 14:32</TooltipContent>
        </Tooltip>
      </Demo>
      <Demo
        title="Önizleme kartı"
        description="Bir bağlantının önizlemesi; telefonda dokunuş bağlantıyı açar."
        code={`<HoverCard>
  <HoverCardTrigger asChild><a href="/hatalar/1">KALEM-1A</a></HoverCardTrigger>
  <HoverCardContent>…</HoverCardContent>
</HoverCard>`}
      >
        <HoverCard>
          <HoverCardTrigger asChild>
            <a href="#/hover-card" className="text-link underline-offset-4 hover:underline">
              KALEM-1A
            </a>
          </HoverCardTrigger>
          <HoverCardContent className="grid gap-1 text-sm">
            <p className="font-semibold">NullReferenceException</p>
            <p className="text-muted-foreground">1.204 olay · son 2 sa önce</p>
          </HoverCardContent>
        </HoverCard>
      </Demo>
      <Demo
        title="Komut paleti"
        description={`Klavyeyle her yere gitmek için; genellikle ${formatShortcut("mod+k")} ile açılır.`}
        code={`<CommandDialog open={open} onOpenChange={setOpen}>
  <CommandInput placeholder="Hata, proje ya da sayfa ara" />
  <CommandList>
    <CommandEmpty>Sonuç yok.</CommandEmpty>
    <CommandGroup heading="Sayfalar">
      <CommandItem><BugIcon />Hatalar<CommandShortcut>G H</CommandShortcut></CommandItem>
    </CommandGroup>
  </CommandList>
</CommandDialog>`}
      >
        <Button variant="outline" onClick={() => setPalette(true)}>
          Komut paletini aç <Kbd>{formatShortcut("mod+k")}</Kbd>
        </Button>
        <CommandDialog open={palette} onOpenChange={setPalette}>
          <CommandInput placeholder="Hata, proje ya da sayfa ara" />
          <CommandList>
            <CommandEmpty>Sonuç yok.</CommandEmpty>
            <CommandGroup heading="Sayfalar">
              <CommandItem onSelect={() => setPalette(false)}>
                <BugIcon />
                Hatalar
                <CommandShortcut>G H</CommandShortcut>
              </CommandItem>
              <CommandItem onSelect={() => setPalette(false)}>
                <FolderIcon />
                Projeler
                <CommandShortcut>G P</CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandDialog>
      </Demo>
    </Page>
  );
}
