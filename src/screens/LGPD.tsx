import React from "react";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function TelaLGPD() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.container}>
        <Text style={styles.titulo}>Privacidade e LGPD</Text>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 80 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.texto}>
            Este aplicativo segue a Lei Geral de Proteção de Dados (LGPD).
            {"\n\n"}
            Seus dados são utilizados apenas para fins relacionados à hidratação
            esportiva e melhoria da experiência do usuário.
            {"\n\n"}
            Garantimos:
            {"\n"}• Segurança dos dados
            {"\n"}• Privacidade das informações
            {"\n"}• Transparência no uso dos dados
            {"\n"}• Possibilidade de exclusão da conta
            {"\n\n"}
            Ao utilizar o aplicativo, você concorda com nossa política de
            privacidade.
          </Text>
        </ScrollView>

        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[styles.setaVoltar, { bottom: Math.max(insets.bottom, 12) }]}
        >
          <Ionicons name="arrow-back-circle" size={46} color="#8B0000" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#fff",
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  titulo: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 14,
    color: "#8B0000",
  },
  texto: {
    fontSize: 16,
    lineHeight: 32,
    color: "#333",
    paddingRight: Platform.OS === "web" ? 0 : 4,
  },
  setaVoltar: {
    position: "absolute",
    alignSelf: "center",
  },
});