import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, StyleSheet, StatusBar } from "react-native";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import useScreenTracking from "./src/hooks/useScreenTracking";
import {
  initializeApp,
  loadCharacterCreationResources,
  animations,
  startEntryAnimation,
} from "./src/services/loadData";
import {
  initializeRealtimeService,
  clearGlobalState,
  setConnectionNotifier,
  getCharactersEmpty,
  subscribeToCharacterState,
  getCampaignsEmpty,
  subscribeToCampaignState,
  getConnectionStatus,
  setDataLoadingProgress,
  updateCharacterList,
  updateCampaignList,
  subscribeToLoadingProgress,
  handleReconnection,
  loadDataWithProgress,
} from "./src/services/realtime";
import {
  setLoaded,
  setNoInternet,
  getNoInternet,
  subscribeToConnectionPhase,
  getConnectionPhase,
  setLogoutMode,
} from "./src/state/appState";
import NetInfo from "@react-native-community/netinfo";
import NoInternetView from "./src/components/NoInternetView";
import supabase from "./src/services/supabaseService";

// Import components
import LoadingScreen from "./src/components/LoadingScreen";
import WelcomeScreen from "./src/views/WelcomeScreen";
import LoginScreen from "./src/views/LoginScreen";
import CharacterCreationScreen from "./src/views/CharacterCreationScreen";
import CampaignBuilderView from "./src/views/CampaignBuilderView";
import CharacterForge from "./src/views/CharacterForge";
import TestingView from "./src/views/TestingView";
import MainView from "./src/views/MainView";
import useReconnectionLogic from "./src/hooks/useReconnectionLogic";
import DataLoadingBar from "./src/components/common/DataLoadingBar";

// Main App component
export default function App() {
  // Set the status bar to dark mode early in the app lifecycle
  useEffect(() => {
    StatusBar.setBarStyle("light-content");
    StatusBar.setBackgroundColor("#121212");
  }, []);

  return (
    <View style={styles.rootContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </View>
  );
}

// AppContent with reconnection logic
function AppContent() {
  // Core state and hooks - NO conditionals
  const { user, isAuthenticated, authInitialized, signOut } = useAuth();

  // Reusable initialization function
  const initializeAppData = async () => {
    try {
      setIsLoading(true);
      hasStartedInit.current = false;

      // Initialize realtime service first
      console.log("Initializing realtime service during loading...");
      await initializeRealtimeService();

      // Preload UI resources
      await loadCharacterCreationResources({
        setLoading: null,
        setPortraits: () => {},
        setVoices: () => {},
        setSelectedImage: () => {},
      });

      // Prepare animations
      startEntryAnimation();

      // Set screen and mark as loaded
      setAppScreen("home");
      hasStartedInit.current = true;
      setLoaded(true);
      setIsLoading(false);
    } catch (error) {
      console.error("Error during initialization:", error);
      setIsLoading(false);
    }
  };
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [appScreen, setAppScreen] = useState("home");
  const [routeParams, setRouteParams] = useState(null);
  const [progressValue, setProgressValue] = useState(0);
  const [initialListTab, setInitialListTab] = useState("campaigns");
  const [isLoading, setIsLoading] = useState(true);
  const hasStartedInit = useRef(false);
  const initPromise = useRef(null);

  // Network status
  const { isOffline: networkOffline } = useReconnectionLogic({
    setNoInternet,
    setIsOffline: () => {},
    onReconnect: async () => {
      console.log("[App] Network reconnected");
      try {
        // Just reinitialize realtime service, it will handle its own reconnection
        await initializeRealtimeService();
      } catch (error) {
        console.error("[App] Error handling reconnection:", error);
      }
    },
  });

  // Screen tracking
  const { trackScreenChange } = useScreenTracking(appScreen, {
    authenticated: isAuthenticated,
  });

  // Subscribe to data loading progress
  useEffect(() => {
    console.log(
      "[App] Setting up progress subscription, isAuthenticated:",
      isAuthenticated
    );

    const unsubscribe = subscribeToLoadingProgress((progress) => {
      console.log("[App] Received progress update:", progress);
      setProgressValue(progress);
    });

    return () => {
      console.log("[App] Cleaning up progress subscription");
      unsubscribe();
    };
  }, [isAuthenticated, isLoading]);

  // Navigation handlers
  const handleScreenChange = useCallback(
    (newScreen, params = null) => {
      console.log(`Navigating from [${appScreen}] to [${newScreen}]`);
      trackScreenChange(newScreen);

      if (newScreen === "allCharacters" || newScreen === "campaignsList") {
        setInitialListTab(
          newScreen === "allCharacters" ? "characters" : "campaigns"
        );
        setAppScreen("mainLists");
        setRouteParams(null);
      } else {
        setAppScreen(newScreen);
        setRouteParams(params);
      }
    },
    [appScreen, trackScreenChange]
  );

  const goToHome = useCallback(
    (targetScreen = "home", sourceParams = null) => {
      handleScreenChange(targetScreen || "home", sourceParams);
    },
    [handleScreenChange]
  );

  // Single initialization effect
  useEffect(() => {
    if (hasStartedInit.current || !authInitialized) return;

    const initializeApp = async () => {
      const netInfo = await NetInfo.fetch();

      if (!netInfo.isConnected) {
        setNoInternet(true);
        setIsCheckingAuth(false);
        setLoaded(true);
        setIsLoading(false);
        return;
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        setIsCheckingAuth(false);

        if (!session) {
          setAppScreen("login");
          setLoaded(true);
          setIsLoading(false);
          return;
        }

        hasStartedInit.current = true;
        await initializeAppData();
      } catch (error) {
        console.error("Initialization error:", error);
        setIsCheckingAuth(false);
        setAppScreen("login");
        setLoaded(true);
        setIsLoading(false);
      }
    };

    initializeApp();
  }, [authInitialized]);

  // Auth state change handler
  useEffect(() => {
    if (!authInitialized) return;

    if (!isAuthenticated) {
      clearGlobalState();
      setAppScreen("login");
      hasStartedInit.current = false;
      setLoaded(true);
      setIsLoading(false);
    } else {
      // Start fresh initialization like first app load
      initializeAppData();
    }
  }, [isAuthenticated, authInitialized]);

  // Render logic
  if (networkOffline) return <NoInternetView />;
  if (isCheckingAuth || isLoading) {
    return (
      <LoadingScreen
        progressValue={progressValue}
        message="Loading your world..."
      />
    );
  }
  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  // Screen rendering
  const renderScreen = () => {
    switch (appScreen) {
      case "characterCreation":
        return (
          <CharacterCreationScreen
            onExit={goToHome}
            route={{ params: routeParams }}
          />
        );
      case "campaignBuilder":
        return (
          <CampaignBuilderView
            onExit={goToHome}
            navigation={{ navigate: handleScreenChange }}
          />
        );
      case "characterForge":
        return (
          <CharacterForge onExit={goToHome} route={{ params: routeParams }} />
        );
      case "testingMode":
        return <TestingView onExit={goToHome} />;
      case "mainLists":
        return (
          <MainView
            initialTab={initialListTab}
            onExit={goToHome}
            navigation={{ navigate: handleScreenChange }}
          />
        );
      case "home":
      default:
        return (
          <WelcomeScreen
            user={user}
            onSignOut={signOut}
            onCreateCharacter={() => handleScreenChange("characterCreation")}
            onNavigate={handleScreenChange}
            fadeAnim={animations.fadeAnim}
            slideAnim={animations.slideAnim}
          />
        );
    }
  };

  return (
    <View style={styles.container}>
      {renderScreen()}
      <DataLoadingBar
        progress={progressValue}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: "#121212",
  },
  container: {
    flex: 1,
    position: "relative",
    backgroundColor: "#121212",
  },
  loadingBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
