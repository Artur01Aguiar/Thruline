// Seletor de driver de storage.
// COFRE_STORAGE=local (padrao) usa arquivo JSON — roda sem credenciais.
// COFRE_STORAGE=supabase usa Postgres — pra ir remoto/multi-superficie.

import * as local from "./local.js";
import * as supabase from "./supabase.js";

const useSupabase = (process.env.COFRE_STORAGE ?? "local") === "supabase";
const driver = useSupabase ? supabase : local;

// memórias
export const saveContext = driver.saveContext;
export const saveMany = driver.saveMany;
export const searchContext = driver.searchContext;
export const listContext = driver.listContext;
export const getEntry = driver.getEntry;
export const getAllEntries = driver.getAllEntries;
export const updateEntry = driver.updateEntry;

// sessões
export const saveSession = driver.saveSession;
export const getSession = driver.getSession;
export const listSessions = driver.listSessions;
export const searchSessions = driver.searchSessions;
export const updateSession = driver.updateSession;
export const deleteSession = driver.deleteSession;
