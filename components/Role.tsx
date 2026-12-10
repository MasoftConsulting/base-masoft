'use client';
import { createContext, useContext } from 'react';

// Rôle de l'utilisateur connecté, pour afficher ou masquer les boutons de modification.
// La vraie protection est côté serveur et dans la base : ceci n'est que l'affichage.
const EstAdmin = createContext(false);

export function RoleProvider({ admin, children }: { admin: boolean; children: React.ReactNode }) {
  return <EstAdmin.Provider value={admin}>{children}</EstAdmin.Provider>;
}

export const useEstAdmin = () => useContext(EstAdmin);
