import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { motion } from '@/theme';

const HOVER_OPACITY = 0.86;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Scale factor while pressed. Defaults to the design-system value. */
  scaleTo?: number;
  /** Trigger a light haptic on press. */
  haptic?: boolean;
};

/**
 * Base interactive primitive: subtle spring scale on press, a quiet fade on hover (web) + optional haptic.
 * Every tappable surface in the app builds on this.
 */
export function PressableScale({
  scaleTo = motion.pressScale,
  haptic = true,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  style,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }));
  const hover =
    Platform.OS === 'web' && !disabled
      ? {
          onHoverIn: () => opacity.set(withTiming(HOVER_OPACITY, { duration: motion.fast })),
          onHoverOut: () => opacity.set(withTiming(1, { duration: motion.fast })),
        }
      : {};

  return (
    <AnimatedPressable
      {...hover}
      {...rest}
      disabled={disabled}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, motion.spring));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, motion.spring));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) haptics.tap();
        onPress?.(e);
      }}
      style={[style, animatedStyle]}
    />
  );
}
