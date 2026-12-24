import { TextDiff } from "@kentos/components/common/text-diff";
import { Demo, Page } from "../demo";

const steps = ["uygulama", "arşiv", "harita", "evrak", "personel", "bütçe", "ruhsat", "abone"];

const script = `#!/usr/bin/env bash
# Veritabanlarının günlük yedeğini alır.
set -e

backup_dir="/var/backups/veritabani"
keep_days=14

log() {
  printf '%s  %s\\n' "$(date +%H:%M:%S)" "$*"
}

mkdir -p $backup_dir
chmod 777 $backup_dir

${steps
  .map(
    (name) => `# ${name}
log "Yedek alınıyor: ${name}"
docker exec veritabani pg_dump --username postgres --format plain ${name} > "$backup_dir/${name}.sql"
gzip --best --force "$backup_dir/${name}.sql"
`,
  )
  .join("\n")}
# Süresi dolan yedekler
for file in $(find "$backup_dir" -name '*.sql.gz' -mtime +$keep_days); do
  rm "$file"
done

log "Bitti"
`;

const nextScript = script
  .replace("set -e\n", "set -euo pipefail\n")
  .replace("keep_days=14", "keep_days=30")
  .replace(
    "mkdir -p $backup_dir\nchmod 777 $backup_dir\n",
    `fail() {
  log "Hata: $*"
  exit 1
}

mkdir -p "$backup_dir" || fail "$backup_dir oluşturulamadı"
chmod 700 "$backup_dir"
`,
  )
  .replace(
    `for file in $(find "$backup_dir" -name '*.sql.gz' -mtime +$keep_days); do
  rm "$file"
done
`,
    `find "$backup_dir" -name '*.sql.gz' -mtime +"$keep_days" -delete
`,
  );

const notice = `Sayın abonemiz,

15 Mart Pazar günü 09.00 ile 13.00 arasında Yeni Mahalle, Çınar Caddesi ve çevresinde su kesintisi yapılacaktır.

Kesinti, ana hattaki bakım çalışması nedeniyledir. Çalışma erken biterse su daha erken verilir.

Bilgi için 153'ü arayabilirsiniz.`;

const nextNotice = notice
  .replace("15 Mart Pazar günü 09.00 ile 13.00", "22 Mart Pazar günü 09.00 ile 15.00")
  .replace("Bilgi için", "Bu süre için yeterli su biriktirmenizi rica ederiz.\n\nBilgi için");

const config = "sunucu: ana\nbağlantı: 5432\nyedek: her gece\n";

const long = Array.from({ length: 20_000 }, (_, index) => `kayit_${index + 1} = ${index * 7}`);
const nextLong = long.map((text, index) => (index % 40 < 3 ? `${text}00` : text));

export function TextDiffPage() {
  return (
    <Page
      title="Metin karşılaştırma"
      description="Bir metnin iki sürümünü satır satır karşılaştırır: ne eklendi, ne silindi, çevresinde ne aynı kaldı. İki fotoğraf için Önce ve sonra, bir kaydın alanları için Denetim kaydı kullanılır."
    >
      <Demo
        title="Bir betiğin iki sürümü"
        description="Eklenen ve silinen satırlar rengiyle ve işaretiyle ayrılır; ekran okuyucu “Eklendi” ya da “Silindi” der. Uzun ve aynı kalan bölümler katlanır. Yeterince geniş bir yerde iki metin yan yana, telefonda ve dar bir panelde tek sütundadır."
        className="grid w-full gap-4"
        code={`<TextDiff before={old.script} after={script}
  beforeLabel="Sürüm 4" afterLabel="Sürüm 5" language="bash" />`}
      >
        <TextDiff
          before={script}
          after={nextScript}
          beforeLabel="Sürüm 4"
          afterLabel="Sürüm 5"
          language="bash"
        />
      </Demo>
      <Demo
        title="Tek sütun"
        description="columns={1} ya da columns={2} genişliğe bakmadan seçer. Uzun satırlar bölünür, maxHeight ile satırlar kendi içinde kayar."
        className="grid w-full gap-4"
        code={`<TextDiff columns={1} maxHeight="18rem" before={before} after={after} />`}
      >
        <TextDiff columns={1} maxHeight="18rem" before={notice} after={nextNotice} />
      </Demo>
      <Demo
        title="Aynı metinler ve satır sonları"
        description="Satır sonları (Windows’ta CRLF, Linux’ta LF) hiçbir satırda görünmez, ama bir betik onlar yüzünden çalışmayabilir: farklıysa söylenir."
        className="grid w-full gap-4"
        code={`<TextDiff before={text} after={text.replaceAll("\\n", "\\r\\n")} />`}
      >
        <TextDiff before={config} after={config} />
        <TextDiff before={config} after={config.replaceAll("\n", "\r\n")} />
      </Demo>
      <Demo
        title="Uzun metinler"
        description="20.000 satırda 1.500 değişiklik: önce 1.000 satır çizilir, sonrası düğmeyle gelir."
        className="grid w-full gap-4"
        code={`<TextDiff context={2} maxHeight="20rem" language="ini" before={before} after={after} />`}
      >
        <TextDiff
          context={2}
          maxHeight="20rem"
          language="ini"
          before={long.join("\n")}
          after={nextLong.join("\n")}
        />
      </Demo>
    </Page>
  );
}
