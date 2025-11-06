import React, { createContext, useState, useEffect, useContext } from "react";
import {
  signIn,
  signUp,
  signOut as supabaseSignOut,
  getCurrentUser,
  getSession,
} from "../services/supabaseService";
import mixpanel, { trackError } from "../services/mixpanelService";
import { clearGlobalState } from "../services/realtime/index.js";
import { setLogoutMode } from "../state/appState";

// Create Auth Context
const AuthContext = createContext({
  user: null,
  session: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
  isAuthenticated: false,
});

// Auth Provider component
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);

  // Initialize auth state
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        console.log("🔑 Initializing auth state");
        // Check if user is already authenticated
        const currentSession = await getSession();
        setSession(currentSession);

        if (currentSession) {
          console.log("🔑 Found existing session");
          const currentUser = await getCurrentUser();
          console.log("🔑 Current user:", currentUser ? "logged in" : "null");
          setUser(currentUser);

          // Identify user in Mixpanel if already authenticated
          if (currentUser) {
            mixpanel.identify(currentUser.id);
            mixpanel.getPeople().set({
              $email: currentUser.email,
              $name: currentUser.user_metadata?.name,
              is_returning: true,
            });
            // Track app launch with authenticated user
            mixpanel.track("App Launch", {
              authenticated: true,
              method: "auto",
            });
          } else {
            // Track app launch with unauthenticated user
            mixpanel.track("App Launch", {
              authenticated: false,
            });
          }
        } else {
          console.log("🔑 No existing session found");
          // Track app launch with unauthenticated user
          mixpanel.track("App Launch", {
            authenticated: false,
          });
        }
      } catch (error) {
        console.error("Error initializing auth:", error);
        // Track error during auth initialization
        trackError("auth_initialization", error, "AuthProvider");
      } finally {
        console.log("🔑 Auth initialization complete, authenticated:", !!user);
        setLoading(false);
        setAuthInitialized(true);
      }
    };

    initializeAuth();
  }, []);

  // Sign in function
  const handleSignIn = async (email, password) => {
    try {
      setLoading(true);
      const { user: authUser, session: authSession } = await signIn(
        email,
        password
      );

      // Set user and session first
      setUser(authUser);
      setSession(authSession);

      // Return immediately to trigger loading screen
      return { user: authUser, session: authSession };
    } catch (error) {
      trackError("auth_sign_in", error, "AuthProvider");
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Sign up function
  const handleSignUp = async (email, password, name) => {
    try {
      setLoading(true);
      const { user: authUser, session: authSession } = await signUp(
        email,
        password,
        name
      );

      // Set user and session first
      setUser(authUser);
      setSession(authSession);

      // Return immediately to trigger loading screen
      return { user: authUser, session: authSession };
    } catch (error) {
      trackError("auth_sign_up", error, "AuthProvider");
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Sign out function
  const handleSignOut = async () => {
    try {
      setLoading(true);

      // Set logout mode to prevent reconnection attempts
      setLogoutMode(true);

      // Clear realtime state first to prevent loading screen during logout
      clearGlobalState();

      // Then perform the actual sign out
      await supabaseSignOut();
      setUser(null);
      setSession(null);
    } catch (error) {
      console.error("Error signing out:", error);
      trackError("auth_sign_out", error, "AuthProvider");
      throw error;
    } finally {
      setLoading(false);
      // Reset logout mode
      setLogoutMode(false);
    }
  };

  // Auth context value with explicit isAuthenticated
  const value = {
    user,
    session,
    loading,
    authInitialized,
    signIn: handleSignIn,
    signUp: handleSignUp,
    signOut: handleSignOut,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook to use auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export default AuthContext;
