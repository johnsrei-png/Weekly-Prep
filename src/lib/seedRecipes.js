// Starter recipes for a brand-new kitchen.

// ---- Seed recipe bank (used offline / as fallback) ------------------------
export const SEED_RECIPES = [
  { id: "r1", name: "Sheet-Pan Lemon Chicken", tags: ["dinner", "quick"], time: 40, servings: 4,
    ingredients: [
      { item: "chicken thighs", qty: 2, unit: "lb", cat: "meat" },
      { item: "lemon", qty: 2, unit: "", cat: "produce" },
      { item: "baby potatoes", qty: 1.5, unit: "lb", cat: "produce" },
      { item: "green beans", qty: 1, unit: "lb", cat: "produce" },
      { item: "olive oil", qty: 3, unit: "tbsp", cat: "pantry" },
      { item: "garlic", qty: 4, unit: "clove", cat: "produce" },
    ], steps: ["Toss everything with oil, garlic, lemon.", "Roast at 425°F for 35 min."] },
  { id: "r2", name: "Black Bean Tacos", tags: ["dinner", "vegetarian", "quick"], time: 25, servings: 4,
    ingredients: [
      { item: "black beans", qty: 2, unit: "can", cat: "pantry" },
      { item: "corn tortillas", qty: 12, unit: "", cat: "bakery" },
      { item: "avocado", qty: 2, unit: "", cat: "produce" },
      { item: "red onion", qty: 1, unit: "", cat: "produce" },
      { item: "cilantro", qty: 1, unit: "bunch", cat: "produce" },
      { item: "lime", qty: 2, unit: "", cat: "produce" },
      { item: "cheddar cheese", qty: 1, unit: "cup", cat: "dairy" },
    ], steps: ["Warm beans with spices.", "Fill tortillas, top with everything."] },
  { id: "r3", name: "Teriyaki Salmon Bowl", tags: ["dinner", "healthy"], time: 35, servings: 4,
    ingredients: [
      { item: "salmon fillet", qty: 1.5, unit: "lb", cat: "meat" },
      { item: "jasmine rice", qty: 2, unit: "cup", cat: "pantry" },
      { item: "broccoli", qty: 1, unit: "head", cat: "produce" },
      { item: "soy sauce", qty: 0.25, unit: "cup", cat: "pantry" },
      { item: "honey", qty: 3, unit: "tbsp", cat: "pantry" },
    ], steps: ["Glaze salmon, bake 15 min.", "Serve over rice with broccoli."] },
  { id: "r4", name: "Veggie Stir-Fry", tags: ["dinner", "vegetarian", "quick"], time: 20, servings: 4,
    ingredients: [
      { item: "tofu", qty: 14, unit: "oz", cat: "produce" },
      { item: "bell pepper", qty: 2, unit: "", cat: "produce" },
      { item: "snap peas", qty: 2, unit: "cup", cat: "produce" },
      { item: "carrots", qty: 3, unit: "", cat: "produce" },
      { item: "soy sauce", qty: 3, unit: "tbsp", cat: "pantry" },
      { item: "jasmine rice", qty: 2, unit: "cup", cat: "pantry" },
    ], steps: ["Sear tofu, add veg.", "Sauce and serve over rice."] },
  { id: "r5", name: "Greek Chicken Bowls", tags: ["dinner", "healthy"], time: 35, servings: 4,
    ingredients: [
      { item: "chicken breast", qty: 1.5, unit: "lb", cat: "meat" },
      { item: "cucumber", qty: 1, unit: "", cat: "produce" },
      { item: "cherry tomatoes", qty: 1, unit: "pint", cat: "produce" },
      { item: "feta cheese", qty: 1, unit: "cup", cat: "dairy" },
      { item: "quinoa", qty: 1.5, unit: "cup", cat: "pantry" },
      { item: "olive oil", qty: 3, unit: "tbsp", cat: "pantry" },
    ], steps: ["Grill chicken.", "Build bowls over quinoa."] },
];
