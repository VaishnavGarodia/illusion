import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@env";
import mixpanel from "./mixpanelService";
import { Platform } from "react-native";
import { getNoInternet } from "../state/appState";

// Initialize Supabase client
const supabaseUrl = SUPABASE_URL;
const supabaseAnonKey = SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables");
}

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
      fastlaneOnly: true,
      recovery: true,
    },
    heartbeat: {
      interval: 5000,
      timeout: 10000,
    },
  },
});

/**
 * Get the current authenticated user
 * @returns {Promise<Object|null>} User object or null if not authenticated
 */
export const getCurrentUser = async () => {
  try {
    if (getNoInternet()) {
      console.log("No internet connection, returning null for current user");
      return null;
    }
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return data?.user || null;
  } catch (error) {
    console.error("Error getting current user:", error);
    return null;
  }
};

/**
 * Sign up with email and password
 * @param {string} email
 * @param {string} password
 * @param {string} name
 * @returns {Promise<Object>} Auth response
 */
export const signUp = async (email, password, name) => {
  try {
    if (getNoInternet()) {
      throw new Error("No network connection");
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name: name,
        },
      },
    });

    if (error) throw error;

    if (data.user) {
      // Track the signup
      mixpanel.identify(data.user.id);
      mixpanel.getPeople().set({
        $email: email,
        $name: name,
        platform: Platform.OS,
      });
      mixpanel.track("Sign Up", {
        Email: email,
        Name: name,
      });

      // Reset screen timing for accurate duration tracking after registration
      console.log("User signed up, resetting screen timing");
      mixpanel.timeEvent("Change Screen");
    }

    return data;
  } catch (error) {
    console.error("Error signing up:", error.message);
    throw error;
  }
};

/**
 * Sign in with email and password
 * @param {string} email
 * @param {string} password
 * @returns {Promise<Object>} Auth response
 */
export const signIn = async (email, password) => {
  try {
    if (getNoInternet()) {
      throw new Error("No network connection");
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    if (data.user) {
      // Track the login
      mixpanel.identify(data.user.id);
      mixpanel.getPeople().set({
        $email: email,
        $name: data.user.user_metadata?.name,
        platform: Platform.OS,
      });
      mixpanel.track("Sign In", {
        Email: email,
      });

      // Reset screen timing for accurate duration tracking after authentication
      console.log("User signed in, resetting screen timing");
      mixpanel.timeEvent("Change Screen");
    }

    return data;
  } catch (error) {
    console.error("Error signing in:", error.message);
    throw error;
  }
};

/**
 * Sign out the current user
 * @returns {Promise<void>}
 */
export const signOut = async () => {
  try {
    if (getNoInternet()) {
      throw new Error("No network connection");
    }
    const user = await getCurrentUser();
    if (user) {
      mixpanel.track("Sign Out", {
        Email: user.email,
      });
    }

    // Clear all supabase listeners first
    // This is important to ensure no data leakage between users
    supabase.removeAllChannels();

    // Sign out from Supabase
    const { error } = await supabase.auth.signOut();
    if (error) throw error;

    // Reset Mixpanel tracking after successful logout
    mixpanel.reset();

    console.log("🔄 Supabase session cleared and channels removed");
  } catch (error) {
    console.error("Error signing out:", error.message);
    throw error;
  }
};

/**
 * Reset password for a user
 * @param {string} email
 * @returns {Promise<boolean>}
 */
export const resetPassword = async (email) => {
  try {
    if (getNoInternet()) {
      throw new Error("No network connection");
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw error;
    return true;
  } catch (error) {
    console.error("Error resetting password:", error.message);
    throw error;
  }
};

/**
 * Get the current session
 * @returns {Promise<Object|null>} Session object or null
 */
export const getSession = async () => {
  try {
    if (getNoInternet()) {
      throw new Error("No network connection");
    }
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  } catch (error) {
    console.error("Error getting session:", error.message);
    return null;
  }
};

/**
 * Subscribe to auth state changes
 * @param {Function} callback
 * @returns {Function} Unsubscribe function
 */
export const onAuthStateChange = (callback) => {
  return supabase.auth.onAuthStateChange(callback);
};

export default supabase;
