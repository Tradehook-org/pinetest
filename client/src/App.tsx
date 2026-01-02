import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Backtester from "./pages/Backtester";
import Strategies from "./pages/Strategies";
import History from "./pages/History";
import PublicStrategy from "./pages/PublicStrategy";
import Discover from "./pages/Discover";
import Profile from "./pages/Profile";
import NinjaTrader from "./pages/NinjaTrader";
import TradingView from "./pages/TradingView";
import GettingStarted from "./pages/GettingStarted";
import Resources from "./pages/Resources";
import ScheduledBacktests from "./pages/ScheduledBacktests";
import Login from "./pages/Login";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/backtest"} component={Backtester} />
      <Route path={"/strategies"} component={Strategies} />
      <Route path={"/history"} component={History} />
      <Route path={"/strategy/:shareId"} component={PublicStrategy} />
      <Route path={"/discover"} component={Discover} />
      <Route path={"/profile"} component={Profile} />
      <Route path={"/ninjatrader"} component={NinjaTrader} />
      <Route path={"/tradingview"} component={TradingView} />
      <Route path={"/getting-started"} component={GettingStarted} />
      <Route path={"/resources"} component={Resources} />
      <Route path={"/scheduled"} component={ScheduledBacktests} />
      <Route path={"/login"} component={Login} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="dark"
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
