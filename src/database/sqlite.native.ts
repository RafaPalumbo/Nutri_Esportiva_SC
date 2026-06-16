import * as SQLite from "expo-sqlite";

export function abrirBancoSqlite() {
  return SQLite.openDatabaseSync("deltah.db");
}
