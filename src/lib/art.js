import { EggFried, Salad, Soup, Fish, Drumstick, Beef, Sandwich, Pizza, Cookie, Croissant, CupSoda, Apple, Carrot, CookingPot, Wheat, Coffee, Utensils } from "lucide-react";

// ---- Recipe art: a colored tile with an illustration for the kind of dish ----
// Picked from the recipe name first (dish words beat proteins: "chicken salad" is a salad),
// then the main protein in the ingredients, then the meal type. Always accurate, no photos needed.
export const ART = {
  egg:      { icon: EggFried,  bg: ["#FFF3C4", "#FFE08A"], fg: "#9A6400" },
  oats:     { icon: Wheat,     bg: ["#F6EBDC", "#EBD6B8"], fg: "#8A5A2B" },
  bakery:   { icon: Croissant, bg: ["#FBE9D7", "#F3D2AE"], fg: "#99551F" },
  salad:    { icon: Salad,     bg: ["#E3F4DF", "#C6E8BE"], fg: "#2F6B2A" },
  soup:     { icon: Soup,      bg: ["#FFE6D5", "#FFCBA8"], fg: "#A4441A" },
  wrap:     { icon: Sandwich,  bg: ["#FFEBD0", "#FFD39E"], fg: "#9A5410" },
  pizza:    { icon: Pizza,     bg: ["#FFE1D9", "#FFC1B0"], fg: "#A83A22" },
  pasta:    { icon: CookingPot,bg: ["#FCEFD6", "#F5DBA6"], fg: "#8E5D10" },
  fish:     { icon: Fish,      bg: ["#DDEEFB", "#BBDCF5"], fg: "#1D5F8F" },
  poultry:  { icon: Drumstick, bg: ["#FCE8D2", "#F6CFA3"], fg: "#94531A" },
  meat:     { icon: Beef,      bg: ["#FADDDB", "#F2BBB6"], fg: "#952B24" },
  drink:    { icon: CupSoda,   bg: ["#F1E4FA", "#E0C7F3"], fg: "#6B2E94" },
  coffee:   { icon: Coffee,    bg: ["#EFE3D8", "#DEC6B0"], fg: "#6B4226" },
  sweet:    { icon: Cookie,    bg: ["#FBE3EE", "#F5C4DA"], fg: "#9B2C5E" },
  fruit:    { icon: Apple,     bg: ["#FDE2E2", "#F9C2C2"], fg: "#A12A2A" },
  veg:      { icon: Carrot,    bg: ["#FFE9D6", "#FFD0A8"], fg: "#A8501A" },
  dish:     { icon: Utensils,  bg: ["#E5F2EB", "#C9E5D5"], fg: "#00693E" },
};
export const ART_RULES = [
  ["egg",    /\b(eggs?|omelet+e?s?|frittatas?|quiches?|scramble|shakshuka|egg bites)\b/],
  ["drink",  /\b(smoothies?|shakes?|juice|lemonade|latte)\b/],
  ["coffee", /\b(coffee|cold brew|espresso)\b/],
  ["oats",   /\b(oats?|oatmeal|porridge|granola|chia|cereal|yogurt|parfait)\b/],
  ["bakery", /\b(pancakes?|waffles?|french toast|toast|muffins?|biscuits?|scones?|bagels?|bread|croissants?)\b/],
  ["sweet",  /\b(cookies?|brownies?|cakes?|cupcakes?|bars?|energy balls?|desserts?|pudding|cobbler|fudge|apple pie|pumpkin pie)\b/],
  ["salad",  /\b(salads?|slaw|poke)\b/],
  ["soup",   /\b(soups?|chili|stew|chowder|curry|bisque|ramen|pho|gumbo)\b/],
  ["pizza",  /\b(pizzas?|flatbreads?|calzones?)\b/],
  ["wrap",   /\b(tacos?|burritos?|quesadillas?|fajitas?|enchiladas?|wraps?|sandwich(es)?|burgers?|sliders?|pitas?|subs?|melts?|gyros?)\b/],
  ["pasta",  /\b(pasta|spaghetti|penne|lasagna|mac|noodles?|lo mein|alfredo|ziti|gnocchi|risotto|casserole)\b/],
  ["fish",   /\b(fish|salmon|tuna|cod|tilapia|shrimp|prawns?|halibut|seafood|crab|scallops?|mahi)\b/],
  ["poultry",/\b(chicken|turkey|wings?|drumsticks?)\b/],
  ["meat",   /\b(beef|steak|pork|sausage|meatballs?|bacon|ham|lamb|brisket|ribs?|meatloaf|chorizo)\b/],
  ["fruit",  /\b(fruit|apples?|berries|berry|bananas?|peach(es)?|mango)\b/],
  ["veg",    /\b(veggies?|vegetables?|roasted|stir.?fry|cauliflower|broccoli|zucchini|squash|sweet potato(es)?|tofu)\b/],
];
export function recipeArt(r, mealOf) {
  const name = String(r?.name || "").toLowerCase();
  for (const [key, re] of ART_RULES) if (re.test(name)) return ART[key];
  const ingr = (r?.ingredients || []).map((i) => String(i.item || "").toLowerCase()).join(" | ");
  for (const key of ["fish", "poultry", "meat", "egg"]) {
    const rule = ART_RULES.find(([k]) => k === key);
    if (rule && rule[1].test(ingr)) return ART[key];
  }
  const meal = mealOf ? mealOf(r) : "dinner";
  return meal === "breakfast" ? ART.bakery : meal === "lunch" ? ART.salad : (r?.tags || []).includes("snack") ? ART.fruit : ART.dish;
}
