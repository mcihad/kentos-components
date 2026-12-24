import { DescriptionItem, DescriptionList } from "@kentos/components/common/description-list";
import { CheckField, Field } from "@kentos/components/common/field";
import { KvkkChip } from "@kentos/components/common/kvkk-chip";
import { type LegalArticle, LegalChip } from "@kentos/components/common/legal-chip";
import { Button } from "@kentos/components/ui/button";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Label } from "@kentos/components/ui/label";
import { EyeIcon } from "lucide-react";
import { Demo, Page } from "../demo";

// Article texts here are short summaries; applications pass the official text.
const municipality: LegalArticle[] = [
  {
    article: "15",
    title: "Belediyenin yetkileri ve imtiyazları",
    text: "Belde ve belde sakinlerinin mahallî müşterek nitelikteki ihtiyaçlarını karşılamak amacıyla her türlü faaliyet ve girişimde bulunmak. (Özet)",
    severity: "low",
  },
];

const occupation: LegalArticle[] = [
  {
    article: "75",
    title: "Ecrimisil ve tahliye",
    text: "İzinsiz kullanılan taşınmaz için, kullananın iyi niyetli olup olmadığına bakılmaksızın ecrimisil istenir ve işgal idarece sona erdirilir. (Özet)",
    note: "Kullanım süresini tutanakla belgeleyin; ihbarname bu süreye göre hesaplanır.",
    severity: "medium",
  },
];

const building: LegalArticle[] = [
  {
    article: "21",
    title: "Yapı ruhsatiyesi",
    text: "Kanun kapsamındaki bütün yapılar için belediyeden veya valilikten yapı ruhsatiyesi alınması zorunludur. (Özet)",
    severity: "medium",
  },
  {
    article: "32",
    title: "Kanuna ve esaslara aykırı yapılar",
    text: "Ruhsatsız ya da ruhsata aykırı yapıya başlandığı tespit edilince yapı mühürlenir ve inşaat derhal durdurulur. (Özet)",
    note: "Mühürleme tutanağını ve fotoğrafları dosyaya ekleyin.",
    severity: "high",
  },
  {
    article: "42",
    title: "İdari müeyyideler",
    text: "Ruhsatsız veya ruhsata aykırı yapılarda yapı sahibine ve fennî mesullere idari para cezası verilir. (Özet)",
    severity: "critical",
  },
];

const tender: LegalArticle[] = [
  {
    article: "17",
    title: "Yasak fiil veya davranışlar",
    text: "Hile, vaat, tehdit, nüfuz kullanma, çıkar sağlama, anlaşma, irtikap, rüşvet suretiyle veya başka yollarla ihaleye ilişkin işlemlere fesat karıştırmak yasaktır. (Özet)",
    note: "İki teklifte aynı adres ve yetkili görünüyor; ihale komisyonuna bildirin.",
    severity: "critical",
  },
];

export function LegalPage() {
  return (
    <Page
      title="Mevzuat ve KVKK"
      description="Bir kayda hangi hukuki metnin hangi maddesinin uygulandığını, önem derecesine göre renklenen çiplerle gösterir. Çipe tıklayınca maddelerin metni, kayıt için anlamı, atıf kopyalama ve mevzuat bağlantısı açılır: masaüstünde açılır panel, telefonda alttan açılan sayfa."
    >
      <Demo
        title="Önem dereceleri"
        description="Dört derece: Düşük (gri), Orta (mavi), Yüksek (amber), Kritik (kırmızı, dolu). Renk tek başına kalmaz; çipteki dört çubuk dereceyi tekrarlar. Derece verilmezse maddelerin en yükseği kullanılır. Örnek metinler özettir; uygulamada resmî metni verin."
        className="flex flex-wrap gap-2"
        code={`<LegalChip
  law="5393 sayılı Belediye Kanunu"
  label="Belediye K."
  kind="Kanun"
  articles={[{ article: "15", title: "Belediyenin yetkileri ve imtiyazları", text: "…", severity: "low" }]}
/>
<LegalChip
  law="2886 sayılı Devlet İhale Kanunu"
  label="DİK"
  kind="Kanun"
  articles={[{ article: "75", title: "Ecrimisil ve tahliye", text: "…", note: "…", severity: "medium" }]}
  href="https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=2886&MevzuatTur=1&MevzuatTertip=5"
/>
<LegalChip
  law="3194 sayılı İmar Kanunu"
  label="İmar K."
  kind="Kanun"
  articles={[{ article: "32", title: "Kanuna ve esaslara aykırı yapılar", text: "…", note: "…", severity: "high" }]}
/>
<LegalChip
  law="4734 sayılı Kamu İhale Kanunu"
  label="KİK"
  kind="Kanun"
  articles={[{ article: "17", title: "Yasak fiil veya davranışlar", text: "…", note: "…", severity: "critical" }]}
/>`}
      >
        <LegalChip
          law="5393 sayılı Belediye Kanunu"
          label="Belediye K."
          kind="Kanun"
          articles={municipality}
        />
        <LegalChip
          law="2886 sayılı Devlet İhale Kanunu"
          label="DİK"
          kind="Kanun"
          articles={occupation}
          href="https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=2886&MevzuatTur=1&MevzuatTertip=5"
        />
        <LegalChip
          law="3194 sayılı İmar Kanunu"
          label="İmar K."
          kind="Kanun"
          articles={building.slice(1, 2)}
        />
        <LegalChip law="4734 sayılı Kamu İhale Kanunu" label="KİK" kind="Kanun" articles={tender} />
      </Demo>

      <Demo
        title="Etiketin yanında"
        description="inline, bir alanın etiketinin ya da bir değerin yanında durur: masaüstünde alçak bir çip olur, telefonda ve etiketin ya da değerin yer bırakmadığı her yerde yalnızca simgesi kalır. Satırı hiçbir genişlikte ikiye bölmez. Değerin yanındaki çip DescriptionItem’a chip ile verilir. Dokunma alanı parmağa göredir, ekran okuyucu ikisinde de aynı adı okur."
        className="grid gap-4 lg:grid-cols-2"
        code={`<Field
  label="Vergi sınıfı"
  htmlFor="sinif"
  action={<LegalChip inline law="1319 sayılı Emlak Vergisi Kanunu" label="Emlak V. K." kind="Kanun" articles={…} />}
>
  <Input id="sinif" />
</Field>
<Field label="T.C. kimlik numarası" htmlFor="tckn" action={<KvkkChip inline notice="…" basis={["5/2-ç", "12"]} />}>
  <Input id="tckn" />
</Field>

<DescriptionList layout="record" columns={3}>
  <DescriptionItem label="T.C. kimlik no" chip={<KvkkChip inline notice="…" basis={["5/2-ç", "12"]} />}>
    •••••••8901
  </DescriptionItem>
</DescriptionList>`}
      >
        <Field
          label="İnşaat türü"
          htmlFor="legal-inline-building"
          action={
            <LegalChip
              inline
              law="3194 sayılı İmar Kanunu"
              label="İmar K."
              kind="Kanun"
              articles={building.slice(1, 2)}
            />
          }
        >
          <Input id="legal-inline-building" placeholder="Örneğin betonarme" />
        </Field>
        <Field
          label="T.C. kimlik numarası"
          htmlFor="legal-inline-tckn"
          action={
            <KvkkChip
              inline
              notice="T.C. kimlik numarası yalnızca işin gerektirdiği yerde kullanılır."
              basis={["5/2-ç", "12"]}
              categories={["Kimlik"]}
            />
          }
        >
          <Input id="legal-inline-tckn" inputMode="numeric" />
        </Field>
        <CheckField
          label="Yapı ruhsata aykırı"
          htmlFor="legal-inline-illegal"
          action={
            <LegalChip
              inline
              law="3194 sayılı İmar Kanunu"
              label="İmar K."
              kind="Kanun"
              articles={building.filter((article) => article.severity === "critical").slice(0, 1)}
            />
          }
        >
          <Checkbox id="legal-inline-illegal" />
        </CheckField>
        <DescriptionList layout="record" columns={3} className="lg:col-span-full">
          <DescriptionItem
            label="T.C. kimlik no"
            chip={
              <KvkkChip
                inline
                notice="T.C. kimlik numarası yalnızca işin gerektirdiği yerde kullanılır."
                basis={["5/2-ç", "12"]}
                categories={["Kimlik"]}
              />
            }
          >
            <span className="inline-flex items-center gap-1">
              <span className="tabular">•••••••8901</span>
              <Button size="icon-sm" variant="ghost" className="-my-2" aria-label="Tamamını göster">
                <EyeIcon />
              </Button>
            </span>
          </DescriptionItem>
          <DescriptionItem
            label="Kullanım"
            chip={
              <LegalChip
                inline
                law="3194 sayılı İmar Kanunu"
                label="İmar K."
                kind="Kanun"
                articles={building.slice(1, 2)}
              />
            }
          >
            Ortak yerleriyle birlikte işyeri olarak kullanılan bağımsız bölüm
          </DescriptionItem>
          <DescriptionItem label="Sahibi">Ayşe Yılmaz</DescriptionItem>
        </DescriptionList>
      </Demo>

      <Demo
        title="Birden fazla madde"
        description="Çipte ilk iki madde ve kalanların sayısı görünür (maxArticles). Panel her maddeyi kendi derecesiyle, metniyle ve kayda özel notuyla listeler. heading paneli kayda göre başlıklandırır; kanunun adı altına iner."
        className="grid gap-3"
        code={`<LegalChip
  law="3194 sayılı İmar Kanunu"
  label="İmar K."
  kind="Kanun"
  heading="Ruhsatsız kat"
  summary="Yapı denetim tutanağında ruhsatsız bir kat tespit edildi."
  articles={[
    { article: "21", title: "Yapı ruhsatiyesi", text: "…", severity: "medium" },
    { article: "32", title: "Kanuna ve esaslara aykırı yapılar", text: "…", note: "…", severity: "high" },
    { article: "42", title: "İdari müeyyideler", text: "…", severity: "critical" },
  ]}
/>`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <span className="font-medium text-strong">Yapı denetimi 2025/341</span>
          <LegalChip
            law="3194 sayılı İmar Kanunu"
            label="İmar K."
            kind="Kanun"
            heading="Ruhsatsız kat"
            summary="Yapı denetim tutanağında ruhsatsız bir kat tespit edildi."
            articles={building}
          />
        </div>
      </Demo>

      <Demo
        title="KVKK çipi"
        description="Kişisel veriyle ilgili dikkat edilmesi gerekeni yasal dayanağıyla söyler. Dayanaklar “5/2-ç”, “12” gibi yazılır; başlıkları 6698 sayılı Kanun'dan gelir. 6. madde (özel nitelikli veri) varsa derece kendiliğinden Yüksek olur."
        className="grid w-full gap-5"
        code={`<KvkkChip
  notice="Bu formda T.C. kimlik numarası ve adres işleniyor."
  summary="Başvuru sahibinin kimliğini doğrulamak ve tebligat yapmak için toplanır."
  basis={["5/2-ç", "10", "12"]}
  categories={["Kimlik", "İletişim"]}
  guidance={[
    "Yalnızca başvuru için gereken alanları doldurun.",
    "Ekran görüntüsü almayın, kimlik fotokopisi saklamayın.",
    "Başvuru sahibine aydınlatma metnini gösterin.",
  ]}
/>
<KvkkChip
  notice="Sosyal yardım dosyasında sağlık raporu var."
  summary="Sağlık verisi özel nitelikli kişisel veridir; yalnızca yetkili personel görmelidir."
  basis={["6"]}
  categories={["Sağlık"]}
  guidance={["Raporu dosya dışına çıkarmayın.", "Yazdırdıysanız imha tutanağıyla yok edin."]}
/>
<KvkkChip
  notice="Dışa aktarılan liste korumasız paylaşılırsa idari para cezası uygulanır."
  basis={["8", "12", "18"]}
  categories={["Kimlik", "İletişim", "Adres"]}
  guidance={["Dosyayı kurum dışına e-postayla göndermeyin.", "İşiniz bitince cihazınızdan silin."]}
  severity="critical"
/>`}
      >
        <div className="grid max-w-sm gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <Label htmlFor="legal-tckn">T.C. kimlik no</Label>
            <KvkkChip
              notice="Bu formda T.C. kimlik numarası ve adres işleniyor."
              summary="Başvuru sahibinin kimliğini doğrulamak ve tebligat yapmak için toplanır."
              basis={["5/2-ç", "10", "12"]}
              categories={["Kimlik", "İletişim"]}
              guidance={[
                "Yalnızca başvuru için gereken alanları doldurun.",
                "Ekran görüntüsü almayın, kimlik fotokopisi saklamayın.",
                "Başvuru sahibine aydınlatma metnini gösterin.",
              ]}
            />
          </div>
          <Input id="legal-tckn" inputMode="numeric" maxLength={11} placeholder="11 haneli numara" />
        </div>
        <div className="flex flex-wrap gap-2">
          <KvkkChip
            notice="Sosyal yardım dosyasında sağlık raporu var."
            summary="Sağlık verisi özel nitelikli kişisel veridir; yalnızca yetkili personel görmelidir."
            basis={["6"]}
            categories={["Sağlık"]}
            guidance={["Raporu dosya dışına çıkarmayın.", "Yazdırdıysanız imha tutanağıyla yok edin."]}
          />
          <KvkkChip
            notice="Dışa aktarılan liste korumasız paylaşılırsa idari para cezası uygulanır."
            basis={["8", "12", "18"]}
            categories={["Kimlik", "İletişim", "Adres"]}
            guidance={["Dosyayı kurum dışına e-postayla göndermeyin.", "İşiniz bitince cihazınızdan silin."]}
            severity="critical"
          />
        </div>
      </Demo>
    </Page>
  );
}
