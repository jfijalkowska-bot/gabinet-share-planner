import LocalizedLink from "@/components/common/LocalizedLink";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, Building2, Search, UserRound } from "lucide-react";

const Index = () => (
  <div className="min-h-screen flex flex-col">
    <Navbar />
    <main className="flex-grow">
      <section className="bg-therapy-50 py-16 md:py-24">
        <div className="container mx-auto max-w-4xl px-4 text-center">
          <h1 className="text-4xl font-bold text-gray-900 md:text-5xl">
            GabinetShare
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600 md:text-xl">
            Wizytówki terapeutów, zapisy na wizyty i informacje o gabinetach
            do wynajęcia — w jednym miejscu.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <LocalizedLink to="/search?tab=office">
                <Building2 className="mr-2 h-5 w-5" />
                Znajdź gabinet
              </LocalizedLink>
            </Button>
            <Button asChild size="lg" variant="outline">
              <LocalizedLink to="/search?tab=specialist">
                <Search className="mr-2 h-5 w-5" />
                Zobacz terapeutów
              </LocalizedLink>
            </Button>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-5xl px-4 py-14">
        <h2 className="mb-8 text-center text-2xl font-semibold">
          Dla terapeutów i osób szukających gabinetu
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound className="h-5 w-5 text-therapy-700" />
                Wizytówki
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Każdy terapeuta może mieć własny profil. Klienci wybierają
                specjalistę, a następnie przechodzą do jego wizytówki.
              </p>
              <Button asChild variant="outline" className="w-full">
                <LocalizedLink to="/search?tab=specialist">
                  Przeglądaj terapeutów
                </LocalizedLink>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-therapy-700" />
                Zapisy online
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Na wizytówce terapeuty klient sprawdza wolne terminy i może
                wysłać zapis bez zakładania konta.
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
                Właściciele mogą pokazać gabinet i udostępnić wolne bloki
                innym terapeutom.
              </p>
              <Button asChild variant="outline" className="w-full">
                <LocalizedLink to="/search?tab=office">
                  Przeglądaj gabinety
                </LocalizedLink>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
    <Footer />
  </div>
);

export default Index;
