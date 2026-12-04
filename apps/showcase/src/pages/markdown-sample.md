# Ecrimisil tahsilat kılavuzu

Taşınmazın izinsiz kullanımı için hesaplanan **ecrimisil** bedelinin tespitten
tahsilata kadar nasıl izleneceğini anlatır. Sorularınız için
[Emlak ve İstimlak Müdürlüğü](https://www.bursa.bel.tr) ile görüşün ya da
[itiraz süresi](#itiraz-süreci) bölümüne bakın.

> [!NOTE]
> Bu belge örnektir; tutarlar ve süreler gerçek bir işlem için kullanılmaz.

## Süreç

1. **Tespit.** Ekip yerinde inceleme yapar ve tutanak düzenler.
2. **Değer takdiri.** Komisyon emsalleri inceler.
3. **İhbarname.** Bedel ilgilisine tebliğ edilir.
4. **Tahsilat** veya _itiraz_.

### Tespit tutanağında bulunması gerekenler

- [x] Taşınmazın ada ve parsel numarası
- [x] Kullanım başlangıç tarihi
- [ ] Fotoğraf ve kroki
- [ ] Komşu parsel bilgisi
  - Yola cepheli parsellerde cephe uzunluğu
  - Köşe parsellerde iki cephe

## Bedelin hesaplanması

Bedel, kullanılan alan ile birim rayicin çarpımıdır; güncel katsayı
`KATSAYI_2026` adıyla tanımlıdır.

| Kullanım türü | Alan (m²) | Birim bedel | Yıllık tutar |
| :------------ | --------: | ----------: | -----------: |
| Tarımsal      |     1.250 |      ₺42,00 |   ₺52.500,00 |
| Ticari        |       180 |     ₺610,00 |  ₺109.800,00 |
| Konut bahçesi |        96 |     ₺125,00 |   ₺12.000,00 |
| Otopark       |       420 |      ₺88,50 |   ₺37.170,00 |

> [!TIP]
> Hesaplamayı kaydetmeden önce alanı kroki üzerinden bir kez daha doğrulayın.

### Hesaplama örneği

```ts src/ecrimisil/hesap.ts
export function yillikBedel(alan: number, birimBedel: number, katsayi = 1) {
  // Kuruş hassasiyetiyle yuvarlanır.
  return Math.round(alan * birimBedel * katsayi * 100) / 100;
}
```

```sql
select ada, parsel, sum(tutar) as toplam
from ecrimisil
where durum = 'tahakkuk'
group by ada, parsel;
```

## İtiraz süreci

İlgilisi tebliğden sonra **30 gün** içinde itiraz edebilir.

> [!IMPORTANT]
> İtiraz süresi tebliğ tarihini izleyen günden başlar.

> [!WARNING]
> Süresi geçen itirazlar komisyona gönderilmez.

> [!CAUTION]
> Tahsil edilmiş bir bedelin iptali geri alınamaz.

Komisyonun yaklaşımı şöyle özetlenebilir:

> Emsal gösterilmeyen itirazlar ~~doğrudan reddedilir~~ ek belge istenerek
> değerlendirilir.

---

## Ek kaynaklar

Mevzuat metinleri için https://www.mevzuat.gov.tr adresine bakın. Güvenlik
gereği başka sitelerdeki görseller kendiliğinden yüklenmez:

![Süreç şeması](https://example.com/sema.png)
