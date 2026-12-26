import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <EmptyState
        icon="bus"
        title="Bu durakta sayfa yok"
        description="Aradığınız sayfa taşınmış ya da hiç var olmamış olabilir."
        action={
          <ButtonLink href="/" variant="primary">
            Ana sayfaya dön
          </ButtonLink>
        }
      />
    </div>
  );
}
