import { createContext, useCallback, useContext } from "react";

/*
 * What components say by themselves, such as "Kapat" or "Renk tonu", in another
 * language. A component asks with the Turkish words it would say; an application
 * that is read in another language gives the others once, around everything:
 *
 *   <KitWords value={isEnglish ? english : null}>…</KitWords>
 *
 * What an application passes to a component comes before them.
 */

/** Words of another language, by the Turkish ones; `{0}` is what the component fills in. The comma of a number is one as well. */
export type KitDictionary = Readonly<Record<string, string>>;

const Dictionary = createContext<KitDictionary | null>(null);
export const KitWords = Dictionary.Provider;

/** Says something, with what is filled in. */
export type KitSay = (turkish: string, ...filled: readonly (string | number)[]) => string;

/** As it is written, where there is no application to ask, such as in a check of a file. */
export const sayTurkish: KitSay = (turkish, ...filled) =>
  turkish.replace(/\{(\d)\}/g, (_, at) => String(filled[Number(at)] ?? ""));

/** Says a component's own words in the language of the application. */
export function useKitWords(): KitSay {
  const words = useContext(Dictionary);
  return useCallback<KitSay>(
    (turkish, ...filled) => sayTurkish(words?.[turkish] ?? turkish, ...filled),
    [words],
  );
}
