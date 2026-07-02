import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import QuizPage from "@/pages/QuizPage";
import ResultsPage from "@/pages/ResultsPage";
import DashboardPage from "@/pages/DashboardPage";
import PricingPage from "@/pages/PricingPage";
import CareerDetailPage from "@/pages/CareerDetailPage";
import CGUPage from "@/pages/CGUPage";
import PrivacyPage from "@/pages/PrivacyPage";
import PaymentReturnPage from "@/pages/PaymentReturnPage";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function Router() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Switch>
          <Route path="/" component={LandingPage} />
          <Route path="/login" component={LoginPage} />
          <Route path="/quiz" component={QuizPage} />
          <Route path="/results/:sessionId" component={ResultsPage} />
          <Route path="/dashboard" component={DashboardPage} />
          <Route path="/pricing" component={PricingPage} />
          <Route path="/careers/:careerId" component={CareerDetailPage} />
          <Route path="/cgu" component={CGUPage} />
          <Route path="/confidentialite" component={PrivacyPage} />
          <Route path="/payment/success" component={() => <PaymentReturnPage type="success" />} />
          <Route path="/payment/error" component={() => <PaymentReturnPage type="error" />} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ThemeProvider>
          <AuthProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </AuthProvider>
        </ThemeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
