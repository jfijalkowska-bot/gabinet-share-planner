
import PublicBusinessPage from "./PublicBusinessPage";

const Index = () => {
  const providerId = (import.meta.env.VITE_PROFILE_PROVIDER_ID as string | undefined)?.trim();

  if (!providerId) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 text-center">
        <div className="max-w-xl space-y-4">
          <h1 className="text-3xl font-bold">Konfiguracja wizytówki</h1>
          <p className="text-muted-foreground">
            Ustaw zmienną VITE_PROFILE_PROVIDER_ID na identyfikator użytkownika Supabase,
            aby strona główna pokazywała Twoją wizytówkę i kalendarz zapisów.
          </p>
        </div>
      </div>
    );
  }

  return <PublicBusinessPage providerId={providerId} />;
};

export default Index;
