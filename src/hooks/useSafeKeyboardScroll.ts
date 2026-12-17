import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Keyboard, LayoutChangeEvent, Platform, ScrollView } from 'react-native';

/**
 * Reusable Safe Keyboard Pattern hook (ARCHITECTURE.md / AGENTS.md).
 * - Tracks real software keyboard height via Keyboard.addListener.
 * - Measures real field Y coordinates via onLayout (registerFieldLayout).
 * - Auto-scrolls both on focus AND immediately after keyboardHeight expands
 *   so inputs near the bottom of a ScrollView are never clamped behind the keyboard.
 */
export function useSafeKeyboardScroll(extraKeyboardPadding = 120, defaultBottomPadding = 40) {
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const fieldOffsetsRef = useRef<Record<string, number>>({});
  const focusedTargetYRef = useRef<number | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollToY = useCallback((y: number, delayMs = 120) => {
    const safeY = Math.max(0, y);
    focusedTargetYRef.current = safeY;
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: safeY,
        animated: true,
      });
    }, delayMs);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height || 0;
      setKeyboardHeight(h);
      // Re-scroll AFTER paddingBottom expands with the real keyboard height
      if (focusedTargetYRef.current !== null && h > 0) {
        const target = focusedTargetYRef.current;
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({
            y: target,
            animated: true,
          });
        }, 140);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      focusedTargetYRef.current = null;
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const registerFieldLayout = useCallback(
    (key: string) => (e: LayoutChangeEvent) => {
      fieldOffsetsRef.current[key] = e.nativeEvent.layout.y;
    },
    []
  );

  const handleFocusField = useCallback(
    (offsetY: number) => {
      scrollToY(offsetY, 120);
    },
    [scrollToY]
  );

  const handleFocusKey = useCallback(
    (key: string, topMargin = 80) => {
      const measuredY = fieldOffsetsRef.current[key];
      if (typeof measuredY === 'number') {
        scrollToY(Math.max(0, measuredY - topMargin), 120);
      }
    },
    [scrollToY]
  );

  const dynamicContentStyle = {
    paddingBottom:
      keyboardHeight > 0 ? keyboardHeight + extraKeyboardPadding : defaultBottomPadding,
    justifyContent: (keyboardHeight > 0 ? 'flex-start' : undefined) as 'flex-start' | undefined,
  };

  return {
    scrollViewRef,
    keyboardHeight,
    dynamicContentStyle,
    registerFieldLayout,
    handleFocusField,
    handleFocusKey,
  };
}
