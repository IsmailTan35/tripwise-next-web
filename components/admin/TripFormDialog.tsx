"use client";

import { useState, type FormEvent } from "react";
import { Button, Dialog, Field, Input, Notice, Select } from "@/components/ui";
import {
  ApiError,
  createAdminTrip,
  errorMessage,
  getAdminTrip,
  isStaleRecord,
  updateAdminTrip,
  type AdminBus,
  type AdminRoute,
  type AdminTrip,
} from "@/lib/api";
import {
  formatDuration,
  formatMoney,
  formatShortDateTime,
  fromIstanbulInput,
  toIstanbulInput,
} from "@/lib/format";

type Fields = "routeId" | "busId" | "departureAt" | "basePrice" | "singleSeatSurcharge";

type Values = Record<Fields, string>;

function valuesOf(trip: AdminTrip | null): Values {
  return {
    routeId: trip?.routeId ?? "",
    busId: trip?.busId ?? "",
    departureAt: trip ? toIstanbulInput(trip.departureAt) : "",
    basePrice: trip ? String(trip.basePrice) : "",
    singleSeatSurcharge: "0",
  };
}

/**
 * Sefer oluşturma ve düzenleme penceresi.
 *
 * Düzenlemede yalnızca kalkış zamanı ve taban fiyat değişir (güzergâh ve
 * otobüs sabittir). İstek, kaydın okunduğu andaki `rowVersion` değerini taşır;
 * kayıt bu arada başka biri tarafından değiştirildiyse API 409 döner ve
 * pencere kapanmaz: kullanıcı güncel kaydı yükler, farkı görür, değişikliğini
 * yeniden uygular. Böylece kimse başkasının değişikliğini görmeden ezmez.
 */
export function TripFormDialog({
  trip,
  routes,
  buses,
  onClose,
  onSaved,
}: {
  /** null: yeni sefer. */
  trip: AdminTrip | null;
  routes: AdminRoute[];
  buses: AdminBus[];
  onClose: () => void;
  onSaved: (trip: AdminTrip, mode: "created" | "updated") => void;
}) {
  // Düzenlemenin dayandığı kayıt; 409 sonrası "güncel kaydı yükle" ile değişir.
  const [base, setBase] = useState<AdminTrip | null>(trip);
  const [values, setValues] = useState<Values>(() => valuesOf(trip));
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [refreshed, setRefreshed] = useState<AdminTrip | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reloading, setReloading] = useState(false);

  const editing = base !== null;
  const route = routes.find((r) => r.id === values.routeId);
  // Otobüs güzergâhla aynı firmadan olmalı; pasif otobüse ve güzergâha sefer planlanamaz.
  const routeOptions = routes.filter((r) => r.isActive);
  const busOptions = buses.filter((b) => b.isActive && (!route || b.companyId === route.companyId));
  const bus = buses.find((b) => b.id === values.busId);

  const set = (field: Fields, value: string) => {
    setValues((prev) => ({
      ...prev,
      [field]: value,
      // Güzergâh değişince başka firmanın otobüsü seçili kalmasın.
      ...(field === "routeId" ? { busId: "" } : null),
    }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = (): Partial<Record<Fields, string>> => {
    const found: Partial<Record<Fields, string>> = {};
    if (!editing && !values.routeId) found.routeId = "Güzergâh seçin";
    if (!editing && !values.busId) found.busId = "Otobüs seçin";
    if (!fromIstanbulInput(values.departureAt)) found.departureAt = "Kalkış tarihini ve saatini girin";
    const price = Number(values.basePrice);
    if (!values.basePrice || !Number.isFinite(price) || price < 1) {
      found.basePrice = "Taban fiyat en az 1 TL olmalı";
    }
    const surcharge = Number(values.singleSeatSurcharge);
    if (!editing && (!Number.isFinite(surcharge) || surcharge < 0)) {
      found.singleSeatSurcharge = "Fark 0 ya da daha büyük olmalı";
    }
    return found;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    const departureAt = fromIstanbulInput(values.departureAt)!;
    const basePrice = Number(values.basePrice);
    setSubmitting(true);
    try {
      if (base) {
        const saved = await updateAdminTrip(base.id, {
          departureAt,
          basePrice,
          rowVersion: base.rowVersion, // okunduğu andaki sürüm; eskiyse 409
        });
        onSaved(saved, "updated");
      } else {
        const saved = await createAdminTrip({
          routeId: values.routeId,
          busId: values.busId,
          departureAt,
          basePrice,
          singleSeatSurcharge: Number(values.singleSeatSurcharge) || 0,
        });
        onSaved(saved, "created");
      }
    } catch (err) {
      if (base && isStaleRecord(err)) {
        setStale(true);
      } else if (err instanceof ApiError && err.kind === "validation") {
        const fields = err.fieldErrors;
        setErrors({
          routeId: fields.routeId,
          busId: fields.busId,
          departureAt: fields.departureAt,
          basePrice: fields.basePrice,
          singleSeatSurcharge: fields.singleSeatSurcharge,
        });
        setFormError(fields.rowVersion ?? null);
      } else {
        // İş kuralı (422) ve çakışma (409): ör. otobüs o saatte başka seferde, kalkış geçmişte.
        setFormError(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  /** 409 sonrası: güncel kaydı yükler; form güncel değerlere döner, yeni `rowVersion` alınır. */
  const loadCurrent = async () => {
    if (!base) return;
    setReloading(true);
    try {
      const current = await getAdminTrip(base.id);
      setBase(current);
      setValues(valuesOf(current));
      setRefreshed(current);
      setStale(false);
      setErrors({});
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setReloading(false);
    }
  };

  const arrival =
    route && fromIstanbulInput(values.departureAt)
      ? new Date(
          Date.parse(fromIstanbulInput(values.departureAt)!) + route.durationMinutes * 60_000,
        ).toISOString()
      : null;

  return (
    <Dialog
      open
      onClose={onClose}
      title={editing ? "Seferi düzenle" : "Yeni sefer"}
      description={
        base
          ? `${base.routeName} · ${base.plateNumber} · ${base.companyName}`
          : "Güzergâh ve otobüs seçin; varış saati güzergâhın süresinden hesaplanır."
      }
      footer={
        <>
          <Button onClick={onClose}>Vazgeç</Button>
          <Button
            type="submit"
            form="trip-form"
            variant="primary"
            loading={submitting}
            disabled={stale}
          >
            {editing ? "Değişiklikleri kaydet" : "Seferi oluştur"}
          </Button>
        </>
      }
    >
      <form id="trip-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 p-4">
        {stale && (
          <Notice
            tone="warn"
            title="Kayıt başka biri tarafından değiştirildi"
            action={
              <Button size="sm" icon="refresh" loading={reloading} onClick={loadCurrent}>
                Güncel kaydı yükle
              </Button>
            }
          >
            Siz bu pencereyi açtıktan sonra sefer güncellendi; değişikliğiniz kaydedilmedi ki
            diğer değişiklik ezilmesin. Güncel kaydı yükleyip değişikliğinizi yeniden uygulayın.
          </Notice>
        )}
        {refreshed && !stale && (
          <Notice tone="info" title="Güncel kayıt yüklendi">
            Şu anki değerler: kalkış {formatShortDateTime(refreshed.departureAt)}, taban fiyat{" "}
            {formatMoney(refreshed.basePrice)}. Değişikliğinizi yeniden yapıp kaydedin.
          </Notice>
        )}

        {!editing && (
          <>
            <Field label="Güzergâh" error={errors.routeId}>
              <Select
                value={values.routeId}
                placeholder="Güzergâh seçin"
                onChange={(e) => set("routeId", e.target.value)}
                aria-invalid={!!errors.routeId}
              >
                {routeOptions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name} ({r.companyName}, {formatDuration(r.durationMinutes)})
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Otobüs"
              error={errors.busId}
              hint={bus ? `${bus.model} · ${bus.layout} · ${bus.seatCount} koltuk` : undefined}
            >
              <Select
                value={values.busId}
                placeholder={route ? "Otobüs seçin" : "Önce güzergâh seçin"}
                disabled={!route}
                onChange={(e) => set("busId", e.target.value)}
                aria-invalid={!!errors.busId}
              >
                {busOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.plateNumber} · {b.layout} · {b.seatCount} koltuk
                  </option>
                ))}
              </Select>
            </Field>
          </>
        )}

        <Field
          label="Kalkış (Türkiye saati)"
          error={errors.departureAt}
          hint={arrival ? `Tahmini varış: ${formatShortDateTime(arrival)}` : undefined}
        >
          <Input
            type="datetime-local"
            className="font-mono"
            value={values.departureAt}
            disabled={stale}
            onChange={(e) => set("departureAt", e.target.value)}
            aria-invalid={!!errors.departureAt}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Taban fiyat (TL)" error={errors.basePrice}>
            <Input
              type="number"
              inputMode="decimal"
              min={1}
              step="0.01"
              className="font-mono"
              value={values.basePrice}
              disabled={stale}
              onChange={(e) => set("basePrice", e.target.value)}
              aria-invalid={!!errors.basePrice}
            />
          </Field>
          {!editing && (
            <Field
              label="Tekli koltuk farkı (TL)"
              error={errors.singleSeatSurcharge}
              hint="2+1 düzeninde tekli koltuklara eklenir."
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                className="font-mono"
                value={values.singleSeatSurcharge}
                onChange={(e) => set("singleSeatSurcharge", e.target.value)}
                aria-invalid={!!errors.singleSeatSurcharge}
              />
            </Field>
          )}
        </div>

        {editing && base && base.soldSeats + base.heldSeats > 0 && (
          <p className="text-xs text-muted">
            Bu seferde {base.soldSeats} satılmış, {base.heldSeats} tutulan koltuk var. Fiyat
            değişikliği satılmış biletleri etkilemez.
          </p>
        )}

        {formError && <Notice tone="danger" title={formError} />}
      </form>
    </Dialog>
  );
}
