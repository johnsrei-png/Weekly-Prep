import React from "react";
import CookMode from "../CookMode.jsx";
import { C } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Opens CookMode for a recipe or the prep plan.
export default function CookModeHost() {
  const {
    prepPlan, cook, setCook, togglePrepDone,
  } = useKitchen();
  if (!cook) return null;
  return (

<CookMode
  C={C}
  title={cook.title}
  steps={cook.steps}
  ingredients={cook.ingredients}
  listLabel={cook.listLabel}
  startAt={cook.startAt}
  done={cook.prep ? prepPlan?.done || {} : undefined}
  onToggleDone={cook.prep ? togglePrepDone : undefined}
  onClose={() => setCook(null)}
/>
  );
}
