import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import LocalizedLink from "@/components/common/LocalizedLink";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import PublicBookingForm from "@/components/bookings/PublicBookingForm";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/auth/AuthProvider";
import { Building2, MapPin, Pencil } from "lucide-react";

const PublicBusinessPage = ({ providerId: providerIdOverride }: { providerId?: string }) => {
  const { providerId: routeProviderId } = useParams<{ providerId: string }>();
  const providerId = providerIdOverride ?? routeProviderId;
  const { user } = useAuth();

  const { data: business, isLoading, isError } = useQuery({
    queryKey: ["public-business-profile", providerId],
    queryFn: async () => {
      if (!providerId) throw new Error("Missing provider id");
      const { data, error } = await supabase.rpc("get_public_business_profile", {
        p_provider_id: providerId,
      });
      if (error) throw error;
      return data;
    },
    enabled: Boolean(providerId),
  });

  const therapist = business?.therapist;
  const name = therapist
    ? `${therapist.first_name} ${therapist.last_name}`.trim()
    : "";
  const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow container mx-auto max-w-5xl px-4 py-10">
        {isLoading ? (
          <p className="text-center text-muted-foreground">Ładowanie wizytówki…</p>
        ) : isError || !providerId || !business || !therapist ? (
          <Card className="mx-auto max-w-2xl">
            <CardContent className="space-y-4 p-8 text-center">
              <h1 className="text-2xl font-semibold">Wizytówka jest niedostępna</h1>
              <p className="text-muted-foreground">
                Profil nie został jeszcze uzupełniony lub nie można go teraz pobrać.
              </p>
              <Button asChild variant="outline">
                <LocalizedLink to="/search?tab=office">Wyszukaj gabinet</LocalizedLink>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-10">
            <section className="flex flex-col items-center gap-6 rounded-xl bg-therapy-50 p-8 text-center sm:flex-row sm:text-left">
              <Avatar className="h-28 w-28">
                <AvatarImage src={therapist.avatar_url ?? undefined} alt={name} />
                <AvatarFallback className="text-2xl">{initials || "T"}</AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-2">
                <h1 className="text-3xl font-bold">{name}</h1>
                {therapist.specialization && (
                  <p className="text-lg text-therapy-700">{therapist.specialization}</p>
                )}
                {therapist.bio && (
                  <p className="whitespace-pre-line text-muted-foreground">{therapist.bio}</p>
                )}
              </div>
              {user?.id === providerId && (
                <Button asChild variant="outline">
                  <LocalizedLink to="/management?tab=profile">
                    <Pencil className="mr-2 h-4 w-4" />
                    Edytuj wizytówkę
                  </LocalizedLink>
                </Button>
              )}
            </section>

            <section className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
              <Card>
                <CardHeader>
                  <CardTitle>Umów wizytę</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Wybierz usługę i wolny termin. Do zapisu nie potrzebujesz konta.
                  </p>
                </CardHeader>
                <CardContent>
                  <PublicBookingForm providerId={providerId} bookingType="appointment" />
                </CardContent>
              </Card>

              <section className="space-y-4">
                <h2 className="text-xl font-semibold">Gabinet</h2>
                {business.offices.length === 0 ? (
                  <Card>
                    <CardContent className="p-6 text-sm text-muted-foreground">
                      Informacje o gabinecie i dostępności nie są jeszcze opublikowane.
                    </CardContent>
                  </Card>
                ) : (
                  business.offices.map((office) => (
                    <Card key={office.id}>
                      {office.images?.[0] && (
                        <img
                          src={office.images[0]}
                          alt={office.name}
                          className="h-44 w-full rounded-t-lg object-cover"
                        />
                      )}
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <Building2 className="h-5 w-5 shrink-0" />
                          {office.name}
                        </CardTitle>
                        <p className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-4 w-4 shrink-0" />
                          {office.address}, {office.city}
                        </p>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {office.description && (
                          <p className="text-sm text-muted-foreground">{office.description}</p>
                        )}
                        {office.price_per_hour != null && (
                          <p className="font-medium">{office.price_per_hour} zł / godz.</p>
                        )}
                        <Button asChild className="w-full">
                          <LocalizedLink to={`/rent/${office.id}`}>Sprawdź terminy wynajmu</LocalizedLink>
                        </Button>
                      </CardContent>
                    </Card>
                  ))
                )}
                <Button asChild variant="outline" className="w-full">
                  <LocalizedLink to="/search?tab=office">Wyszukaj inne gabinety</LocalizedLink>
                </Button>
              </section>
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default PublicBusinessPage;
