// Template for a showcase demo block, inside a page's <Page> in
// apps/showcase/src/pages/<area>.tsx. Visible text is Turkish; `code` is the
// JSX a reader copies (same props as the live example).
import { Example } from "@kentos/components/common/example";
import { InfoIcon } from "lucide-react";
import { useState } from "react";
import { Demo } from "../demo";

export function ExampleDemo() {
  const [value, setValue] = useState("Nilüfer");
  return (
    <Demo
      title="Örnek"
      description="Ne işe yaradığı ve ne zaman kullanılacağı. Telefonda alt alta dizilir."
      className="grid w-full gap-3"
      code={`<Example icon={InfoIcon} title="Başlık" tone="info" value={value} onValueChange={setValue} />`}
    >
      <Example icon={InfoIcon} title="Başlık" tone="info" value={value} onValueChange={setValue} />
    </Demo>
  );
}
