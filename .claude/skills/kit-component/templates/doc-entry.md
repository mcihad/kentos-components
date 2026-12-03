## `common/example` — `Example`, type `ExampleTone`

One sentence: what it is and when to use it (and what to use instead when
it does not fit).

| Prop                     | Type / values                | Notes             |
| ------------------------ | ---------------------------- | ----------------- |
| `title`                  | `string`                     | required          |
| `tone`                   | `neutral \| info \| warning` | default `neutral` |
| `value`, `onValueChange` | `string`, `(v) => void`      | controlled        |
| `clearLabel`             | `string`                     | "Temizle"         |

```tsx
<Example icon={InfoIcon} title="Başlık" tone="info" />;
```

Phones: how it adapts below `md` (if it differs). Rules: the misuse to avoid.
