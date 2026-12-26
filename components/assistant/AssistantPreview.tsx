import { Badge, Button } from "@/components/ui";
import { Composer } from "./Composer";
import { MessageBubble } from "./MessageBubble";
import { SAMPLE_CONVERSATION } from "./sample-conversation";

/**
 * Asistan sayfasının dalga 0 iskeleti: sohbet düzeni (mesaj listesi, araç
 * çağrısı ve kaynak göstergeleri, taslak onay kartı, girdi) sabit bir örnek
 * konuşmayla çizilir. Mantık (sendChatMessage, confirmDraft, konuşma durumu)
 * dalga 3'te `web-assistant-admin` oturumunda yazılacak; o oturum bu dosyayı
 * gerçek bir ChatView ile değiştirir, diğer bileşenleri yeniden kullanır.
 */
export function AssistantPreview() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
      <header className="flex flex-wrap items-center gap-3 border-b border-line py-5">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs tracking-widest text-route uppercase">Asistan</p>
          <h1 className="font-display text-2xl font-bold tracking-tight">Seyahat asistanı</h1>
        </div>
        <Badge tone="warn" icon="clock">
          Yakında
        </Badge>
      </header>

      <p className="mt-4 rounded-md border border-dashed border-line bg-warn-soft px-3 py-2 text-sm text-warn">
        Asistan henüz bağlı değil. Aşağıdaki konuşma, sohbet ekranının nasıl görüneceğini gösteren
        sabit bir örnektir; mesaj gönderilemez.
      </p>

      <ol aria-label="Örnek konuşma" className="flex flex-1 flex-col gap-5 py-6">
        {SAMPLE_CONVERSATION.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            draftActions={
              <>
                <Button variant="primary" disabled>
                  Onayla ve ödemeye geç
                </Button>
                <Button variant="ghost" disabled>
                  Vazgeç
                </Button>
              </>
            }
          />
        ))}
      </ol>

      <div className="sticky bottom-0 border-t border-line bg-bg py-4">
        <Composer disabled placeholder="Asistan yakında burada olacak…" />
      </div>
    </div>
  );
}
