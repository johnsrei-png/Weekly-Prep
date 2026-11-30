import { createContext, useContext } from "react";

// Shares useKitchenState()'s data and actions with every screen.
export const KitchenContext = createContext(null);
export const useKitchen = () => useContext(KitchenContext);
