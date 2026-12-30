import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { writeClipboard } from "../lib/clipboard";
import { cn } from "../lib/utils";
import { type KitSay, sayTurkish, useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

/** Copies a text and says so; a component passes `say` for the words of its language. */
export async function copyText(text: string, done?: string, say: KitSay = sayTurkish) {
  const isCopied = await writeClipboard(text);
  if (isCopied) toast.success(done ?? say("Kopyalandı"));
  else toast.error(say("Panoya kopyalanamadı. Metni seçip elle kopyalayın."));
  return isCopied;
}

/** Icon button that copies a value and confirms with a check mark. */
export function CopyButton({
  value,
  label: ownLabel,
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const say = useKitWords();
  const label = ownLabel ?? say("Kopyala");
  const [copied, setCopied] = useState(false);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("touch-area relative size-9 text-muted-foreground md:size-7", className)}
          aria-label={label}
          onClick={async () => {
            if (await copyText(value, undefined, say)) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }
          }}
        >
          {copied ? <CheckIcon className="size-3.5 text-brand-ink" /> : <CopyIcon className="size-3.5" />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Where a browser ends a line inside a word: behind these signs, and behind any sign before a bracket. What follows the
 * last sign of a text is not known here, so that one counts too.
 */
const joints = /([-/?!|}]|[!-/:-@[-`{-~](?=[([{<]|$))/;

/**
 * The letters of a command, a path or a key in a text that wraps: a line ends at a space, and inside a word only where
 * that word alone is longer than a line. The element around it has `whitespace-pre-wrap wrap-anywhere`. With these
 * alone a line still ends behind a hyphen, and "--" there with "force" on the next one is read, and typed, as two words.
 * CSS draws a word joiner at such a place, which nobody sees, hears or copies.
 */
export function WholeWords({ text }: { text: string }) {
  return (
    <>
      {text.split(joints).map((part, i) =>
        i % 2 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: a piece of a text has no name but its place.
          <span key={i} className="after:content-['\2060'/'']">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** A secret or snippet shown once, with a copy button. */
export function SecretValue({
  value,
  copyLabel,
  wrap = false,
  className,
}: {
  value: string;
  /** What the button copies, "Adresi kopyala", where another one near it says "Kopyala" too. */
  copyLabel?: string;
  /**
   * Breaks a long value over lines instead of cutting it, so that all of it can be read and checked. A command breaks at
   * its spaces.
   */
  wrap?: boolean;
  className?: string;
}) {
  return (
    <div
      data-slot="secret-value"
      // min-w-0: in a grid or flex parent it narrows to the space it has, so a long value is cut or wrapped
      // inside the box instead of widening the parent.
      className={cn("flex min-w-0 items-center gap-1 rounded-md border bg-sunken py-1 pr-1 pl-3", className)}
    >
      <code
        data-slot="secret-value-text"
        className={cn("min-w-0 flex-1 text-sm", wrap ? "wrap-anywhere whitespace-pre-wrap py-1" : "truncate")}
      >
        {wrap ? <WholeWords text={value} /> : value}
      </code>
      <CopyButton value={value} label={copyLabel} />
    </div>
  );
}
