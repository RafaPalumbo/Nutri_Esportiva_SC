import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fontSize, spacing } from "../theme";

interface Props {
  titulo: string;
}

export default function Header({ titulo }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        s.container,
        {
          paddingTop: Math.max(insets.top, spacing.sm),
        },
      ]}
    >
      <Image
        source={require("../../assets/logo.png")}
        style={s.logo}
        resizeMode="contain"
      />
      <Text style={s.titulo} numberOfLines={1}>
        {titulo}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    backgroundColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 3,
    borderBottomColor: colors.primary,
  },
  logo: {
    width: 30,
    height: 30,
    marginRight: spacing.sm,
  },
  titulo: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
    flexShrink: 1,
  },
});