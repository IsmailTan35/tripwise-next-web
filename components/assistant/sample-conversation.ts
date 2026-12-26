import type { AssistantMessage, TripSummary } from "@/lib/api";

/**
 * Sohbet düzeninin önizlemesi için sabit örnek konuşma (ROADMAP'teki örnek
 * veri evreninden). Gerçek veri değildir; dalga 3'te sohbet mantığı gelince
 * bu dosya silinir.
 */

const TRIP: TripSummary = {
  id: "sample-trip",
  company: { id: "c-bozkir", slug: "bozkir", name: "Bozkır Ekspres" },
  origin: { city: "İzmir", stationName: "İzmir Otogarı" },
  destination: { city: "Ankara", stationName: "Ankara Otogarı" },
  departureAt: "2026-12-27T17:30:00Z",
  arrivalAt: "2026-12-28T01:35:00Z",
  durationMinutes: 485,
  price: 470,
  availableSeats: 19,
  availableWindowSeats: 8,
  availableSingleSeats: 0,
  totalSeats: 44,
  busLayout: "2+2",
  amenities: ["İkram", "USB priz"],
};

export const SAMPLE_CONVERSATION: AssistantMessage[] = [
  {
    id: "m1",
    role: "user",
    content: "Yarın akşam İzmir'den Ankara'ya 500 TL altı bir sefer var mı? Cam kenarı olsun.",
    createdAt: "2026-12-26T09:14:00Z",
  },
  {
    id: "m2",
    role: "assistant",
    content:
      "Yarın akşam 20:30'da Bozkır Ekspres'in 470 TL'lik bir seferi var. Cam kenarı 17 numaralı koltuğu sizin için kısa süreliğine tuttum; onaylarsanız ödeme adımına geçebilirsiniz.",
    createdAt: "2026-12-26T09:14:08Z",
    toolCalls: [
      {
        name: "search_trips",
        status: "succeeded",
        arguments: {
          origin_city: "İzmir",
          destination_city: "Ankara",
          date: "2026-12-27",
          time_window: "evening",
          max_price: 500,
        },
      },
      { name: "list_seats", status: "succeeded", arguments: { window_only: true } },
      { name: "create_reservation_draft", status: "succeeded", arguments: { seat_numbers: [17] } },
    ],
    draft: {
      id: "sample-draft",
      trip: TRIP,
      seatNumbers: [17],
      totalPrice: 470,
      expiresAt: "2026-12-26T09:24:00Z",
    },
  },
  {
    id: "m3",
    role: "user",
    content: "Planım değişirse bileti iade edebilir miyim?",
    createdAt: "2026-12-26T09:15:30Z",
  },
  {
    id: "m4",
    role: "assistant",
    content:
      "İade koşulları firmanın politika belgesinden, kaynak gösterilerek yanıtlanır. Yanıtın dayandığı bölümler aşağıdaki gibi listelenir.",
    createdAt: "2026-12-26T09:15:36Z",
    toolCalls: [
      {
        name: "search_policies",
        status: "succeeded",
        arguments: { question: "bilet iadesi koşulları", company: "bozkir" },
      },
    ],
    sources: [
      { documentTitle: "Bozkır Ekspres İade Politikası", section: "İade süreleri", company: "bozkir" },
      { documentTitle: "Bozkır Ekspres SSS", section: "Bilet iptali", company: "bozkir" },
    ],
  },
];
