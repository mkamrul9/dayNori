import { createContext, useContext } from 'react';
import { Image, Text, type ImageStyle, type StyleProp, type TextStyle } from 'react-native';
import { colors, resolveIconName, splitIconText } from '@daynori/design-tokens';
import { iconImages } from './iconImages.js';

/**
 * The colour an icon takes when it is not given one. A native image cannot inherit the colour of
 * the text around it, so the app and each button set this for what they contain.
 */
export const IconInk = createContext<string>(colors.light.text.primary);

export interface IconProps {
  name: string;
  size?: number;
  color?: string;
  label?: string;
  style?: StyleProp<ImageStyle>;
}

export function Icon({ name, size = 20, color, label, style }: IconProps) {
  const ink = useContext(IconInk);
  return (
    <Image
      source={iconImages[resolveIconName(name)]}
      resizeMode="contain"
      accessible={!!label}
      accessibilityLabel={label}
      accessibilityRole="image"
      importantForAccessibility={label ? 'yes' : 'no'}
      style={[{ width: size, height: size, tintColor: color ?? ink }, style]}
    />
  );
}

/** Inline images preserve native text flow; screen readers use the surrounding label. */
export function IconText({
  text,
  color,
  size = 18,
  textStyle,
}: {
  text: string;
  color?: string;
  size?: number;
  textStyle?: StyleProp<TextStyle>;
}) {
  return (
    <>
      {splitIconText(text).map((part, index) =>
        part.kind === 'text' ? (
          <Text key={index} style={[{ color, fontSize: size }, textStyle]}>
            {part.text}
          </Text>
        ) : (
          <Icon key={index} name={part.name} color={color} size={size} />
        )
      )}
    </>
  );
}
