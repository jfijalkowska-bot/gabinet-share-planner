import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import PublicBookingForm from "@/components/bookings/PublicBookingForm";
import LocalizedLink from "@/components/common/LocalizedLink";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Building2, MapPin } from "lucide-react";

const PublicOfficeRentalPage = () => {
  const { officeId } = useParams<{ officeId: string }>();

  const { data: result, isLoading, isError } = useQuery({
    queryKey: ["public-office-profile", officeId],
    queryFn: async () => {
      if (!officeId) throw new Error("Missing office id");
      const { data, error } = await supabase.rpc("get_public_office_profile", {
        p_office_id: officeId,
      });
      if (error) throw error;
      return data;
    },
    enabled: Boolean(officeId),
  });

  const office = result?.office;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow container mx-auto max-w-4xl px-4 py-10">
        {isLoading ? (
          <p className="text-center text-muted-foreground">Ładowanie oferty gabinetu…</p>
        ) : isError || !result || !office || !officeId ? (
          <Card className="mx-auto max-w-2xl">
            <CardContent className="space-y-4 p-8 text-center">
              <h1 className="text-2xl font-semibold">Oferta gabinetu jest niedostępna</h1>
              <p className="text-muted-foreground">
                Ten gabinet nie jest obecnie dostępny do wynajmu.
              </p>
              <Button asChild variant="outline">
                <LocalizedLink to="/search?tab=office">Wyszukaj gabinet</LocalizedLink>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <Card className="h-fit overflow-hidden">
              {office.images?.[0] && (
                <img src={office.images[0]} alt={office.name} className="h-56 w-full object-cover" />
              )}
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 shrink-0" />
                  {office.name}
                </CardTitle>
                <p className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0" />
                  {office.address}, {office.city}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {office.description && <p className="text-muted-foreground">{office.description}</p>}
                {office.capacity && <p className="text-sm">Pojemność: {office.capacity} osób</p>}
                {office.equipment && office.equipment.length > 0 && (
                  <p className="text-sm">Wyposażenie: {office.equipment.join(", ")}</p>
                )}
                {office.cleaning_included && (
                  <p className="text-sm">Sprzątanie wliczone w cenę.</p>
                )}
                {office.price_per_hour != null && (
                  <p className="text-lg font-semibold">{office.price_per_hour} zł / godz.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Sprawdź dostępność i wyślij prośbę</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Wybierz wolny blok i podaj dane kontaktowe. Właściciel potwierdzi wynajem.
                  Płatność ustalacie bezpośrednio między sobą.
                </p>
              </CardHeader>
              <CardContent>
                <PublicBookingForm
                  providerId={result.provider_id}
                  bookingType="office_rental"
                  officeId={officeId}
                />
              </CardContent>
            </Card>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default PublicOfficeRentalPage;
