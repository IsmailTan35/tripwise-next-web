"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui";
import type { BusLayout, TripSeat } from "@/lib/api";
import { cn } from "@/lib/cn";

/**
 * Otobüs koltuk haritası. 2+1 ve 2+2 düzenini çizer; cam kenarı ve tekli
 * koltukları görsel olarak ayırır; boş koltuklar seçilebilir.
 *
 * Bileşen denetimlidir: seçimi (koltuk numaraları) çağıran taraf tutar.
 *
 *   const [selected, setSelected] = useState<number[]>([]);
 *   <SeatMap seats={seats} layout={trip.busLayout} selected={selected} onSelectedChange={setSelected} />
 *
 * Yerleşim API'nin verdiği `row`, `number`, `isWindow`, `isSingle` alanlarından
 * çıkarılır (sütun bilgisi yoktur):
 *   2+1 ->  [tekli] | koridor | [koridor yanı][cam]
 *   2+2 ->  [cam][koridor yanı] | koridor | [koridor yanı][cam]
 */
export type SeatMapProps = {
  seats: ReadonlyArray<TripSeat>;
  /** Verilmezse koltuklardan çıkarılır: tekli koltuk varsa 2+1, yoksa 2+2. */
  layout?: BusLayout;
  /** Seçili koltuk numaraları. */
  selected: ReadonlyArray<number>;
  onSelectedChange?: (selected: number[]) => void;
  /** Bir rezervasyonda seçilebilecek en çok koltuk. */
  maxSelectable?: number;
  /** Sınır doluyken yeni koltuğa tıklanınca çağrılır (ör. bildirim göstermek için). */
  onLimitReached?: () => void;
  /** true: yalnızca gösterim; koltuklar tıklanamaz. */
  readOnly?: boolean;
  className?: string;
};

type Slot = TripSeat | null;

/** Bir sıradaki koltukları soldan sağa yuvalara dizer (koridor hariç). */
export function arrangeRow(rowSeats: TripSeat[], layout: BusLayout): Slot[] {
  const byNumber = [...rowSeats].sort((a, b) => a.number - b.number);
  // Cam kenarı dışta, koridor yanı içte kalacak biçimde bir çifti sıralar.
  const pair = (seats: TripSeat[], windowFirst: boolean): Slot[] => {
    const [a = null, b = null] = seats;
    if (a && b && a.isWindow !== b.isWindow) {
      const windowSeat = a.isWindow ? a : b;
      const aisleSeat = a.isWindow ? b : a;
      return windowFirst ? [windowSeat, aisleSeat] : [aisleSeat, windowSeat];
    }
    return [a, b];
  };

  if (layout === "2+1") {
    const single = byNumber.find((seat) => seat.isSingle) ?? null;
    const rest = byNumber.filter((seat) => seat !== single);
    return [single, ...pair(rest.slice(0, 2), false)];
  }
  return [...pair(byNumber.slice(0, 2), true), ...pair(byNumber.slice(2, 4), false)];
}

function groupRows(seats: ReadonlyArray<TripSeat>): Array<[row: number, seats: TripSeat[]]> {
  const rows = new Map<number, TripSeat[]>();
  for (const seat of seats) {
    const list = rows.get(seat.row);
    if (list) list.push(seat);
    else rows.set(seat.row, [seat]);
  }
  return [...rows.entries()].sort(([a], [b]) => a - b);
}

function seatLabel(seat: TripSeat, isSelected: boolean): string {
  const parts = [`Koltuk ${seat.number}`];
  if (seat.isSingle) parts.push("tekli");
  if (seat.isWindow) parts.push("cam kenarı");
  else parts.push("koridor yanı");
  if (seat.status === "Sold") parts.push("satılmış");
  else if (seat.status === "Held") parts.push("başkası tarafından tutuluyor");
  else parts.push(isSelected ? "seçili" : "boş");
  return parts.join(", ");
}

const SEAT_BASE =
  "relative flex size-11 items-center justify-center rounded-t-xl rounded-b-md border-2 font-mono text-sm font-semibold transition-colors";

function SeatButton({
  seat,
  windowSide,
  isSelected,
  readOnly,
  onToggle,
}: {
  seat: TripSeat;
  /** Camın koltuğun hangi yanında olduğu; cam şeridi o kenara çizilir. */
  windowSide: "left" | "right" | null;
  isSelected: boolean;
  readOnly: boolean;
  onToggle: () => void;
}) {
  const available = seat.status === "Available";
  return (
    <button
      type="button"
      disabled={!available || readOnly}
      aria-pressed={available ? isSelected : undefined}
      aria-label={seatLabel(seat, isSelected)}
      title={seatLabel(seat, isSelected)}
      onClick={onToggle}
      data-status={seat.status}
      className={cn(
        SEAT_BASE,
        isSelected
          ? "border-route bg-route text-route-fg"
          : available
            ? "border-line bg-seat-free text-fg hover:border-route"
            : seat.status === "Held"
              ? "cursor-not-allowed border-dashed border-warn/70 bg-warn-soft text-warn"
              : "cursor-not-allowed border-transparent bg-seat-taken text-muted",
        readOnly && available && "cursor-default hover:border-line",
      )}
    >
      {seat.number}
      {/* Cam kenarı: koltuğun cama bakan yanında ince şerit. */}
      {windowSide && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-1.5 w-1 rounded-full",
            windowSide === "left" ? "-left-2" : "-right-2",
            isSelected ? "bg-route" : "bg-route/45",
          )}
        />
      )}
      {/* Tekli koltuk: köşede dolu nokta. */}
      {seat.isSingle && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-1 right-1 size-1.5 rounded-full",
            isSelected ? "bg-route-fg" : "bg-accent",
          )}
        />
      )}
    </button>
  );
}

function LegendItem({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      {swatch}
      {children}
    </li>
  );
}

const SWATCH = "inline-block size-5 rounded-t-md rounded-b-sm border-2";

export function SeatMap({
  seats,
  layout,
  selected,
  onSelectedChange,
  maxSelectable = 4,
  onLimitReached,
  readOnly = false,
  className,
}: SeatMapProps) {
  const resolvedLayout: BusLayout = layout ?? (seats.some((seat) => seat.isSingle) ? "2+1" : "2+2");
  const rows = groupRows(seats);
  // Koridorun solundaki yuva sayısı: 2+1'de 1 (tekli), 2+2'de 2.
  const leftSlots = resolvedLayout === "2+1" ? 1 : 2;

  const toggle = (seat: TripSeat) => {
    if (readOnly || !onSelectedChange || seat.status !== "Available") return;
    if (selected.includes(seat.number)) {
      onSelectedChange(selected.filter((number) => number !== seat.number));
    } else if (selected.length >= maxSelectable) {
      onLimitReached?.();
    } else {
      onSelectedChange([...selected, seat.number].sort((a, b) => a - b));
    }
  };

  return (
    <div className={cn("flex flex-col items-center gap-5", className)}>
      <div
        role="group"
        aria-label={`Koltuk haritası, ${resolvedLayout} düzeni`}
        className="rounded-t-[2.5rem] rounded-b-2xl border-2 border-line bg-surface px-5 pt-4 pb-5 shadow-card"
      >
        {/* Otobüsün önü: solda şoför, sağda ön kapı. */}
        <div className="mb-4 flex items-center justify-between border-b border-dashed border-line pb-3 text-muted">
          <Icon name="steering" size={22} />
          <span className="font-mono text-[0.65rem] tracking-[0.3em] uppercase">Ön</span>
          <span className="font-mono text-[0.65rem] tracking-widest uppercase">Kapı</span>
        </div>

        <ol className="flex flex-col gap-2">
          {rows.map(([row, rowSeats]) => {
            const slots = arrangeRow(rowSeats, resolvedLayout);
            return (
              <li key={row} className="flex items-center gap-2" aria-label={`${row}. sıra`}>
                {slots.map((seat, index) => {
                  const side = index < leftSlots ? "left" : "right";
                  return (
                    <div
                      key={seat?.seatId ?? `empty-${index}`}
                      // Koridor: sol grubun son yuvasından sonra boşluk.
                      className={cn("size-11", index === leftSlots - 1 && "mr-7")}
                    >
                      {seat && (
                        <SeatButton
                          seat={seat}
                          windowSide={seat.isWindow ? side : null}
                          isSelected={selected.includes(seat.number)}
                          readOnly={readOnly}
                          onToggle={() => toggle(seat)}
                        />
                      )}
                    </div>
                  );
                })}
              </li>
            );
          })}
        </ol>
      </div>

      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted">
        <LegendItem swatch={<span className={cn(SWATCH, "border-line bg-seat-free")} />}>Boş</LegendItem>
        <LegendItem swatch={<span className={cn(SWATCH, "border-route bg-route")} />}>
          Seçili
        </LegendItem>
        <LegendItem swatch={<span className={cn(SWATCH, "border-transparent bg-seat-taken")} />}>
          Satılmış
        </LegendItem>
        <LegendItem swatch={<span className={cn(SWATCH, "border-dashed border-warn/70 bg-warn-soft")} />}>
          Tutuluyor
        </LegendItem>
        <LegendItem swatch={<span className="inline-block h-5 w-1 rounded-full bg-route/45" />}>
          Cam kenarı
        </LegendItem>
        <LegendItem swatch={<span className="inline-block size-1.5 rounded-full bg-accent" />}>
          Tekli koltuk
        </LegendItem>
      </ul>
    </div>
  );
}
