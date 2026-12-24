import { Kbd } from "@kentos/components/common/kbd";
import { formatShortcut } from "@kentos/components/lib/shortcut";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@kentos/components/ui/breadcrumb";
import { Button } from "@kentos/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@kentos/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@kentos/components/ui/dropdown-menu";
import { ScrollArea } from "@kentos/components/ui/scroll-area";
import { Separator } from "@kentos/components/ui/separator";
import { ChevronsUpDownIcon } from "lucide-react";
import { Demo, Page } from "../demo";

/** Breadcrumbs, collapsibles, scroll areas, separators and keys. */
export function NavigationPage() {
  return (
    <Page
      title="Gezinme ve düzen"
      description="Bir sayfanın yerini ve bölümlerini düzenleyen bileşenler: konum satırı, açılır bölümler, kaydırma alanları, ayırıcılar ve klavye tuşları. Sekmeler kendi sayfasındadır."
    >
      <Demo
        title="Konum (breadcrumb)"
        description="Bulunulan sayfaya giden yol: üstteki sayfalara bağlantılar ve en sonda bağlantı olmayan geçerli sayfa. Uzun yollarda aradaki adımlar üç noktalı menüde toplanır. App bar'da AppShellBreadcrumb kullanılır; telefonda yalnızca geçerli sayfa, ekranın başlığı olarak görünür."
        className="grid justify-items-start gap-5"
        code={`<Breadcrumb>
  <BreadcrumbList>
    <BreadcrumbItem>
      <BreadcrumbLink asChild><Link to="/projeler">Projeler</Link></BreadcrumbLink>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Aradaki sayfalar"><BreadcrumbEllipsis /></DropdownMenuTrigger>
        <DropdownMenuContent align="start">…</DropdownMenuContent>
      </DropdownMenu>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <BreadcrumbPage>Bildirim kuralları</BreadcrumbPage>
    </BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>`}
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#/breadcrumb">Projeler</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#/breadcrumb">e-Belediye</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Ayarlar</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#/breadcrumb">Projeler</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Aradaki sayfalar"
                  className="rounded-sm outline-none transition-colors hover:text-foreground focus-visible:shadow-(--focus-shadow)"
                >
                  <BreadcrumbEllipsis />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem asChild>
                    <a href="#/breadcrumb">e-Belediye</a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href="#/breadcrumb">Ayarlar</a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Bildirim kuralları</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Demo>
      <Demo
        title="Açılır bölüm"
        className="w-full max-w-md"
        code={`<Collapsible>
  <CollapsibleTrigger asChild><Button variant="ghost" size="sm">Gelişmiş ayarlar <ChevronsUpDownIcon /></Button></CollapsibleTrigger>
  <CollapsibleContent>…</CollapsibleContent>
</Collapsible>`}
      >
        <Collapsible className="w-full">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm">
              Gelişmiş ayarlar
              <ChevronsUpDownIcon />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 rounded-md border px-3 py-2 text-sm">
            Hız sınırı, kayıt dışı ortamlar ve saklama süresi.
          </CollapsibleContent>
        </Collapsible>
      </Demo>
      <Demo
        title="Kaydırma alanı"
        className="block"
        code={`<ScrollArea className="h-40 rounded-md border">…</ScrollArea>`}
      >
        <ScrollArea className="h-40 rounded-md border">
          <ul className="divide-y text-sm">
            {Array.from({ length: 20 }, (_, i) => `2.${20 - i}.0`).map((v) => (
              <li key={v} className="px-3 py-2">
                Sürüm {v}
              </li>
            ))}
          </ul>
        </ScrollArea>
      </Demo>
      <Demo
        title="Ayraç"
        className="block"
        code={`<Separator />
<Separator orientation="vertical" />`}
      >
        <div className="grid content-start gap-3 text-sm">
          <p>Üst bölüm</p>
          <Separator />
          <div className="flex h-5 items-center gap-3">
            <span>Bir</span>
            <Separator orientation="vertical" />
            <span>İki</span>
            <Separator orientation="vertical" />
            <span>Üç</span>
          </div>
        </div>
      </Demo>
      <Demo
        title="Kısayol tuşları"
        // kit-lint-ignore apple-keys: names both keyboards
        description="formatShortcut tuşları bu bilgisayardaki adlarıyla yazar: Ctrl+K, Apple klavyesinde ⌘K."
        code={`<Kbd>{formatShortcut("mod+k")}</Kbd> <Kbd>G</Kbd> <Kbd>K</Kbd>`}
      >
        <span className="text-sm">
          Komut paleti <Kbd>{formatShortcut("mod+k")}</Kbd>, kayıtlara git <Kbd>G</Kbd> <Kbd>K</Kbd>, onayla{" "}
          <Kbd>O</Kbd>
        </span>
      </Demo>
    </Page>
  );
}
