import { Card, Icon, type IconName } from "@/components/ui";
import { PopularRoutes } from "@/components/trips/PopularRoutes";
import { SearchForm } from "@/components/trips/SearchForm";

const HIGHLIGHTS: Array<{ icon: IconName; title: string; text: string }> = [
  {
    icon: "bus",
    title: "Üç firma, sekiz şehir",
    text: "Poyraz Turizm, Ege Yıldızı ve Bozkır Ekspres seferlerini tek listede karşılaştırın.",
  },
  {
    icon: "ticket",
    title: "Koltuğunuzu haritadan seçin",
    text: "2+1 ve 2+2 düzeninde cam kenarı ve tekli koltukları bir bakışta görün.",
  },
  {
    icon: "sparkle",
    title: "Asistana sorun",
    text: "“Yarın akşam İzmir'den Ankara'ya 500 TL altı, cam kenarı” demeniz yeterli.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 md:py-16">
      <section className="flex flex-col gap-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-widest text-route uppercase">Otobüs bileti</p>
          <h1 className="mt-2 font-display text-3xl leading-tight font-bold tracking-tight md:text-[2.75rem] md:leading-[1.1]">
            Yolculuğunuzu bulun, <span className="text-accent">koltuğunuzu seçin.</span>
          </h1>
          <p className="mt-3 text-base text-muted">
            Kalkış ve varış şehrini seçin; uygun seferleri saat, fiyat ve firmaya göre süzün.
          </p>
        </div>
        <Card className="md:p-6">
          <SearchForm />
        </Card>
      </section>

      <section aria-labelledby="popular-heading" className="flex flex-col gap-3">
        <h2 id="popular-heading" className="font-display text-lg font-bold">
          Sık aranan güzergâhlar
        </h2>
        <PopularRoutes />
      </section>

      <section aria-label="Öne çıkanlar" className="grid gap-4 md:grid-cols-3">
        {HIGHLIGHTS.map((item) => (
          <div key={item.title} className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-route-soft text-route">
              <Icon name={item.icon} size={20} />
            </span>
            <div>
              <h3 className="font-display text-base font-bold">{item.title}</h3>
              <p className="mt-1 text-sm text-muted">{item.text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
