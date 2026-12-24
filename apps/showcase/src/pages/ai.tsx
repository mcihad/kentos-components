import { AiDisclosure } from "@kentos/components/common/ai-disclosure";
import { type ChatFeedback, ChatMessage, ChatMessageActions } from "@kentos/components/common/chat-message";
import { ChatThread } from "@kentos/components/common/chat-thread";
import { PromptAttachment, PromptInput } from "@kentos/components/common/prompt-input";
import { PromptSuggestions } from "@kentos/components/common/prompt-suggestions";
import { Reasoning } from "@kentos/components/common/reasoning";
import { type ChatSource, Citation, citationLinks, SourceList } from "@kentos/components/common/sources";
import { ToolCall, type ToolCallStatus } from "@kentos/components/common/tool-call";
import { Button } from "@kentos/components/ui/button";
import { Textarea } from "@kentos/components/ui/textarea";
import {
  CalendarClockIcon,
  DatabaseIcon,
  FileSearchIcon,
  LandmarkIcon,
  MapPinnedIcon,
  PaperclipIcon,
  ReceiptTextIcon,
  SendIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Demo, Page } from "../demo";

const sources: ChatSource[] = [
  {
    id: "imar",
    title: "Planlı Alanlar İmar Yönetmeliği, Madde 57",
    href: "https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=23722",
    snippet:
      "Yapı ruhsatı başvurusu, eksiksiz belgelerle yapıldığı tarihten itibaren otuz gün içinde sonuçlandırılır.",
  },
  {
    id: "rapor",
    title: "2025 Faaliyet Raporu — İmar ve Şehircilik Müdürlüğü",
    meta: "Kurum içi belge · s. 42",
    snippet: "Yıl içinde 1.284 yapı ruhsatı ve 912 yapı kullanma izni düzenlendi.",
  },
  {
    id: "ruhsat",
    title: "Ruhsat kayıtları (canlı sorgu)",
    meta: "e-Belediye · 9 Ara 2026",
  },
];

const answer = `2025'te Nilüfer'de **1.284 yapı ruhsatı** verildi [2](#kaynak-2). Bunların dağılımı:

| Tür | Adet |
| --- | ---: |
| Yeni yapı | 842 |
| İlave ve tadilat | 311 |
| Yenileme | 131 |

Başvurular eksiksiz belgeyle yapıldıktan sonra **30 gün içinde** sonuçlandırılmalı [1](#kaynak-1). Bu yıl ortalama süre 18 gün oldu [3](#kaynak-3).`;

const streamed = `Kasım ayında **47 başvuru** yasal süreyi aştı [3](#kaynak-3). En çok gecikme şu mahallelerde:

1. Görükle — 12 başvuru
2. Özlüce — 9 başvuru
3. Beşevler — 7 başvuru

Gecikmelerin çoğu statik proje onayında bekliyor. Bu başvuruların listesini \`Ruhsat > Geciken\` ekranında filtreleyebilirsiniz.`;

type Message = {
  id: string;
  from: "user" | "assistant";
  content: string;
  streaming?: boolean;
  thinking?: boolean;
  tool?: ToolCallStatus;
  error?: string;
};

const firstExchange: Message[] = [
  { id: "u1", from: "user", content: "2025'te kaç yapı ruhsatı verdik? Türlerine göre ayır." },
  { id: "a1", from: "assistant", content: answer, tool: "done" },
];

const suggestions = [
  "Geciken başvurular hangileri?",
  "Bu ayı geçen yılla karşılaştır",
  "Rapor taslağı hazırla",
];

function ChatDemo() {
  const [messages, setMessages] = useState<Message[]>(firstExchange);
  const [feedback, setFeedback] = useState<Record<string, ChatFeedback>>({});
  const timer = useRef<number | undefined>(undefined);
  const busy = messages.some((m) => m.streaming);

  useEffect(() => () => window.clearInterval(timer.current), []);

  const update = (id: string, patch: Partial<Message>) =>
    setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const ask = (text: string) => {
    const id = `a${Date.now()}`;
    setMessages((all) => [
      ...all,
      { id: `u${Date.now()}`, from: "user", content: text },
      { id, from: "assistant", content: "", streaming: true, thinking: true, tool: "running" },
    ]);
    let at = 0;
    let tick = 0;
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      tick++;
      if (tick === 20) update(id, { thinking: false, tool: "done" });
      if (tick < 24) return;
      at = Math.min(streamed.length, at + 6);
      update(id, { content: streamed.slice(0, at) });
      if (at >= streamed.length) {
        window.clearInterval(timer.current);
        update(id, { streaming: false });
      }
    }, 40);
  };

  const stop = () => {
    window.clearInterval(timer.current);
    setMessages((all) =>
      all.map((m) =>
        m.streaming
          ? { ...m, streaming: false, thinking: false, tool: m.tool === "running" ? undefined : m.tool }
          : m,
      ),
    );
  };

  return (
    <div className="flex h-[38rem] w-full flex-col overflow-hidden rounded-lg border bg-(--surface-page) max-sm:h-[34rem]">
      <ChatThread className="flex-1">
        {messages.map((m) =>
          m.from === "user" ? (
            <ChatMessage key={m.id} from="user" content={m.content} />
          ) : (
            <ChatMessage
              key={m.id}
              from="assistant"
              name="Kent Asistanı"
              content={m.content}
              streaming={m.streaming}
              error={m.error}
              renderLink={citationLinks(sources)}
              steps={
                m.tool ? (
                  <>
                    <Reasoning streaming={m.thinking} durationSeconds={m.thinking ? undefined : 6}>
                      Ruhsat kayıtlarını yıl ve türe göre gruplayıp yasal süreyi yönetmelikten doğrulayacağım.
                    </Reasoning>
                    <ToolCall
                      name="Ruhsat kayıtlarında arama"
                      description="yıl = 2025"
                      icon={DatabaseIcon}
                      status={m.tool}
                      durationMs={1240}
                      input={{ yil: 2025, gruplama: "tur" }}
                    />
                  </>
                ) : undefined
              }
              actions={
                <div className="grid gap-2">
                  <SourceList sources={sources} />
                  <ChatMessageActions
                    copyValue={m.content}
                    onRegenerate={() => {}}
                    feedback={feedback[m.id] ?? null}
                    onFeedbackChange={(f) => setFeedback((all) => ({ ...all, [m.id]: f }))}
                  />
                </div>
              }
            />
          ),
        )}
      </ChatThread>
      <div className="grid gap-2 border-t bg-card px-3 pt-3 pb-2 md:px-4">
        {!busy ? (
          <PromptSuggestions suggestions={suggestions} onSelect={(s) => ask(s.prompt ?? s.label)} />
        ) : null}
        <PromptInput
          onSubmit={ask}
          onStop={stop}
          streaming={busy}
          tools={
            <Button type="button" variant="ghost" size="icon" aria-label="Dosya ekle">
              <PaperclipIcon aria-hidden />
            </Button>
          }
        />
        <AiDisclosure variant="note" />
      </div>
    </div>
  );
}

function AssistantTurnDemo() {
  const [thinking, setThinking] = useState(false);
  return (
    <div className="grid w-full max-w-3xl gap-3">
      <Reasoning streaming={thinking} durationSeconds={thinking ? undefined : 8}>
        Kullanıcı 2025 yılı yapı ruhsatı sayısını tür kırılımıyla istiyor. Faaliyet raporunda toplam var, tür
        dağılımı için ruhsat kayıtlarını yıl ve türe göre gruplamam gerekiyor. Yasal süreyi de yönetmelikten
        doğrulayacağım.
      </Reasoning>
      <ToolCall
        name="Ruhsat kayıtlarında arama"
        description="yıl = 2025, gruplama = tür"
        icon={DatabaseIcon}
        status={thinking ? "running" : "done"}
        durationMs={1240}
        input={{ yil: 2025, mahalle: "tümü", gruplama: "tur" }}
        output={[
          { tur: "Yeni yapı", adet: 842 },
          { tur: "İlave ve tadilat", adet: 311 },
          { tur: "Yenileme", adet: 131 },
        ]}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="justify-self-start"
        onClick={() => setThinking((t) => !t)}
      >
        {thinking ? "Düşünmeyi bitir" : "Yeniden düşündür"}
      </Button>
    </div>
  );
}

function ToolStatusesDemo() {
  const [approval, setApproval] = useState<ToolCallStatus>("approval");
  return (
    <div className="grid w-full max-w-3xl gap-2">
      <ToolCall
        name="Mevzuatta arama"
        description="yapı ruhsatı süresi"
        icon={FileSearchIcon}
        status="pending"
      />
      <ToolCall
        name="Adres doğrulama"
        description="Görükle Mah. 3. Cad. No: 12"
        icon={MapPinnedIcon}
        status="running"
      />
      <ToolCall
        name="Randevu oluştur"
        description="Vatandaş masası · 12 Ara 10:30"
        icon={CalendarClockIcon}
        status={approval}
        input={{ masa: "Vatandaş masası", tarih: "2026-12-12T10:30", tckn: "•••••••••42" }}
        onApprove={() => setApproval("done")}
        onReject={() => setApproval("rejected")}
      />
      <ToolCall
        name="Borç sorgulama"
        description="emlak vergisi"
        icon={ReceiptTextIcon}
        status="error"
        input={{ sicil: "184 223" }}
        error="Gelir sistemi yanıt vermedi (zaman aşımı). Birkaç dakika sonra yeniden deneyin."
      />
      {approval !== "approval" ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-self-start"
          onClick={() => setApproval("approval")}
        >
          Onay adımını yeniden göster
        </Button>
      ) : null}
    </div>
  );
}

function PromptInputDemo() {
  const [files, setFiles] = useState(["imar-plani-notlari.pdf", "ruhsat-listesi.xlsx"]);
  const [last, setLast] = useState<string | null>(null);
  return (
    <div className="grid w-full max-w-3xl gap-4">
      <PromptInput
        placeholder="Belgeler hakkında soru sorun…"
        onSubmit={setLast}
        attachments={
          files.length
            ? files.map((name) => (
                <PromptAttachment
                  key={name}
                  name={name}
                  meta={name.endsWith(".pdf") ? "PDF · 1,2 MB" : "Tablo · 84 KB"}
                  onRemove={() => setFiles((all) => all.filter((f) => f !== name))}
                />
              ))
            : null
        }
        tools={
          <Button type="button" variant="ghost" size="icon" aria-label="Dosya ekle">
            <PaperclipIcon aria-hidden />
          </Button>
        }
      />
      {last ? <p className="text-muted-foreground text-sm">Gönderildi: “{last}”</p> : null}
      <PromptInput defaultValue="Yanıt yazılıyor…" streaming onStop={() => {}} onSubmit={() => {}} />
      <PromptInput disabled placeholder="Asistan bu ekranda kapalı" onSubmit={() => {}} />
    </div>
  );
}

function SuggestionsDemo() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="grid w-full max-w-3xl gap-5">
      <PromptSuggestions
        variant="cards"
        onSelect={(s) => setPicked(s.label)}
        suggestions={[
          {
            label: "Geciken ruhsat başvuruları",
            description: "Yasal süreyi aşan başvuruları mahalleye göre listele",
            icon: CalendarClockIcon,
          },
          {
            label: "Meclis kararı özeti",
            description: "Yüklenen kararın kısa özetini ve oylama sonucunu çıkar",
            icon: LandmarkIcon,
          },
          {
            label: "Vatandaş yanıtı taslağı",
            description: "CİMER başvurusuna resmî bir yanıt taslağı yaz",
            icon: SendIcon,
          },
          {
            label: "Mevzuat sorusu",
            description: "İmar yönetmeliğinde bir maddeyi açıkla",
            icon: FileSearchIcon,
          },
        ]}
      />
      <PromptSuggestions suggestions={suggestions} onSelect={(s) => setPicked(s.label)} />
      {picked ? <p className="text-muted-foreground text-sm">Seçilen: {picked}</p> : null}
    </div>
  );
}

function SourcesDemo() {
  return (
    <div className="grid w-full max-w-3xl gap-3">
      <p className="text-md leading-7 md:text-sm md:leading-6">
        Yapı ruhsatı başvurusu otuz gün içinde sonuçlandırılır
        <Citation index={1} source={sources[0] as ChatSource} />. Geçen yıl 1.284 ruhsat verildi
        <Citation index={2} source={sources[1] as ChatSource} />.
      </p>
      <SourceList sources={sources} defaultOpen />
    </div>
  );
}

function MessageStatesDemo() {
  const [failed, setFailed] = useState(true);
  return (
    <div className="grid w-full max-w-3xl gap-6">
      <ChatMessage
        from="user"
        content={"Görükle'deki geciken başvuruları\nsahiplerine göre sırala."}
        time={new Date(2026, 11, 9, 14, 32)}
      />
      <ChatMessage from="assistant" name="Kent Asistanı" streaming />
      <ChatMessage
        from="assistant"
        name="Kent Asistanı"
        content={
          failed
            ? "Görükle'de 12 başvuru yasal süreyi aştı. Sahiplerine göre"
            : "Görükle'de 12 başvuru yasal süreyi aştı."
        }
        error={failed ? "Yanıt yarıda kesildi: bağlantı koptu." : undefined}
        onRetry={() => setFailed(false)}
      />
    </div>
  );
}

function DisclosureDemo() {
  return (
    <div className="grid w-full max-w-3xl gap-4">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-sm text-strong">Yanıt taslağı</span>
          <AiDisclosure />
        </div>
        <Textarea
          aria-label="Yanıt taslağı"
          defaultValue="Sayın başvuru sahibi, 3 Aralık tarihli başvurunuz incelenmiş olup sokak aydınlatmasının onarımı 10 Aralık'a kadar tamamlanacaktır."
          minRows={3}
        />
      </div>
      <AiDisclosure variant="note" />
    </div>
  );
}

export function AiChatPage() {
  return (
    <Page
      title="Sohbet"
      description="Asistan ekranının iskeleti: konuşma akışı, mesajlar, komut kutusu ve önerilen sorular."
    >
      <Demo
        title="Asistan sohbeti"
        description="Konuşma en yeni mesajı izler; yukarı kaydırınca bırakır ve en alta dönme düğmesi çıkar. Bir öneri seçin ya da yazın: yanıt akış hâlinde gelir, Durdur ile kesilir. Telefonda Enter yeni satır açar, düğme gönderir."
        code={`<div className="flex h-[38rem] flex-col">
  <ChatThread className="flex-1">
    <ChatMessage from="user" content="2025'te kaç yapı ruhsatı verdik?" />
    <ChatMessage
      from="assistant"
      name="Kent Asistanı"
      content={answer}          // "… verildi [2](#kaynak-2)."
      streaming={streaming}
      renderLink={citationLinks(sources)}
      actions={
        <>
          <SourceList sources={sources} />
          <ChatMessageActions copyValue={answer} onRegenerate={regenerate} feedback={feedback} onFeedbackChange={setFeedback} />
        </>
      }
    />
  </ChatThread>
  <PromptSuggestions suggestions={suggestions} onSelect={(s) => ask(s.label)} />
  <PromptInput onSubmit={ask} onStop={stop} streaming={streaming} tools={…} />
  <AiDisclosure variant="note" />
</div>`}
      >
        <ChatDemo />
      </Demo>

      <Demo
        title="Mesaj durumları"
        description="Kullanıcının mesajı sağda balon, asistanınki tam genişlikte. Yanıt başlamadan üç nokta, yarıda kalırsa ne olduğu ve Yeniden dene. Ekran okuyucu her mesajdan önce kimin yazdığını okur; yanıt akarken mesaj meşgul işaretlidir."
        code={`<ChatMessage from="user" content={text} time={sentAt} />
<ChatMessage from="assistant" name="Kent Asistanı" streaming />
<ChatMessage from="assistant" content={partial} error="Yanıt yarıda kesildi: bağlantı koptu." onRetry={retry} />`}
      >
        <MessageStatesDemo />
      </Demo>

      <Demo
        title="Komut kutusu"
        description="Metinle büyür, sekiz satırdan sonra kayar. Ekler üstte, araçlar altta; yanıt gelirken gönder düğmesi durdur olur. Telefonda yazı 16 piksel, düğmeler 40 piksel."
        code={`<PromptInput
  onSubmit={send}
  attachments={files.map((f) => <PromptAttachment key={f.name} name={f.name} meta="PDF · 1,2 MB" onRemove={…} />)}
  tools={<Button variant="ghost" size="icon" aria-label="Dosya ekle"><PaperclipIcon /></Button>}
/>
<PromptInput streaming onStop={stop} onSubmit={send} />
<PromptInput disabled placeholder="Asistan bu ekranda kapalı" onSubmit={send} />`}
      >
        <PromptInputDemo />
      </Demo>

      <Demo
        title="Önerilen sorular"
        description="Boş sohbette kartlar (telefonda tek, geniş ekranda iki sütun), komut kutusunun üstünde çipler (telefonda tek satır kayar)."
        code={`<PromptSuggestions variant="cards" suggestions={[{ label: "Geciken ruhsat başvuruları", description: "…", icon: CalendarClockIcon }, …]} onSelect={ask} />
<PromptSuggestions suggestions={["Geciken başvurular hangileri?", …]} onSelect={ask} />`}
      >
        <SuggestionsDemo />
      </Demo>
    </Page>
  );
}

export function AiStepsPage() {
  return (
    <Page
      title="Düşünme ve araçlar"
      description="Yanıtın arkasındaki adımlar: düşünme, asistanın çağırdığı araçlar ve kullanıcı onayı isteyen işlemler."
    >
      <Demo
        title="Düşünme ve araç çağrısı"
        description="Düşünme adımları düşünürken açık, bitince tek satıra katlanır. Araç çağrısının girdisi ve çıktısı başlığın altında katlıdır; dokununca açılır."
        code={`<Reasoning streaming={thinking} durationSeconds={8}>{reasoningText}</Reasoning>
<ToolCall
  name="Ruhsat kayıtlarında arama"
  description="yıl = 2025, gruplama = tür"
  icon={DatabaseIcon}
  status={thinking ? "running" : "done"}
  durationMs={1240}
  input={{ yil: 2025, gruplama: "tur" }}
  output={rows}
/>`}
      >
        <AssistantTurnDemo />
      </Demo>

      <Demo
        title="Araç durumları ve onay"
        description="Sırada, çalışıyor, onay bekliyor, tamamlandı, başarısız ve reddedildi. Vatandaş adına işlem yapan araçlar önce onay ister; telefonda düğmeler yan yana tam genişliktedir."
        code={`<ToolCall
  name="Randevu oluştur"
  description="Vatandaş masası · 12 Ara 10:30"
  status="approval"
  input={…}
  onApprove={approve}
  onReject={reject}
/>
<ToolCall name="Borç sorgulama" status="error" error="Gelir sistemi yanıt vermedi…" />`}
      >
        <ToolStatusesDemo />
      </Demo>
    </Page>
  );
}

export function AiSourcesPage() {
  return (
    <Page
      title="Kaynaklar ve bildirim"
      description="Yanıtın neye dayandığı ve yapay zekânın yazdığının söylenmesi: kaynak listesi, metindeki atıflar, YZ bildirimi."
    >
      <Demo
        title="Kaynaklar ve atıflar"
        description="Metindeki numara kaynağa bağlantıdır; adı hangi kaynak olduğunu söyler. Yanıtta Markdown bağlantısı [1](#kaynak-1) olarak yazılır, citationLinks numaraya çevirir."
        code={`<p>… sonuçlandırılır<Citation index=1source={sources[0]} />.</p>
<SourceList sources=sourcesdefaultOpen />

<ChatMessage from="assistant" content={answer} renderLink={citationLinks(sources)} />`}
      >
        <SourcesDemo />
      </Demo>

      <Demo
        title="Yapay zekâ bildirimi"
        description="Yapay zekânın yazdığı metnin yanında rozet, sohbetin altında hatırlatma. Vatandaşın ya da personelin metni kurumun sözü sanabileceği her yerde gösterin."
        code={`<AiDisclosure />
<AiDisclosure variant="note" />`}
      >
        <DisclosureDemo />
      </Demo>
    </Page>
  );
}
