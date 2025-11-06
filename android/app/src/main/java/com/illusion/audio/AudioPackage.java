// android/app/src/main/java/com/illusion/audio/AudioPackage.java

/**
 * AudioPackage.java
 * Native module package for handling audio functionality in the React Native app
 * 
 * This package registers the AudioManager native module which provides audio recording
 * and WebSocket streaming capabilities to the JavaScript side.
 *
 * Key responsibilities:
 * - Creates and registers the AudioManager native module
 * - Implements ReactPackage interface to integrate with React Native
 * - Returns empty ViewManager list since this package doesn't handle UI components
 */

package com.illusion.audio;

import androidx.annotation.NonNull;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class AudioPackage implements ReactPackage {
    @NonNull
    @Override
    public List<NativeModule> createNativeModules(@NonNull ReactApplicationContext reactContext) {
        List<NativeModule> modules = new ArrayList<>();
        modules.add(new AudioManager(reactContext));
        return modules;
    }

    @NonNull
    @Override
    public List<ViewManager> createViewManagers(@NonNull ReactApplicationContext reactContext) {
        return Collections.emptyList();
    }
}