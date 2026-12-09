import { SparklesIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "../lib/utils";
import { Badge } from "../ui/badge";

/**
 * Says that content was written by AI: a `badge` beside a generated text or
 * field, or a `note` under a chat's input ("Yapay zekâ hata yapabilir…").
 * Public services show it wherever a citizen or clerk may take the text as
 * the institution's own.
 */
export function AiDisclosure({
  variant = "badge",
  label,
  className,
  ...props
}: Omit<ComponentProps<"p">, "children"> & {
  variant?: "badge" | "note";
  /** The text; defaults to "Yapay zekâ ile üretildi" (badge) or the reminder to check (note). */
  label?: string;
}) {
  if (variant === "badge") {
    return (
      <Badge
        data-slot="ai-disclosure"
        data-variant="badge"
        variant="brand"
        icon={SparklesIcon}
        className={className}
      >
        {label ?? "Yapay zekâ ile üretildi"}
      </Badge>
    );
  }
  return (
    <p
      data-slot="ai-disclosure"
      data-variant="note"
      className={cn("text-balance text-center text-muted-foreground text-xs", className)}
      {...props}
    >
      {/* Inline, so it stays beside the first word when the line wraps. */}
      <SparklesIcon aria-hidden className="me-1.5 inline size-3.5 align-[-0.2em]" />
      <span>{label ?? "Yapay zekâ hata yapabilir. Önemli bilgileri doğrulayın."}</span>
    </p>
  );
}
