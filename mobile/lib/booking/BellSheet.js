import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions } from "react-native";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EASE_IN, EASE_OUT, spring } from "../motion";
import { useSettings } from "../../../src/settings-context";
import { useColors } from "../theme";

// нижний лист колокольчика (.bell-backdrop + .bell-sheet): затемнение, лист въезжает пружиной 0.32 с
export function BellSheet({ open, onClose, children }) {
  const c = useColors();
  const { t } = useSettings();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [shown, setShown] = useState(false);
  const y = useSharedValue(height);
  const fade = useSharedValue(0);
  // открыли — лист в дереве сразу (состояние из пропса — во время отрисовки, без лишнего прохода эффекта)
  if (open && !shown) setShown(true);

  useEffect(() => {
    if (open) {
      y.set(height);
      y.set(withTiming(0, spring(320)));
      fade.set(withTiming(1, { duration: 200, easing: EASE_OUT }));
    } else {
      fade.set(withTiming(0, { duration: 200, easing: EASE_IN }));
      y.set(withTiming(height, { duration: 260, easing: EASE_IN }, (done) => done && runOnJS(setShown)(false)));
    }
  }, [open, height, y, fade]);

  const back = useAnimatedStyle(() => ({ opacity: fade.value * 0.55 })); // rgba(15,20,35,.55) сайта
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: c.indigo }, back]} />
      <Pressable onPress={onClose} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={t("map.poi.close")} />
      <Animated.View
        accessibilityViewIsModal
        style={[{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "75%", maxWidth: 480, width: "100%", alignSelf: "center", borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: c.card, paddingTop: 16, paddingHorizontal: 16, paddingBottom: Math.max(20, insets.bottom) }, sheet]}
      >
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
      </Animated.View>
    </Modal>
  );
}
