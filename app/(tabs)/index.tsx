import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ONBOARDING_DONE_KEY } from '@/constants/onboarding-storage';

const RECORDING_MS = 5000;

export default function TrainScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [isRecording, setIsRecording] = useState(false);
  const recordingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current != null) {
        clearTimeout(recordingTimerRef.current);
      }
    };
  }, []);

  const onRecordPress = useCallback(() => {
    if (isRecording) return;
    setIsRecording(true);
    if (recordingTimerRef.current != null) clearTimeout(recordingTimerRef.current);
    recordingTimerRef.current = setTimeout(() => {
      setIsRecording(false);
      recordingTimerRef.current = null;
    }, RECORDING_MS);
  }, [isRecording]);

  const onResetOnboarding = useCallback(async () => {
    await AsyncStorage.removeItem(ONBOARDING_DONE_KEY);
    router.replace('/onboarding');
  }, []);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <Text style={styles.fallbackText}>Camera training runs on iOS and Android.</Text>
      </View>
    );
  }

  if (!permission?.granted) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <View style={styles.permissionBlock}>
          <Text style={styles.fallbackText}>Camera access is required for training.</Text>
          <Pressable style={styles.permissionBtn} onPress={() => void requestPermission()}>
            <Text style={styles.permissionBtnText}>Allow camera</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        mode="picture"
        active={isFocused}
      />

      <View style={styles.overlay} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset onboarding"
          hitSlop={10}
          onPress={() => void onResetOnboarding()}
          style={[styles.resetOnboardingBtn, { top: insets.top + 6, right: 12 }]}>
          <Text style={styles.resetOnboardingText}>Reset onboarding</Text>
        </Pressable>
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: isRecording }}
            disabled={isRecording}
            onPress={onRecordPress}
            style={({ pressed }) => [
              styles.recordBtn,
              isRecording && styles.recordBtnRecording,
              pressed && !isRecording && styles.recordBtnPressed,
            ]}>
            <Text style={[styles.recordLabel, isRecording && styles.recordLabelRecording]}>
              {isRecording ? 'Recording...' : 'Record'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  resetOnboardingBtn: {
    position: 'absolute',
    zIndex: 2,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  resetOnboardingText: {
    color: '#888',
    fontSize: 11,
    fontWeight: '400',
  },
  bottomBar: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  recordBtn: {
    minWidth: 200,
    paddingVertical: 18,
    paddingHorizontal: 36,
    borderRadius: 999,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordBtnPressed: {
    opacity: 0.9,
  },
  recordBtnRecording: {
    backgroundColor: '#888',
  },
  recordLabel: {
    color: '#000',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  recordLabelRecording: {
    color: '#fff',
  },
  fallbackText: {
    color: '#ccc',
    fontSize: 16,
    textAlign: 'center',
    paddingHorizontal: 28,
  },
  permissionBlock: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 20,
  },
  permissionBtn: {
    alignSelf: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#444',
  },
  permissionBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
