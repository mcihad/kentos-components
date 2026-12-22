import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import { type KitSay, sayTurkish, useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

/** Copies a text and says so; a component passes `say` for the words of its language. */
export async function copyText(text: string, done?: string, say: KitSay = sayTurkish) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done ?? say("Kopyalandı"));
    return true;
  } catch {
    toast.error(say("Panoya kopyalanamadı. Metni seçip elle kopyalayın."));
    return false;
  }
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

/** A secret or snippet shown once, with a copy button. */
export function SecretValue({
  value,
  wrap = false,
  className,
}: {
  value: string;
  /** Breaks a long value over lines instead of cutting it, so that all of it can be read and checked. */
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
        className={cn("min-w-0 flex-1 text-sm", wrap ? "whitespace-pre-wrap break-all py-1" : "truncate")}
      >
        {value}
      </code>
      <CopyButton value={value} />
    </div>
  );
}
