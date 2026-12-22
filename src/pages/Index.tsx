import LocalizedLink from "@/components/common/LocalizedLink";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, Building2, Search, UserRound } from "lucide-react";
import PublicBusinessPage from "./PublicBusinessPage";

const Index = () => {
  const providerId = import.meta.env.VITE_PROFILE_PROVIDER_ID?.trim();

  if (providerId) {
    return <PublicBusinessPage providerId={providerId} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow">
        <section className="bg-therapy-50 py-16 md:py-24">
          <div className="container mx-auto max-w-4xl px-4 text-center">
            <h1 className="text-4xl font-bold text-gray-900 md:text-5xl">
              Gabinet psychologa Jadwigi Fijałkowskiej
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600 md:text-xl">
              Wizytówka, zapisy na wizyty i informacje o gabinecie pojawią się
              tutaj po uzupełnieniu profilu.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <LocalizedLink to="/login">
                  Uzupełnij wizytówkę
                </LocalizedLink>
              </Button>
              <Button asChild size="lg" variant="outline">
                <LocalizedLink to="/search?tab=office">
                  <Building2 className="mr-2 h-5 w-5" />
                  Wyszukaj gabinet
                </LocalizedLink>
              </Button>
            </div>
          </div>
        </section>

        <section className="container mx-auto max-w-5xl px-4 py-14">
          <h2 className="mb-8 text-center text-2xl font-semibold">
            Wizyty i gabinet
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="h-5 w-5 text-therapy-700" />
                  Zapisy na wizyty
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Kalendarz zapisów będzie dostępny na wizytówce po
                  uzupełnieniu profilu i godzin przyjęć.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-therapy-700" />
                  Wynajem gabinetu
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Informacje o gabinecie i wolnych blokach do podnajmu będą
                  widoczne po dodaniu profilu gabinetu.
                </p>
                <Button asChild variant="outline" className="w-full">
                  <LocalizedLink to="/search?tab=office">
                    <Search className="mr-2 h-4 w-4" />
                    Wyszukaj dostępne gabinety
                  </LocalizedLink>
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="bg-gray-50 py-12">
          <div className="container mx-auto max-w-5xl px-4">
            <h2 className="mb-6 text-center text-2xl font-semibold">
              Pozostałe możliwości portalu
            </h2>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline">
                <LocalizedLink to="/search?tab=specialist">
                  <UserRound className="mr-2 h-4 w-4" />
                  Wizytówki terapeutów
                </LocalizedLink>
              </Button>
              <Button asChild variant="outline">
                <LocalizedLink to="/search?tab=office">
                  <Building2 className="mr-2 h-4 w-4" />
                  Wyszukiwarka gabinetów
                </LocalizedLink>
              </Button>
              <Button asChild variant="outline">
                <LocalizedLink to="/trainings">Szkolenia</LocalizedLink>
              </Button>
              <Button asChild variant="outline">
                <LocalizedLink to="/supervisions">Superwizje</LocalizedLink>
              </Button>
              <Button asChild variant="outline">
                <LocalizedLink to="/community">Społeczność</LocalizedLink>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Index;
