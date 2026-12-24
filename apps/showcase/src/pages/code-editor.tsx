import { CodeEditor, type CodeEditorHandle } from "@kentos/components/common/code-editor";
import type { CodeMark, CodeMarkTone } from "@kentos/components/common/code-mark";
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
import { Segmented } from "@kentos/components/common/segmented";
import { SidePanel, SidePanelArea } from "@kentos/components/common/side-panel";
import { formatNumber } from "@kentos/components/lib/format";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import { Input } from "@kentos/components/ui/input";
import { useMemo, useRef, useState } from "react";
import { Demo, Page } from "../demo";

const backup = `#!/usr/bin/env bash
# Veritabanının günlük yedeğini alır ve eski yedekleri siler.
set -euo pipefail

backup_dir="/var/backups/veritabani"
keep_days=14
name="yedek-$(date +%Y-%m-%d).sql.gz"

log() {
  printf '%s  %s\\n' "$(date +%H:%M:%S)" "$*"
}

if [ ! -d $backup_dir ]; then
  log "Klasör oluşturuluyor: $backup_dir"
  mkdir -p "$backup_dir"
fi

log "Yedek alınıyor"
docker exec veritabani pg_dump --username postgres --format plain --no-owner uygulama | gzip --best > "$backup_dir/$name"

# Süresi dolan yedekler
for file in $(find "$backup_dir" -name '*.sql.gz' -mtime +"$keep_days"); do
  log "Siliniyor: $file"
  rm "$file"
done

chmod 777 "$backup_dir"
log "Bitti: $(du -h "$backup_dir/$name" | cut -f1)"
`;

const rules: { find: RegExp; tone: CodeMarkTone; message: string }[] = [
  {
    find: /\[ .*\s\$\w+/,
    tone: "warning",
    message: "Değişken tırnak içinde değil: klasörün adında boşluk varsa komut bozulur.",
  },
  {
    find: /for \w+ in \$\(find/,
    tone: "info",
    message: "Adında boşluk olan dosyalar bölünür. “find … -exec” böyle adlarla da çalışır.",
  },
  { find: /chmod 777/, tone: "danger", message: "Klasöre sunucudaki her kullanıcı yazabilir." },
  { find: /rm .*\$\w+[^"\w]/, tone: "danger", message: "Değişken boşsa başka dosyalar silinir." },
];

/** What a checker on the server would answer. */
const check = (script: string): CodeMark[] =>
  script
    .split("\n")
    .flatMap((text, index) =>
      rules
        .filter((rule) => rule.find.test(text))
        .map(({ tone, message }) => ({ line: index + 1, tone, message })),
    );

/** A script with what a checker found beside it: each finding leads to its line. */
function CheckedScript() {
  const [script, setScript] = useState(backup);
  const marks = useMemo(() => check(script), [script]);
  const editor = useRef<CodeEditorHandle>(null);
  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-(--section-gap) lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Field label="Betik" hint="Sunucuda bash ile çalışır.">
        <CodeEditor
          ref={editor}
          name="script"
          language="bash"
          value={script}
          onValueChange={setScript}
          marks={marks}
          maxRows={18}
        />
      </Field>
      <section aria-label="Bulgular" className="grid content-start gap-1">
        <h3 className="font-medium text-sm">{marks.length ? `${marks.length} bulgu` : "Bulgu yok"}</h3>
        {marks.map((mark) => (
          <button
            key={`${mark.line} ${mark.message}`}
            type="button"
            className="flex items-start gap-2 rounded-md p-2 text-left text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow)"
            onClick={() => editor.current?.showLine(mark.line)}
          >
            <Badge size="sm" variant={mark.tone}>
              Satır {mark.line}
            </Badge>
            <span className="min-w-0 flex-1">{mark.message}</span>
          </button>
        ))}
      </section>
    </div>
  );
}

/** In a panel of 400 pixels, with what a form around it needs. */
function InDrawer() {
  const [name, setName] = useState("Günlük yedek");
  const [script, setScript] = useState(backup);
  const marks = useMemo(() => check(script), [script]);
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button variant="outline">Betiği düzenle</Button>
      </DrawerTrigger>
      <DrawerContent size="400px">
        <DrawerHeader>
          <DrawerTitle>Betiği düzenle</DrawerTitle>
          <DrawerDescription>Seçilen sunucularda çalışır.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="grid content-start gap-(--form-gap)">
          <Field label="Ad" required>
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Betik" required error={script.trim() ? undefined : "Betik yazın."}>
            <CodeEditor language="bash" value={script} onValueChange={setScript} marks={marks} />
          </Field>
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline">Vazgeç</Button>
          </DrawerClose>
          <DrawerClose asChild>
            <Button>Kaydet</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

/** In a panel that opens beside a list. A phone has no room for both: there the drawer above does it. */
function BesideList() {
  const [open, setOpen] = useState(false);
  const [script, setScript] = useState(backup);
  const marks = useMemo(() => check(script), [script]);
  return (
    <SidePanelArea defaultSize={60} className="h-96 w-full overflow-hidden rounded-lg border max-md:hidden">
      <div className="grid content-start justify-items-start gap-3 p-4 text-sm">
        <p>Günlük yedek, her gece 03.00</p>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          Listenin yanında düzenle
        </Button>
      </div>
      <SidePanel open={open} onOpenChange={setOpen} title="Günlük yedek">
        <Field label="Betik">
          <CodeEditor language="bash" value={script} onValueChange={setScript} marks={marks} maxRows={11} />
        </Field>
      </SidePanel>
    </SidePanelArea>
  );
}

const server = `package main

import "net/http"

func main() {
	http.HandleFunc("/saglik", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})
	http.ListenAndServe(":8080", nil)
}
`;

/** So many scripts one under another, with lines that are long, wide and indented by tabs. */
const manyScripts = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    backup
      .replaceAll("veritabani", `veritabani-${index + 1}`)
      .replace("Yedek alınıyor", "Yedek alınıyor… ✅ 備份 → ok")
      .replaceAll("  log", "\tlog"),
  ).join("\n");

/** The last has over 100,000 characters. */
const lengths = { kisa: 1, orta: 17, uzun: 140 };

function LongText() {
  const [length, setLength] = useState<keyof typeof lengths>("uzun");
  const [text, setText] = useState(() => manyScripts(lengths.uzun));
  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-3">
      <Segmented
        label="Metnin uzunluğu"
        className="w-fit"
        value={length}
        onValueChange={(next) => {
          setLength(next);
          setText(manyScripts(lengths[next]));
        }}
        options={[
          { value: "kisa", label: "Kısa" },
          { value: "orta", label: "Orta" },
          { value: "uzun", label: "Uzun" },
        ]}
      />
      <CodeEditor aria-label="Uzun betik" language="bash" value={text} onValueChange={setText} maxRows={12} />
      <p className="text-muted-foreground text-sm">
        {formatNumber(text.length)} karakter, {formatNumber(text.split("\n").length)} satır
      </p>
    </div>
  );
}

export function CodeEditorPage() {
  const [config, setConfig] = useState(server);
  return (
    <Page
      title="Kod düzenleyici"
      description="Betik ve yapılandırma dosyası yazılan alan: renkli, satır numaralı, satırlarında işaret taşıyabilir. Bir formül ya da kısa bir SQL ifadesi için Kod alanı, yalnızca göstermek için Kod bloğu vardır."
    >
      <Demo
        title="Betik ve bulgular"
        description="İşaretler satırın numarasında durur; iletisi fareyle, dokununca ve klavyeyle görünür, simgesi de türünü söyler. Yandaki bulgular satırına götürür. Tab girinti ekler, Esc’den sonra alandan çıkar."
        code={`const editor = useRef<CodeEditorHandle>(null);

<Field label="Betik">
  <CodeEditor ref={editor} language="bash" value={script} onValueChange={setScript}
    marks={findings /* { line, tone: "info" | "warning" | "danger", message }[] */} />
</Field>

<Button onClick={() => editor.current?.showLine(finding.line)}>…</Button>`}
      >
        <CheckedScript />
      </Demo>
      <Demo
        title="Dar bir panelde"
        description="400 piksel genişlikteki bir çekmecede, bir listenin yanındaki panelde ve telefonda da uzun satırlar bölünmez, yana kayar. İlk Esc çekmeceyi ya da paneli kapatmaz, Tab’ı serbest bırakır."
        code={`<Field label="Betik" required error={errors.script}>
  <CodeEditor language="bash" value={script} onValueChange={setScript} marks={marks} />
</Field>`}
      >
        <InDrawer />
        <BesideList />
      </Demo>
      <Demo
        title="Sabit yükseklik, sekmeyle girinti"
        description="Alan metinle büyür (minRows, maxRows) ya da height ile sabit kalır. Go ve Makefile gibi dosyalarda Tab gerçek bir sekme ekler."
        code={`<CodeEditor language="go" indent="tab" height="16rem" value={text} onValueChange={setText} />`}
      >
        <CodeEditor
          aria-label="Go kodu"
          language="go"
          indent="tab"
          height="16rem"
          value={config}
          onValueChange={setConfig}
        />
      </Demo>
      <Demo
        title="Uzun metin"
        description="Yalnızca görünen satırlar çizilir, bu yüzden binlerce satırda da yazmak gecikmez."
        code={`<CodeEditor language="bash" maxRows={12} value={text} onValueChange={setText} />`}
      >
        <LongText />
      </Demo>
    </Page>
  );
}
