# KentOS Bileşenleri

KentOS uygulamalarının ortak tasarım sistemi: renk ve ölçü tokenları, kullanıcının seçtiği temalar (açık/koyu, yazı tipi, yoğunluk, köşeler, ana renk, kart görünümü) ve Radix üzerine kurulu, Tailwind CSS v4 ile biçimlenen React bileşenleri. [İzci](../kentos-izci)'nin arayüzü bu setle yapılır.

| Klasör                   | İçerik                                                                                                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/components`    | `@kentos/components` paketi: temel bileşenler (shadcn/ui), ortak bileşenler, uygulama kabuğu, grafikler, tema ve biçimlendirme yardımcıları, CSS tokenları, yazı tipleri ve İngilizce başvuru belgeleri (`docs/`). |
| `apps/showcase`          | Vitrin sitesi: her bileşenin canlı örneği ve kodu, renk ve tokenlar, görünüm seçenekleri, sayfa kalıpları.                                                                                                         |
| `AGENTS.md`, `DESIGN.md` | Yapay zekâ ajanları ve geliştiriciler için kurallar, komutlar ve tasarım dili (mobil öncelikli).                                                                                                                   |
| `.claude/`, `plugins/`   | Claude Code düzeni: kurallar, skill'ler, ajanlar, düzenleme sonrası denetim; uygulamalar için `kentos-ui` eklentisi.                                                                                               |

## Vitrin

```bash
pnpm install
pnpm dev        # http://localhost:5320
```

## Bir uygulamada kullanma

Depo, uygulamanın deposunun yanında durur (`~/Projects/kentos-components`, `~/Projects/kentos-izci`):

```jsonc
// package.json
"@kentos/components": "file:../../kentos-components/packages/components"
```

Depo yanında yoksa paket npm'den kurulur. npm'deki adı
`@mcihad/kentos-components`; `@kentos/components` takma adıyla kurulduğu için
importlar değişmez:

```bash
pnpm add @kentos/components@npm:@mcihad/kentos-components
```

Ya da pnpm paketi doğrudan GitHub'dan kurar (npm kayıt defteri
gerekmez; npm ve Yarn 1 alt klasör kuramaz):

```bash
pnpm add "github:mcihad/kentos-components#<etiket-veya-commit>&path:/packages/components"
```

Ayrıntılar: [docs/integration.md](packages/components/docs/integration.md).

```css
/* src/index.css */
@import "@kentos/components/styles/index.css";
```

```tsx
import { Button } from "@kentos/components/ui/button";

<Button>Kaydet</Button>;
```

Uygulamanın yapay zekâ ajanları kiti `node_modules/@kentos/components/AGENTS.md` dosyasından öğrenir; uygulamanın `CLAUDE.md` dosyasına şu satırı ekleyin:

```md
UI is built with the KentOS kit: @node_modules/@kentos/components/AGENTS.md
```

Claude Code için ekran kurma skill'i ve bileşen arama ajanı (makine başına bir kez):

```bash
claude plugin marketplace add mcihad/kentos-components
claude plugin install kentos-ui@kentos-components
```

Tema, yazı tipleri, `Toaster` ve ayrıntılar: [packages/components/docs/integration.md](packages/components/docs/integration.md).

## Komutlar

```bash
pnpm dev         # vitrin
pnpm check       # lint, tip denetimi, testler, vitrin derlemesi
```
