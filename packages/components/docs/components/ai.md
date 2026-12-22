# AI assistant

Screens where people talk to a model: messages, answers that stream in,
thinking steps, tool calls, sources and the prompt box. Showcase: the
"Yapay zekâ" menu branch (Sohbet, Düşünme ve araçlar, Kaynaklar ve
bildirim). The kit draws; the app calls the model and keeps the
messages (no SDK, no fetching here).

A chat is a flex column with a height: `ChatThread` (`flex-1`) holds the
`ChatMessage`s, and `PromptSuggestions`, `PromptInput` and
`AiDisclosure variant="note"` sit under it.

```tsx
<div className="flex h-[38rem] flex-col">
  <ChatThread className="flex-1">
    {messages.map((m) => (
      <ChatMessage key={m.id} from={m.from} content={m.text} streaming={m.streaming} />
    ))}
  </ChatThread>
  <PromptInput onSubmit={ask} onStop={stop} streaming={streaming} />
  <AiDisclosure variant="note" />
</div>;
```

## `common/chat-thread` — `ChatThread`

The scrolling column of a chat (`role="log"`). It follows the newest
message while an answer streams, lets go when the reader scrolls up, and
shows a round "En son mesaja git" button until they are back at the end.
Focusable only while it scrolls.

| Prop               | Type     | Notes                                    |
| ------------------ | -------- | ---------------------------------------- |
| `label`            | `string` | accessible name, "Konuşma"               |
| `jumpLabel`        | `string` | "En son mesaja git"                      |
| `contentClassName` | `string` | inner column (default `max-w-3xl gap-6`) |

Rules: give it a height (`flex-1` in a sized flex column with `min-h-0`, or
`h-*`); without one it never scrolls and nothing follows.

## `common/chat-message` — `ChatMessage`, `ChatMessageActions`, types `ChatMessageFrom`, `ChatFeedback`

`ChatMessage` is one message: the user's text in a bubble at the end side
(plain text, line breaks kept), the assistant's answer as compact
`Markdown` across the width with a sparkle avatar from `md`. While
`streaming`, half-written Markdown is closed for the moment
(`closeStreamingMarkdown`), a caret follows the text, an empty answer shows
three pulsing dots and the message is `aria-busy`. Screen readers hear who
wrote each message ("Siz:", "Asistan:" or `name`).

| Prop               | Type / values                        | Notes                                                           |
| ------------------ | ------------------------------------ | --------------------------------------------------------------- |
| `from`             | `ChatMessageFrom`: `user\|assistant` | required                                                        |
| `content`          | `string`                             | plain (user) or Markdown (assistant); `children` wins           |
| `streaming`        | `boolean`                            | the answer is still arriving                                    |
| `name`, `time`     | `string`, `Date`                     | shown above an answer / under a bubble                          |
| `steps`            | `ReactNode`                          | above the answer: `Reasoning`, `ToolCall`s                      |
| `actions`          | `ReactNode`                          | under the answer, hidden while streaming                        |
| `error`, `onRetry` | `ReactNode`, `() => void`            | why it stopped, with "Yeniden dene"                             |
| `renderLink`       | `Markdown`'s                         | `citationLinks(sources)` turns `[1](#kaynak-1)` to a `Citation` |
| `avatar`           | `ReactNode`                          | assistant picture (from `md`)                                   |

`ChatMessageActions` is the row under an answer: copy (`copyValue`),
regenerate (`onRegenerate`), thumbs up/down (`feedback`: `ChatFeedback` =
`"up" | "down" | null`, `onFeedbackChange`; pressing the chosen one again
clears it). Buttons are always visible (no hover reveal) and touch sized;
pass only what you handle; `children` adds more.

```tsx
<ChatMessage
  from="assistant"
  name="Kent Asistanı"
  content={answer}
  streaming={streaming}
  steps={
    <Reasoning streaming={thinking} durationSeconds={8}>
      {thoughts}
    </Reasoning>
  }
  renderLink={citationLinks(sources)}
  actions={<ChatMessageActions copyValue={answer} feedback={feedback} onFeedbackChange={setFeedback} />}
/>;
```

## `common/prompt-input` — `PromptInput`, `PromptAttachment`

The box the user writes in: a field that grows to `maxRows` (8) and then
scrolls, `attachments` above it, `tools` and the send button under it.
While `streaming` the send button becomes "Yanıtı durdur" (with `onStop`).
Enter sends on a keyboard, Shift+Enter is a new line; on touch screens
Enter is a new line and the button sends. Typing in an IME never sends.

| Prop                                     | Type                    | Notes                                           |
| ---------------------------------------- | ----------------------- | ----------------------------------------------- |
| `onSubmit`                               | `(text) => void`        | trimmed text; an uncontrolled field then clears |
| `value`, `defaultValue`, `onValueChange` | `string`                | controlled or not                               |
| `streaming`, `onStop`                    | `boolean`, `() => void` | stop button instead of send                     |
| `attachments`, `tools`                   | `ReactNode`             | `PromptAttachment`s; ghost icon buttons         |
| `label`                                  | `string`                | the field's accessible name, "Mesaj"            |

`PromptAttachment` is a file or quote chip: `name`, `meta` ("PDF · 1,2 MB"),
`icon`, `onRemove` (× with a 40px hit area on touch, named "Kaldır: name").

## `common/prompt-suggestions` — `PromptSuggestions`, type `PromptSuggestion`

Prompts to start from. `variant="chips"` (default) is one scrolling row on
phones and wraps from `md`, for under the input; `variant="cards"` is a
grid (two side by side where each has 15rem) for an empty chat. `suggestions` takes
strings or `PromptSuggestion` (`label`, `description`, `icon`, `prompt` to
send instead of the label); `onSelect` receives the suggestion.

## `common/reasoning` — `Reasoning`

The model's thinking steps folded under one line. With `streaming` it opens
and the line pulses ("Düşünüyor…"); when streaming ends it folds and says
how long it took (`durationSeconds` → "8 sn düşündü", else
"Düşünme adımları"). `open` / `defaultOpen` / `onOpenChange` as Radix
`Collapsible`; `thinkingLabel`, `doneLabel` override the line. Text keeps
its line breaks.

## `common/tool-call` — `ToolCall`, types `ToolCallStatus`, `ToolCallLabels`

A tool the assistant called: name, short `description`, status badge
(`ToolCallStatus`: `pending` "Sırada", `running` "Çalışıyor", `approval`
"Onay bekliyor", `done` "Tamamlandı", `error` "Başarısız", `rejected`
"Reddedildi") and `durationMs`; `input` / `output` (text, or any value
drawn with `JsonViewer`) and `error` fold under the line. Only a failed
call starts open.

With `status="approval"` a warning band asks the user to allow it, with
`onReject` "Reddet" and `onApprove` "Onayla" (side by side, full width on
phones). `labels` (`ToolCallLabels`, partial) renames any text.

```tsx
<ToolCall
  name="Randevu oluştur"
  description="Vatandaş masası · 12 Ara 10:30"
  status="approval"
  input={{ masa: "Vatandaş masası", tarih: "2026-12-12T10:30" }}
  onApprove={approve}
  onReject={reject}
/>;
```

Rules: name tools as the user would ("Ruhsat kayıtlarında arama", not
`search_permits`); any call that acts for a citizen or changes a record
asks for approval first.

## `common/sources` — `SourceList`, `Citation`, `citationLinks`, `sourceHost`, type `ChatSource`

`ChatSource` is `{ id, title, href?, snippet?, meta? }`. `SourceList` folds
the sources under "Kaynaklar · 3" (open with `defaultOpen`): numbered cards
with title, `meta` or the site, and the passage used, linking to `href`
(other sites open in a new tab), two side by side where each has 15rem. `Citation` is the small number in the text
(`index` from 1, `source`): a link when the source has an address, named
"Kaynak 2: title" for screen readers, with a 40px hit area on touch.

`citationLinks(sources, prefix = "#kaynak-")` returns a `renderLink` for
`Markdown` / `ChatMessage` that draws `[2](#kaynak-2)` as `Citation 2`;
ask the model to cite that way. `sourceHost(href)` gives "mevzuat.gov.tr".

## `common/ai-disclosure` — `AiDisclosure`

Says that content was written by AI. `variant="badge"` (default) is a brand
badge "Yapay zekâ ile üretildi" beside a generated text or field;
`variant="note"` is the line under a chat's input: "Yapay zekâ hata
yapabilir. Önemli bilgileri doğrulayın." `label` replaces the text.

Rules: show it wherever a citizen or clerk could take the text as the
institution's own (drafted replies, summaries, filled fields).

## `lib/markdown-stream` — `closeStreamingMarkdown`, `openFence`

`closeStreamingMarkdown(text)` closes what a streamed answer has opened but
not finished: a code fence, a code span, `**bold**`; a link whose address
is still arriving shows as its text. Complete text comes back unchanged.
`ChatMessage` applies it while `streaming`. `openFence(text)` returns the
fence still open ("```") or `null`.

## `lib/use-stick-to-bottom` — `useStickToBottom`, `isAtBottom`

`useStickToBottom()` returns `{ ref, atBottom, scrollToBottom }` for a
scroll box that should stay at its end while content grows and let go when
the reader scrolls up (what `ChatThread` uses). `isAtBottom(el, threshold =
48)` is the test it applies.
