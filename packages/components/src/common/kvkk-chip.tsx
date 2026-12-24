import { CheckIcon, ShieldUserIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { type LegalArticle, LegalChip, type LegalSeverity } from "./legal-chip";

/*
 * A personal-data (KVKK, Law No. 6698) notice as a chip: what the person
 * must watch out for here, on which legal grounds, which data is involved
 * and what to do. Same look and behaviour as LegalChip (popover on desktop,
 * bottom sheet on phones). Grounds given as references ("5/2-ç", "12") get
 * their headings from the law.
 *
 *   <KvkkChip
 *     notice="Bu formda T.C. kimlik numarası işleniyor."
 *     basis={["5/2-ç", "12"]}
 *     categories={["Kimlik", "İletişim"]}
 *     guidance={["Ekran görüntüsü almayın.", "Veriyi kurum dışına aktarmayın."]}
 *   />
 */

const law = "6698 sayılı Kişisel Verilerin Korunması Kanunu";
const lawUrl = "https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=6698&MevzuatTur=1&MevzuatTertip=5";

// Article headings of Law No. 6698. The grounds of article 5 are short
// names in the style of VERBİS, not the wording of the law.
const titles: Record<string, string> = {
  "4": "Genel ilkeler",
  "5": "Kişisel verilerin işlenme şartları",
  "5/1": "İlgili kişinin açık rızası",
  "5/2-a": "Kanunlarda açıkça öngörülmesi",
  "5/2-b": "Rızasını açıklayamayan kişinin veya başkasının hayatının ya da beden bütünlüğünün korunması",
  "5/2-c": "Sözleşmenin kurulması veya ifasıyla doğrudan doğruya ilgili olması",
  "5/2-ç": "Veri sorumlusunun hukuki yükümlülüğünü yerine getirmesi",
  "5/2-d": "İlgili kişinin kendisi tarafından alenileştirilmiş olması",
  "5/2-e": "Bir hakkın tesisi, kullanılması veya korunması",
  "5/2-f": "Temel hak ve özgürlüklere zarar vermemek kaydıyla veri sorumlusunun meşru menfaati",
  "6": "Özel nitelikli kişisel verilerin işlenme şartları",
  "7": "Kişisel verilerin silinmesi, yok edilmesi veya anonim hâle getirilmesi",
  "8": "Kişisel verilerin aktarılması",
  "9": "Kişisel verilerin yurt dışına aktarılması",
  "10": "Veri sorumlusunun aydınlatma yükümlülüğü",
  "11": "İlgili kişinin hakları",
  "12": "Veri güvenliğine ilişkin yükümlülükler",
  "13": "Veri sorumlusuna başvuru",
  "16": "Veri Sorumluları Sicili",
  "17": "Suçlar",
  "18": "Kabahatler",
  "28": "İstisnalar",
};

function normalize(ref: string) {
  return ref
    .toLocaleLowerCase("tr")
    .replace(/^(?:m\.|madde)\s*/, "")
    .replace(/\s+/g, "")
    .replace(/\(([a-zçğıöşü])\)$/, "-$1") // 5/2(ç) → 5/2-ç
    .replace(/\/(\d+)([a-zçğıöşü])$/, "/$1-$2"); // 5/2ç → 5/2-ç
}

/**
 * The heading of a KVKK article or legal ground: "5/2-ç" → "Veri
 * sorumlusunun hukuki yükümlülüğünü yerine getirmesi", "12/1" → the heading
 * of article 12. Undefined for an unknown reference ("5/2-g", "99").
 */
export function kvkkArticleTitle(ref: string): string | undefined {
  const key = normalize(ref);
  if (key in titles) return titles[key];
  // A paragraph ("12/1") takes its article's heading; an unknown ground does not.
  return key.includes("-") ? undefined : titles[key.split("/")[0] ?? ""];
}

const sectionLabel = "mb-2 font-semibold text-2xs text-muted-foreground uppercase tracking-(--tracking-caps)";

/**
 * A KVKK notice as a chip: the situation to watch out for with its legal
 * grounds, the data involved and what to do.
 */
export function KvkkChip({
  notice,
  basis,
  categories = [],
  guidance = [],
  severity,
  label = "KVKK",
  kind = "Kişisel veri uyarısı",
  href = lawUrl,
  basisLabel = "Yasal dayanak",
  categoriesLabel = "İşlenen kişisel veriler",
  guidanceLabel = "Dikkat edilecekler",
  ...props
}: Omit<
  ComponentProps<typeof LegalChip>,
  "law" | "articles" | "heading" | "href" | "articlesLabel" | "details"
> & {
  /** What to watch out for here; the panel's heading. */
  notice: ReactNode;
  /** Legal grounds: references ("5/2-ç", "12") or full articles. */
  basis: readonly (string | LegalArticle)[];
  /** Personal data categories involved ("Kimlik", "Sağlık"). */
  categories?: readonly string[];
  /** What to do or avoid, one sentence each. */
  guidance?: readonly string[];
  /** The chip's level; `high` when a ground is article 6 (special categories), else `medium`. */
  severity?: LegalSeverity;
  /** Link to the law; `null` hides it. */
  href?: string | null;
  basisLabel?: string;
  categoriesLabel?: string;
  guidanceLabel?: string;
}) {
  const articles = basis.map((b): LegalArticle => {
    const a = typeof b === "string" ? { article: b } : b;
    return a.title ? a : { ...a, title: kvkkArticleTitle(a.article) };
  });
  const level =
    severity ??
    (articles.some((a) => a.severity)
      ? undefined
      : articles.some((a) => /^6(?:\/|$)/.test(normalize(a.article)))
        ? "high"
        : "medium");
  return (
    <LegalChip
      law={law}
      label={label}
      kind={kind}
      heading={notice}
      articles={articles}
      articlesLabel={basisLabel}
      severity={level}
      href={href ?? undefined}
      icon={ShieldUserIcon}
      {...props}
      details={
        <>
          {categories.length > 0 ? (
            <section>
              <h3 className={sectionLabel}>{categoriesLabel}</h3>
              <ul className="flex flex-wrap gap-1.5">
                {[...new Set(categories)].map((c) => (
                  <li
                    key={c}
                    className="inline-flex h-6 items-center rounded-full border border-(--tone-border) bg-(--surface-card) px-2.5 font-medium text-(--tone-fg) text-xs"
                  >
                    {c}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {guidance.length > 0 ? (
            <section>
              <h3 className={sectionLabel}>{guidanceLabel}</h3>
              <ul className="grid gap-2">
                {[...new Set(guidance)].map((g) => (
                  <li key={g} className="flex gap-2.5 text-foreground text-pretty text-sm leading-snug">
                    <span
                      aria-hidden
                      className="mt-px grid size-4 shrink-0 place-items-center rounded-full bg-(--tone-bg) text-(--tone-fg)"
                    >
                      <CheckIcon className="size-3" strokeWidth={2.5} />
                    </span>
                    {g}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      }
    />
  );
}
