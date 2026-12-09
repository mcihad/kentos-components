import type { AddressOption } from "@kentos/components/common/address-picker";
import type { AddressNames, AddressValue } from "@kentos/components/lib/address";

/*
 * A few real il, ilçe and mahalle names for the address demos. The kit ships no
 * address data; an application gets its own from its API.
 */

export const iller: AddressOption[] = [
  { id: "16", name: "Bursa", keywords: ["16"] },
  { id: "34", name: "İstanbul", keywords: ["34"] },
  { id: "06", name: "Ankara", keywords: ["06"] },
  { id: "35", name: "İzmir", keywords: ["35"] },
];

const ilceler: Record<string, AddressOption[]> = {
  "16": [
    { id: "nilufer", name: "Nilüfer" },
    { id: "osmangazi", name: "Osmangazi" },
    { id: "yildirim", name: "Yıldırım" },
    { id: "mudanya", name: "Mudanya" },
  ],
  "34": [
    { id: "kadikoy", name: "Kadıköy" },
    { id: "besiktas", name: "Beşiktaş" },
    { id: "uskudar", name: "Üsküdar" },
    { id: "atasehir", name: "Ataşehir" },
  ],
  "06": [
    { id: "cankaya", name: "Çankaya" },
    { id: "kecioren", name: "Keçiören" },
    { id: "yenimahalle", name: "Yenimahalle" },
  ],
  "35": [
    { id: "karsiyaka", name: "Karşıyaka" },
    { id: "bornova", name: "Bornova" },
    { id: "konak", name: "Konak" },
  ],
};

const mahalleler: Record<string, AddressOption[]> = {
  nilufer: [
    { id: "nilufer-ataturk", name: "Atatürk" },
    { id: "nilufer-gorukle", name: "Görükle" },
    { id: "nilufer-ozluce", name: "Özlüce" },
    { id: "nilufer-fethiye", name: "Fethiye" },
    { id: "nilufer-ihsaniye", name: "İhsaniye" },
  ],
  osmangazi: [
    { id: "osmangazi-hamitler", name: "Hamitler" },
    { id: "osmangazi-soganli", name: "Soğanlı" },
    { id: "osmangazi-cekirge", name: "Çekirge" },
  ],
  yildirim: [
    { id: "yildirim-emirsultan", name: "Emirsultan" },
    { id: "yildirim-mimarsinan", name: "Mimar Sinan" },
  ],
  mudanya: [
    { id: "mudanya-halitpasa", name: "Halitpaşa" },
    { id: "mudanya-guzelyali", name: "Güzelyalı" },
  ],
  kadikoy: [
    { id: "kadikoy-caferaga", name: "Caferağa" },
    { id: "kadikoy-moda", name: "Moda" },
    { id: "kadikoy-fenerbahce", name: "Fenerbahçe" },
    { id: "kadikoy-goztepe", name: "Göztepe" },
  ],
  besiktas: [
    { id: "besiktas-levent", name: "Levent" },
    { id: "besiktas-bebek", name: "Bebek" },
    { id: "besiktas-ortakoy", name: "Ortaköy" },
  ],
  uskudar: [
    { id: "uskudar-acibadem", name: "Acıbadem" },
    { id: "uskudar-cengelkoy", name: "Çengelköy" },
  ],
  atasehir: [
    { id: "atasehir-kayisdagi", name: "Kayışdağı" },
    { id: "atasehir-barbaros", name: "Barbaros" },
  ],
  cankaya: [
    { id: "cankaya-kizilay", name: "Kızılay" },
    { id: "cankaya-cayyolu", name: "Çayyolu" },
    { id: "cankaya-ayranci", name: "Ayrancı" },
    { id: "cankaya-bahcelievler", name: "Bahçelievler" },
  ],
  kecioren: [
    { id: "kecioren-etlik", name: "Etlik" },
    { id: "kecioren-aktepe", name: "Aktepe" },
  ],
  yenimahalle: [
    { id: "yenimahalle-batikent", name: "Batıkent" },
    { id: "yenimahalle-demetevler", name: "Demetevler" },
  ],
  karsiyaka: [
    { id: "karsiyaka-bostanli", name: "Bostanlı" },
    { id: "karsiyaka-mavisehir", name: "Mavişehir" },
  ],
  bornova: [
    { id: "bornova-erzene", name: "Erzene" },
    { id: "bornova-kazimdirik", name: "Kazımdirik" },
  ],
  konak: [
    { id: "konak-alsancak", name: "Alsancak" },
    { id: "konak-kemeralti", name: "Kemeraltı" },
  ],
};

/** The ilçeler of an il (an array, as an application that already has them passes it). */
export const ilcelerOf = (ilId: string | null): AddressOption[] => (ilId ? (ilceler[ilId] ?? []) : []);

/** The mahalleler of an ilçe. */
export const mahallelerOf = (ilceId: string | null): AddressOption[] =>
  ilceId ? (mahalleler[ilceId] ?? []) : [];

/** The names behind the ids of an address, for `formatAddress` before the picker has reported any. */
export function namesOf(value: AddressValue): AddressNames {
  const find = (options: AddressOption[], id: string | null) =>
    options.find((o) => o.id === id)?.name ?? null;
  return {
    il: find(iller, value.il),
    ilce: find(ilcelerOf(value.il), value.ilce),
    mahalle: find(mahallelerOf(value.ilce), value.mahalle),
  };
}

export const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
