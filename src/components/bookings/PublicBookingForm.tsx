import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { pl } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useTherapistServices } from "@/hooks/useTherapistServices";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

type BookingType = "appointment" | "office_rental";

interface PublicBookingFormProps {
  providerId: string;
  bookingType: BookingType;
  officeId?: string;
}

interface PublicSlot {
  start_time: string;
  end_time: string;
}

const RENTAL_DURATIONS = [
  { minutes: 60, label: "1 godzina" },
  { minutes: 120, label: "2 godziny" },
  { minutes: 180, label: "3 godziny" },
  { minutes: 240, label: "4 godziny" },
  { minutes: 480, label: "Cały dzień (8 godzin)" },
];

const PublicBookingForm = ({
  providerId,
  bookingType,
  officeId,
}: PublicBookingFormProps) => {
  const queryClient = useQueryClient();
  const { data: services, isLoading: servicesLoading } = useTherapistServices(providerId);
  const activeServices = services?.filter((service) => service.is_active) ?? [];
  const [serviceId, setServiceId] = useState("");
  const [rentalDuration, setRentalDuration] = useState(60);
  const [selectedSlot, setSelectedSlot] = useState<PublicSlot | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState("");

  const selectedService = activeServices.find((service) => service.id === serviceId);
  const durationMinutes = bookingType === "appointment"
    ? selectedService?.duration_minutes ?? 0
    : rentalDuration;

  const { data: slots, isLoading: slotsLoading, isError: slotsError } = useQuery({
    queryKey: ["public-booking-slots", providerId, bookingType, officeId, serviceId, durationMinutes],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_public_booking_slots", {
        p_provider_id: providerId,
        p_booking_type: bookingType,
        p_office_id: officeId ?? null,
        p_service_id: bookingType === "appointment" ? serviceId : null,
        p_duration_minutes: bookingType === "office_rental" ? durationMinutes : 60,
        p_days: 60,
      });

      if (error) throw error;
      return data as PublicSlot[];
    },
    enabled: bookingType === "office_rental" ? Boolean(officeId) : Boolean(serviceId),
  });

  const visibleSlots = useMemo(() => (slots ?? []).slice(0, 120), [slots]);
  const groupedSlots = useMemo(() => {
    return visibleSlots.reduce<Record<string, PublicSlot[]>>((groups, slot) => {
      const day = format(parseISO(slot.start_time), "yyyy-MM-dd");
      groups[day] = [...(groups[day] ?? []), slot];
      return groups;
    }, {});
  }, [visibleSlots]);

  const handleServiceChange = (nextServiceId: string) => {
    setServiceId(nextServiceId);
    setSelectedSlot(null);
    setConfirmation("");
  };

  const handleDurationChange = (value: string) => {
    setRentalDuration(Number(value));
    setSelectedSlot(null);
    setConfirmation("");
  };

  const submitBooking = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedSlot) {
      toast.error("Wybierz dostępny termin.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.rpc("create_public_booking_request", {
        p_provider_id: providerId,
        p_booking_type: bookingType,
        p_start_time: selectedSlot.start_time,
        p_end_time: selectedSlot.end_time,
        p_client_name: clientName.trim(),
        p_client_email: clientEmail.trim(),
        p_client_phone: clientPhone.trim() || null,
        p_office_id: bookingType === "office_rental" ? officeId : null,
        p_service_id: bookingType === "appointment" ? serviceId : null,
      });

      if (error) {
        console.error("Public booking failed:", error);
        toast.error(
          error.message.includes("no longer available")
            ? "Ten termin został właśnie zajęty. Wybierz inny."
            : "Nie udało się zapisać rezerwacji. Spróbuj ponownie."
        );
        return;
      }

      setConfirmation(
        bookingType === "appointment"
          ? "Wizyta została potwierdzona. Szczegóły wysłano do terapeutki."
          : "Prośba o wynajem została wysłana. Termin czeka na potwierdzenie."
      );
      setSelectedSlot(null);
      setClientName("");
      setClientEmail("");
      setClientPhone("");
      await queryClient.invalidateQueries({
        queryKey: ["public-booking-slots", providerId, bookingType, officeId, serviceId, durationMinutes],
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (bookingType === "appointment" && servicesLoading) {
    return <p className="text-muted-foreground">Ładowanie usług…</p>;
  }

  return (
    <div className="space-y-6">
      {bookingType === "appointment" ? (
        <div className="space-y-2">
          <Label htmlFor="booking-service">Usługa</Label>
          <Select value={serviceId} onValueChange={handleServiceChange}>
            <SelectTrigger id="booking-service">
              <SelectValue placeholder="Wybierz usługę" />
            </SelectTrigger>
            <SelectContent>
              {activeServices.map((service) => (
                <SelectItem key={service.id} value={service.id}>
                  {service.name} · {service.duration_minutes} min
                  {service.price != null ? ` · ${service.price} zł` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {activeServices.length === 0 && (
            <p className="text-sm text-muted-foreground">Brak aktywnych usług do rezerwacji.</p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="rental-duration">Czas wynajmu</Label>
          <Select value={String(rentalDuration)} onValueChange={handleDurationChange}>
            <SelectTrigger id="rental-duration">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RENTAL_DURATIONS.map((duration) => (
                <SelectItem key={duration.minutes} value={String(duration.minutes)}>
                  {duration.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {slotsLoading && <p className="text-muted-foreground">Sprawdzam dostępne terminy…</p>}
      {slotsError && (
        <p role="alert" className="text-sm text-destructive">
          Nie udało się pobrać terminów. Odśwież stronę i spróbuj ponownie.
        </p>
      )}
      {!slotsLoading && !slotsError && (serviceId || bookingType === "office_rental") && (
        <div className="space-y-4">
          {Object.entries(groupedSlots).map(([day, daySlots]) => (
            <div key={day} className="space-y-2">
              <h3 className="font-medium capitalize">
                {format(parseISO(day), "EEEE, d MMMM", { locale: pl })}
              </h3>
              <div className="flex flex-wrap gap-2">
                {daySlots.map((slot) => {
                  const isSelected = selectedSlot?.start_time === slot.start_time;
                  return (
                    <Button
                      key={slot.start_time}
                      type="button"
                      size="sm"
                      variant={isSelected ? "default" : "outline"}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      {format(parseISO(slot.start_time), "HH:mm")}
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
          {Object.keys(groupedSlots).length === 0 && (
            <p className="text-muted-foreground">Brak wolnych terminów w najbliższych 60 dniach.</p>
          )}
        </div>
      )}

      {selectedSlot && (
        <form onSubmit={submitBooking} className="space-y-4 border-t pt-5">
          <p className="font-medium">
            Wybrany termin: {format(parseISO(selectedSlot.start_time), "d MMMM yyyy, HH:mm", { locale: pl })}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="client-name">Imię i nazwisko</Label>
              <Input
                id="client-name"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
                minLength={2}
                maxLength={120}
                required
                autoComplete="name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-email">E-mail</Label>
              <Input
                id="client-email"
                type="email"
                value={clientEmail}
                onChange={(event) => setClientEmail(event.target.value)}
                maxLength={254}
                required
                autoComplete="email"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="client-phone">Telefon (opcjonalnie)</Label>
            <Input
              id="client-phone"
              type="tel"
              value={clientPhone}
              onChange={(event) => setClientPhone(event.target.value)}
              maxLength={40}
              autoComplete="tel"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Do rezerwacji nie potrzebujesz konta. Nie wpisuj tu informacji o zdrowiu ani szczegółów terapii.
          </p>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting
              ? "Zapisywanie…"
              : bookingType === "appointment"
                ? "Potwierdź wizytę"
                : "Wyślij prośbę o wynajem"}
          </Button>
        </form>
      )}

      {confirmation && (
        <p role="status" className="rounded-md bg-green-50 p-4 text-sm text-green-800">
          {confirmation}
        </p>
      )}
    </div>
  );
};

export default PublicBookingForm;
