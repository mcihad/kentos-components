import { Field } from "@kentos/components/common/field";
import { Rating } from "@kentos/components/common/rating";
import { useState } from "react";
import { Demo, Page } from "../demo";

export function RatingPage() {
  const [stars, setStars] = useState<number | null>(4);
  const [face, setFace] = useState<number | null>(null);
  const [score, setScore] = useState<number | null>(null);
  return (
    <Page
      title="Puanlama"
      description="Bir hizmetin ne kadar beğenildiğini sorar ve gösterir. Klavyede ok tuşlarıyla seçilir."
    >
      <Demo
        title="Yıldızla puanlama"
        description="showLabel puanın karşılığını yanına yazar; clearable aynı puana yeniden basınca geri alır."
        className="grid gap-5"
        code={`const [score, setScore] = useState<number | null>(null);

<Field label="Randevu hizmeti" group>
  <Rating label="Randevu hizmeti" value={score} onValueChange={setScore} showLabel clearable />
</Field>

<Rating label="On üzerinden puan" value={score} onValueChange={setScore} max={10} size="sm" />`}
      >
        <Field label="Randevu hizmeti" group>
          <Rating label="Randevu hizmeti" value={stars} onValueChange={setStars} showLabel clearable />
        </Field>
        <Field label="Hizmet binası, on üzerinden" group>
          <Rating
            label="Hizmet binası, on üzerinden"
            value={score}
            onValueChange={setScore}
            max={10}
            size="sm"
            clearable
          />
        </Field>
      </Demo>

      <Demo
        title="Yüz ifadesiyle puanlama"
        description="Vatandaş memnuniyeti anketi için beş yüz. Yıldız saymaktan daha hızlı anlaşılır; gişedeki tablette lg boyutu kullanın."
        className="grid justify-items-center gap-3 text-center"
        code={`<p>Bugünkü işleminizden memnun kaldınız mı?</p>
<Rating
  label="Bugünkü işleminizden memnun kaldınız mı?"
  shape="face"
  size="lg"
  value={score}
  onValueChange={setScore}
  showLabel
  className="flex-col"
/>`}
      >
        <p className="font-medium text-md text-strong">Bugünkü işleminizden memnun kaldınız mı?</p>
        <Rating
          label="Bugünkü işleminizden memnun kaldınız mı?"
          shape="face"
          size="lg"
          value={face}
          onValueChange={setFace}
          showLabel
          className="flex-col"
        />
      </Demo>

      <Demo
        title="Sonucu gösterme"
        description="onValueChange verilmezse puan yalnızca gösterilir; kesirli olabilir. count oy sayısını ekler."
        className="grid justify-items-start gap-3"
        code={`<Rating label="Memnuniyet" value={4.3} count={1284} />
<Rating label="Memnuniyet" value={2.5} size="sm" />
<Rating label="Memnuniyet" value={4.1} shape="face" count={312} />
<Rating label="Memnuniyet" value={null} />`}
      >
        <Rating label="Memnuniyet" value={4.3} count={1284} />
        <Rating label="Memnuniyet" value={2.5} size="sm" />
        <Rating label="Memnuniyet" value={4.1} shape="face" count={312} />
        <Rating label="Memnuniyet" value={null} />
      </Demo>
    </Page>
  );
}
