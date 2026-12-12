export const productDefaultValues = {
  productName: "",
  masterSku: "",
  sku: "",
  marketplace: ["All"] as string[],
  brand: "",
  category: "",
  subCategory: "",
  unit: "Pcs",
  sizeList: "",
  colors: [] as string[],
  gender: "",
  referenceParty: "",
  description: "",
  asin: "",
  rackAddress: "",
  generateBarcode: "No",
  mrp: "",
  mfgMonth: "",
  hsnCode: "",
  gstRate: 5,

  // Kardex details
  productCost: 0,
  dealerRate: 0,
  retailRate: 0,
  openingStock: 0,
  reorderLevelStock: 0,
  minimumStock: 0,
  productPoints: 1,
  isPaired: false,
  availability: "Public",

  isActive: true,
  attributes: [
    { attributeName: "Colour", attributeValue: "" },
    { attributeName: "Size", attributeValue: "" },
  ],
};

export interface OptionItem {
  label: string;
  value: string;
}

export const defaultMarketplaceOptions: OptionItem[] = [];

export const marketplaceOptions = defaultMarketplaceOptions;

export const brandOptions: OptionItem[] = [];

export const unitOptions: OptionItem[] = [];

export const genderOptions: OptionItem[] = [
  { label: "Man", value: "Man" },
  { label: "Women", value: "Women" },
  { label: "Boy", value: "Boy" },
  { label: "Girl", value: "Girl" },
  { label: "Unisex", value: "Unisex" },
];

export const gstOptions: OptionItem[] = [];

export const availabilityOptions: OptionItem[] = [
  { label: "Public", value: "Public" },
  { label: "Private", value: "Private" },
  { label: "Semi-Private", value: "Semi-Private" },
  { label: "Wholesale", value: "Wholesale" },
];

export const rackAddressOptions: OptionItem[] = [];

export interface ColorPreset {
  name: string;
  hex: string;
}

export const defaultColorPresets: ColorPreset[] = [
  { name: "White", hex: "#FFFFFF" },
  { name: "Black", hex: "#000000" },
  { name: "Green", hex: "#10B981" },
  { name: "Red", hex: "#EF4444" },
  { name: "Sky-blue", hex: "#38BDF8" },
  { name: "Cream", hex: "#FFFDD0" },
  { name: "Pink", hex: "#EC4899" },
  { name: "Maroon", hex: "#800000" },
  { name: "Blue", hex: "#3B82F6" },
  { name: "Navy blue", hex: "#1E3A8A" },
  { name: "Gold", hex: "#EAB308" },
  { name: "Clear", hex: "#E5E7EB" },
  { name: "Silver", hex: "#9CA3AF" },
  { name: "Brown", hex: "#78350F" },
  { name: "Teal", hex: "#0D9488" },
  { name: "Magenta", hex: "#D946EF" },
  { name: "Yellow", hex: "#FBBF24" },
  { name: "Grey", hex: "#6B7280" },
  { name: "Charcoal", hex: "#374151" },
  { name: "Beige", hex: "#D2B48C" },
  { name: "Olive", hex: "#556B2F" },
  { name: "Orange", hex: "#F97316" },
  { name: "Purple", hex: "#8B5CF6" },
];

export const defaultAlphaSizes: string[] = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "4XL",
];

export const defaultNumericSizes: string[] = [
  "28",
  "30",
  "32",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
  "48"
];

export const defaultShoeSizes: string[] = [
  "UK 5",
  "UK 6",
  "UK 7",
  "UK 8",
  "UK 9",
  "UK 10",
  "UK 11",
  "UK 12",
];

export const getSizeRank = (sz: string, definedSizes: string[] = []): number => {
  const clean = String(sz || "").trim().toLowerCase();
  if (!clean) return 9999;

  // 1. User-defined sequence (e.g. from sizeList "28, XL, 40")
  const definedIdx = definedSizes.findIndex(
    (d) => String(d || "").trim().toLowerCase() === clean
  );
  if (definedIdx !== -1) {
    return definedIdx;
  }

  // 2. Numeric fallback if pure numbers (e.g. 26, 28, 30)
  const num = Number(clean);
  if (!isNaN(num)) {
    return 1000 + num;
  }

  // 3. Fallback position for other custom sizes
  return 2000;
};

export const sortSizes = (sizes: string[], definedSizes: string[] = []): string[] => {
  return [...sizes].sort((a, b) => {
    const rankA = getSizeRank(a, definedSizes);
    const rankB = getSizeRank(b, definedSizes);
    if (rankA !== rankB) return rankA - rankB;
    return a.localeCompare(b);
  });
};

export interface CategoryOption {
  label: string;
  value: string;
}

export const productCategoryOptions: CategoryOption[] = [
  { label: "Clothing", value: "Clothing" },
  { label: "Electronics", value: "Electronics" },
  { label: "Mobiles", value: "Mobiles" },
  { label: "Computers", value: "Computers" },
  { label: "Home", value: "Home" },
  { label: "Kitchen", value: "Kitchen" },
  { label: "Furniture", value: "Furniture" },
  { label: "Beauty", value: "Beauty" },
  { label: "Personal Care", value: "Personal Care" },
  { label: "Health", value: "Health" },
  { label: "Grocery", value: "Grocery" },
  { label: "Baby Products", value: "Baby Products" },
  { label: "Toys", value: "Toys" },
  { label: "Games", value: "Games" },
  { label: "Sports", value: "Sports" },
  { label: "Fitness", value: "Fitness" },
  { label: "Footwear", value: "Footwear" },
  { label: "Bags", value: "Bags" },
  { label: "Automotive", value: "Automotive" },
  { label: "Jewellery", value: "Jewellery" },
  { label: "Watches", value: "Watches" },
  { label: "Books", value: "Books" },
  { label: "Stationery", value: "Stationery" },
  { label: "Office Supplies", value: "Office Supplies" },
  { label: "Pet Supplies", value: "Pet Supplies" },
  { label: "Luggage", value: "Luggage" },
  { label: "Travel Accessories", value: "Travel Accessories" },
  { label: "Musical Instruments", value: "Musical Instruments" },
  { label: "Video Games", value: "Video Games" },
  { label: "Garden", value: "Garden" },
  { label: "Outdoor", value: "Outdoor" },
  { label: "Tools", value: "Tools" },
  { label: "Home Improvement", value: "Home Improvement" },
  { label: "Industrial Supplies", value: "Industrial Supplies" },
  { label: "Cameras", value: "Cameras" },
  { label: "Home Decor", value: "Home Decor" },
  { label: "Home Furnishing", value: "Home Furnishing" },
  { label: "Kitchen Dining", value: "Kitchen Dining" },
  { label: "Appliances", value: "Appliances" },
  { label: "Sneakers", value: "Sneakers" },
  { label: "Activewear", value: "Activewear" },
  { label: "Innerwear", value: "Innerwear" },
  { label: "Loungewear", value: "Loungewear" },
  { label: "Dress Materials", value: "Dress Materials" },
  { label: "Ethnic Wear", value: "Ethnic Wear" },
  { label: "Western Wear", value: "Western Wear" },
  { label: "Baby Care", value: "Baby Care" },
  { label: "Daily Essentials", value: "Daily Essentials" },
  { label: "Entertainment", value: "Entertainment" },
];

export const subCategoryOptions: OptionItem[] = [];

const CLOTHING_SUBCATEGORIES: OptionItem[] = [
  { label: "Pant", value: "Pant" },
  { label: "Cargo", value: "Cargo" },
  { label: "Top", value: "Top" },
  { label: "T-Shirt", value: "T-Shirt" },
  { label: "Trousers", value: "Trousers" },
  { label: "Jeans", value: "Jeans" },
  { label: "Shirt", value: "Shirt" },
  { label: "Crop Top", value: "Crop Top" },
  { label: "Tank Top", value: "Tank Top" },
  { label: "Kurti", value: "Kurti" },
  { label: "Kurta", value: "Kurta" },
  { label: "Kurta Set", value: "Kurta Set" },
  { label: "Dress", value: "Dress" },
  { label: "Maxi Dress", value: "Maxi Dress" },
  { label: "Midi Dress", value: "Midi Dress" },
  { label: "Mini Dress", value: "Mini Dress" },
  { label: "Skirt", value: "Skirt" },
  { label: "Saree", value: "Saree" },
  { label: "Lehenga", value: "Lehenga" },
  { label: "Blouse", value: "Blouse" },
  { label: "Dupatta", value: "Dupatta" },
  { label: "Ethnic Wear", value: "Ethnic Wear" },
  { label: "Co-ord Set", value: "Co-ord Set" },
  { label: "Jumpsuit & Romper", value: "Jumpsuit & Romper" },
  { label: "Palazzo", value: "Palazzo" },
  { label: "Leggings", value: "Leggings" },
  { label: "Jeggings", value: "Jeggings" },
  { label: "Track Pant", value: "Track Pant" },
  { label: "Jogger", value: "Jogger" },
  { label: "Chinos", value: "Chinos" },
  { label: "Shorts", value: "Shorts" },
  { label: "Jacket", value: "Jacket" },
  { label: "Denim Jacket", value: "Denim Jacket" },
  { label: "Hoodie", value: "Hoodie" },
  { label: "Sweatshirt", value: "Sweatshirt" },
  { label: "Sweater & Cardigan", value: "Sweater & Cardigan" },
  { label: "Blazer & Coat", value: "Blazer & Coat" },
  { label: "Shrug", value: "Shrug" },
  { label: "Nightwear & Pyjama", value: "Nightwear & Pyjama" },
  { label: "Innerwear & Loungewear", value: "Innerwear & Loungewear" },
  { label: "Sportswear & Activewear", value: "Sportswear & Activewear" },
  { label: "Swimwear", value: "Swimwear" },
  { label: "Maternity Wear", value: "Maternity Wear" },
];

export const SUBCATEGORY_BY_CATEGORY: Record<string, OptionItem[]> = {
  clothing: CLOTHING_SUBCATEGORIES,
  "clothing & apparel": CLOTHING_SUBCATEGORIES,
  apparel: CLOTHING_SUBCATEGORIES,
  dress: [
    { label: "A-Line Dress", value: "A-Line Dress" },
    { label: "Bodycon Dress", value: "Bodycon Dress" },
    { label: "Maxi Dress", value: "Maxi Dress" },
    { label: "Midi Dress", value: "Midi Dress" },
    { label: "Mini Dress", value: "Mini Dress" },
    { label: "Wrap Dress", value: "Wrap Dress" },
    { label: "Shirt Dress", value: "Shirt Dress" },
    { label: "Sundress", value: "Sundress" },
    { label: "Party Dress", value: "Party Dress" },
    { label: "Gown", value: "Gown" },
  ],
  "ethnic wear": [
    { label: "Kurti", value: "Kurti" },
    { label: "Kurta Set", value: "Kurta Set" },
    { label: "Saree", value: "Saree" },
    { label: "Lehenga Choli", value: "Lehenga Choli" },
    { label: "Salwar Suit", value: "Salwar Suit" },
    { label: "Anarkali", value: "Anarkali" },
    { label: "Sharara Set", value: "Sharara Set" },
    { label: "Dupatta", value: "Dupatta" },
    { label: "Sherwani", value: "Sherwani" },
    { label: "Nehru Jacket", value: "Nehru Jacket" },
  ],
  "kurti & kurta": [
    { label: "Straight Kurti", value: "Straight Kurti" },
    { label: "Anarkali Kurti", value: "Anarkali Kurti" },
    { label: "A-Line Kurti", value: "A-Line Kurti" },
    { label: "Kurta Pant Set", value: "Kurta Pant Set" },
    { label: "Kurta Palazzo Set", value: "Kurta Palazzo Set" },
    { label: "Short Kurti", value: "Short Kurti" },
  ],
  "kids wear": [
    { label: "T-Shirt", value: "T-Shirt" },
    { label: "Frock & Dress", value: "Frock & Dress" },
    { label: "Co-ord Set", value: "Co-ord Set" },
    { label: "Jeans & Pant", value: "Jeans & Pant" },
    { label: "Shorts", value: "Shorts" },
    { label: "Ethnic Wear", value: "Ethnic Wear" },
    { label: "Nightwear", value: "Nightwear" },
    { label: "Winterwear", value: "Winterwear" },
  ],
  "footwear & shoes": [
    { label: "Sneakers", value: "Sneakers" },
    { label: "Running Shoes", value: "Running Shoes" },
    { label: "Casual Shoes", value: "Casual Shoes" },
    { label: "Formal Shoes", value: "Formal Shoes" },
    { label: "Heels", value: "Heels" },
    { label: "Flats & Ballerinas", value: "Flats & Ballerinas" },
    { label: "Sandals & Floaters", value: "Sandals & Floaters" },
    { label: "Slippers & Flip Flops", value: "Slippers & Flip Flops" },
    { label: "Boots", value: "Boots" },
    { label: "Loafers", value: "Loafers" },
    { label: "Ethnic Footwear / Jutti", value: "Ethnic Footwear / Jutti" },
    { label: "Sports Shoes", value: "Sports Shoes" },
  ],
  "electronics & gadgets": [
    { label: "Smartphones", value: "Smartphones" },
    { label: "Earbuds & Headphones", value: "Earbuds & Headphones" },
    { label: "Smartwatches", value: "Smartwatches" },
    { label: "Power Banks", value: "Power Banks" },
    { label: "Chargers & Cables", value: "Chargers & Cables" },
    { label: "Mobile Cases & Covers", value: "Mobile Cases & Covers" },
    { label: "Speakers", value: "Speakers" },
    { label: "Computer Accessories", value: "Computer Accessories" },
    { label: "Cameras & Accessories", value: "Cameras & Accessories" },
  ],
  "bags, wallets & luggage": [
    { label: "Handbag", value: "Handbag" },
    { label: "Tote Bag", value: "Tote Bag" },
    { label: "Sling Bag", value: "Sling Bag" },
    { label: "Backpack", value: "Backpack" },
    { label: "Clutch & Potli", value: "Clutch & Potli" },
    { label: "Wallet", value: "Wallet" },
    { label: "Laptop Bag", value: "Laptop Bag" },
    { label: "Duffle Bag", value: "Duffle Bag" },
    { label: "Trolley & Suitcase", value: "Trolley & Suitcase" },
  ],
  "jewellery & watches": [
    { label: "Earrings", value: "Earrings" },
    { label: "Necklace & Pendant", value: "Necklace & Pendant" },
    { label: "Bangles & Bracelets", value: "Bangles & Bracelets" },
    { label: "Rings", value: "Rings" },
    { label: "Anklets", value: "Anklets" },
    { label: "Mangalsutra", value: "Mangalsutra" },
    { label: "Bridal Set", value: "Bridal Set" },
    { label: "Analog Watch", value: "Analog Watch" },
    { label: "Digital Watch", value: "Digital Watch" },
  ],
  "beauty & personal care": [
    { label: "Skincare", value: "Skincare" },
    { label: "Haircare", value: "Haircare" },
    { label: "Makeup & Lipstick", value: "Makeup & Lipstick" },
    { label: "Perfume & Fragrance", value: "Perfume & Fragrance" },
    { label: "Grooming & Trimmers", value: "Grooming & Trimmers" },
    { label: "Bath & Body", value: "Bath & Body" },
  ],
  "home & kitchen": [
    { label: "Bedsheets & Bedding", value: "Bedsheets & Bedding" },
    { label: "Curtains", value: "Curtains" },
    { label: "Cushions & Covers", value: "Cushions & Covers" },
    { label: "Kitchen Storage", value: "Kitchen Storage" },
    { label: "Cookware", value: "Cookware" },
    { label: "Home Decor", value: "Home Decor" },
    { label: "Lighting & Lamps", value: "Lighting & Lamps" },
    { label: "Cleaning Supplies", value: "Cleaning Supplies" },
  ],
  "sports & fitness": [
    { label: "Gym Wear", value: "Gym Wear" },
    { label: "Yoga Mats", value: "Yoga Mats" },
    { label: "Dumbbells & Weights", value: "Dumbbells & Weights" },
    { label: "Cricket & Badminton", value: "Cricket & Badminton" },
    { label: "Fitness Trackers", value: "Fitness Trackers" },
    { label: "Water Bottles & Shakers", value: "Water Bottles & Shakers" },
  ],
  "baby & kids care": [
    { label: "Diapers & Wipes", value: "Diapers & Wipes" },
    { label: "Baby Clothing", value: "Baby Clothing" },
    { label: "Feeding & Nursing", value: "Feeding & Nursing" },
    { label: "Baby Gear & Strollers", value: "Baby Gear & Strollers" },
    { label: "Baby Bath & Skin", value: "Baby Bath & Skin" },
  ],
  "toys & games": [
    { label: "Soft Toys", value: "Soft Toys" },
    { label: "Educational Toys", value: "Educational Toys" },
    { label: "Board Games & Puzzles", value: "Board Games & Puzzles" },
    { label: "Action Figures", value: "Action Figures" },
    { label: "Remote Control Toys", value: "Remote Control Toys" },
  ],
  "health & wellness": [
    { label: "Vitamins & Supplements", value: "Vitamins & Supplements" },
    { label: "Protein & Nutrition", value: "Protein & Nutrition" },
    { label: "Medical Devices", value: "Medical Devices" },
    { label: "Ayurvedic & Herbal", value: "Ayurvedic & Herbal" },
  ],
  "books & stationery": [
    { label: "Notebooks & Diaries", value: "Notebooks & Diaries" },
    { label: "Pens & Art Supplies", value: "Pens & Art Supplies" },
    { label: "Books", value: "Books" },
    { label: "School Bags & Boxes", value: "School Bags & Boxes" },
  ],
  automotive: [
    { label: "Car Accessories", value: "Car Accessories" },
    { label: "Bike Accessories", value: "Bike Accessories" },
    { label: "Helmets & Riding Gear", value: "Helmets & Riding Gear" },
    { label: "Car Care & Cleaning", value: "Car Care & Cleaning" },
  ],
  "pet supplies": [
    { label: "Dog Food & Treats", value: "Dog Food & Treats" },
    { label: "Cat Food & Litter", value: "Cat Food & Litter" },
    { label: "Pet Toys & Collars", value: "Pet Toys & Collars" },
    { label: "Pet Grooming", value: "Pet Grooming" },
  ],
  "office products": [
    { label: "Desk Organizers", value: "Desk Organizers" },
    { label: "Printers & Paper", value: "Printers & Paper" },
    { label: "Packaging Materials", value: "Packaging Materials" },
    { label: "Barcode Labels & Ribbons", value: "Barcode Labels & Ribbons" },
  ],
};

export function getSubCategoryOptionsForCategory(category: string): OptionItem[] {
  const key = String(category || "").trim().toLowerCase();
  if (!key) {
    return CLOTHING_SUBCATEGORIES;
  }
  if (SUBCATEGORY_BY_CATEGORY[key]) {
    return SUBCATEGORY_BY_CATEGORY[key];
  }
  if (
    key.includes("cloth") ||
    key.includes("apparel") ||
    key.includes("wear") ||
    key.includes("top") ||
    key.includes("shirt") ||
    key.includes("pant") ||
    key.includes("jeans") ||
    key.includes("cargo") ||
    key.includes("saree") ||
    key.includes("kurti") ||
    key.includes("jacket") ||
    key.includes("hoodie")
  ) {
    return CLOTHING_SUBCATEGORIES;
  }
  if (key.includes("shoe") || key.includes("foot")) {
    return SUBCATEGORY_BY_CATEGORY["footwear & shoes"];
  }
  if (key.includes("bag") || key.includes("wallet") || key.includes("luggage")) {
    return SUBCATEGORY_BY_CATEGORY["bags, wallets & luggage"];
  }
  if (key.includes("jewel") || key.includes("watch")) {
    return SUBCATEGORY_BY_CATEGORY["jewellery & watches"];
  }
  if (key.includes("electr") || key.includes("gadget")) {
    return SUBCATEGORY_BY_CATEGORY["electronics & gadgets"];
  }
  if (key.includes("beauty") || key.includes("care")) {
    return SUBCATEGORY_BY_CATEGORY["beauty & personal care"];
  }
  if (key.includes("home") || key.includes("kitchen")) {
    return SUBCATEGORY_BY_CATEGORY["home & kitchen"];
  }
  if (key.includes("sport") || key.includes("fit")) {
    return SUBCATEGORY_BY_CATEGORY["sports & fitness"];
  }
  return CLOTHING_SUBCATEGORIES;
}

export const categoryOptions: CategoryOption[] = productCategoryOptions.filter(
  (opt) => opt.value !== "other"
);

export const CATEGORY_DEFAULT_ATTRIBUTES: Record<string, [string, string]> = {
  clothing: ["Colour", "Size"],
  "clothing & apparel": ["Colour", "Size"],
  apparel: ["Colour", "Size"],
  footwear: ["Colour", "Size"],
  "footwear & shoes": ["Colour", "Size"],
  shoes: ["Colour", "Size"],
  electronics: ["Colour", "Storage"],
  "electronics & gadgets": ["Colour", "Storage"],
  "bags & luggage": ["Colour", "Capacity"],
  "bags, wallets & luggage": ["Colour", "Capacity"],
  "jewelry & watches": ["Material", "Colour"],
  "jewellery & watches": ["Material", "Colour"],
  "beauty & personal care": ["Volume", "Shade"],
  "home & kitchen": ["Colour", "Material"],
  "sports & fitness": ["Colour", "Size"],
  "sports, fitness & outdoors": ["Colour", "Size"],
  "baby & kids": ["Colour", "Size"],
  "baby & kids care": ["Colour", "Size"],
  "toys & games": ["Age Group", "Colour"],
  "health & wellness": ["Form", "Net Quantity"],
  "grocery & gourmet": ["Weight", "Flavour"],
  "grocery & gourmet foods": ["Weight", "Flavour"],
  "books & stationery": ["Format", "Language"],
  "automotive & tools": ["Model", "Colour"],
  "automotive & accessories": ["Model", "Colour"],
  "pet supplies": ["Size", "Pet Type"],
  "office products": ["Colour", "Pack Size"],
  "office products & supplies": ["Colour", "Pack Size"],
  trousers: ["Colour", "Size"],
  "co ord set": ["Colour", "Size"],
  accessories: ["Colour", "Material"],
  default: ["Colour", "Size"],
};

export const getDefaultAttributesForCategory = (category?: string): [string, string] => {
  if (!category) return ["Colour", "Size"];
  const trimmed = category.trim().toLowerCase();
  if (CATEGORY_DEFAULT_ATTRIBUTES[trimmed]) {
    return CATEGORY_DEFAULT_ATTRIBUTES[trimmed];
  }
  return ["Colour", "Size"];
};

export const CATEGORY_SUGGESTED_ATTRIBUTES: Record<string, string[]> = {
  clothing: [
    "Fabric",
    "Fit",
    "Pattern",
    "Sleeve Length",
    "Neck Type",
    "Occasion",
    "Length",
    "Waist Rise",
    "Care Instructions",
  ],
  "clothing & apparel": [
    "Fabric",
    "Fit",
    "Pattern",
    "Sleeve Length",
    "Neck Type",
    "Occasion",
    "Length",
    "Waist Rise",
    "Care Instructions",
  ],
  footwear: [
    "Upper Material",
    "Sole Material",
    "Closure Type",
    "Toe Shape",
    "Heel Type",
    "Occasion",
  ],
  "footwear & shoes": [
    "Upper Material",
    "Sole Material",
    "Closure Type",
    "Toe Shape",
    "Heel Type",
    "Occasion",
  ],
  electronics: [
    "Storage",
    "RAM",
    "Model Name",
    "Battery Capacity",
    "Screen Size",
    "Connectivity",
    "Processor",
    "Warranty",
  ],
  "electronics & gadgets": [
    "Storage",
    "RAM",
    "Model Name",
    "Battery Capacity",
    "Screen Size",
    "Connectivity",
    "Processor",
    "Warranty",
  ],
  "bags & luggage": [
    "Capacity",
    "Material",
    "Type",
    "Compartments",
    "Water Resistance",
    "Closure",
    "Dimensions",
  ],
  "bags, wallets & luggage": [
    "Capacity",
    "Material",
    "Type",
    "Compartments",
    "Water Resistance",
    "Closure",
    "Dimensions",
  ],
  "jewelry & watches": [
    "Material",
    "Strap Material",
    "Dial Colour",
    "Display Type",
    "Water Resistance",
    "Plating",
    "Occasion",
  ],
  "jewellery & watches": [
    "Material",
    "Strap Material",
    "Dial Colour",
    "Display Type",
    "Water Resistance",
    "Plating",
    "Occasion",
  ],
  "beauty & personal care": [
    "Volume",
    "Skin Type",
    "Form",
    "Fragrance",
    "Benefits",
    "SPF",
    "Finish",
  ],
  "home & kitchen": [
    "Material",
    "Dimensions",
    "Capacity",
    "Pattern",
    "Thread Count",
    "Care Instructions",
  ],
  "sports & fitness": [
    "Sport Type",
    "Material",
    "Weight",
    "Resistance",
    "Skill Level",
  ],
  "baby & kids": [
    "Age Group",
    "Fabric",
    "Material",
    "Pattern",
    "Closure",
    "Safety Standard",
  ],
  "baby & kids care": [
    "Age Group",
    "Fabric",
    "Material",
    "Pattern",
    "Closure",
    "Safety Standard",
  ],
  "toys & games": [
    "Age Group",
    "Material",
    "Skillset",
    "Battery Operated",
    "Pieces Count",
    "Character",
  ],
  "health & wellness": [
    "Form",
    "Net Quantity",
    "Flavour",
    "Diet Type",
    "Dosage",
    "Shelf Life",
  ],
  "grocery & gourmet": [
    "Weight",
    "Flavour",
    "Diet Type",
    "Package Type",
    "Shelf Life",
  ],
  "grocery & gourmet foods": [
    "Weight",
    "Flavour",
    "Diet Type",
    "Package Type",
    "Shelf Life",
  ],
  "books & stationery": [
    "Format",
    "Language",
    "Author",
    "Publisher",
    "Number of Pages",
    "Ruling Type",
  ],
  "automotive & tools": [
    "Vehicle Compatibility",
    "Material",
    "Model Year",
    "Part Number",
    "Position",
    "Warranty",
  ],
  "automotive & accessories": [
    "Vehicle Compatibility",
    "Material",
    "Model Year",
    "Part Number",
    "Position",
    "Warranty",
  ],
  "pet supplies": [
    "Pet Type",
    "Life Stage",
    "Breed Size",
    "Flavour",
    "Net Weight",
    "Material",
  ],
  "office products": [
    "Pack Size",
    "Dimensions",
    "Material",
    "Ink Color",
    "Brand",
  ],
  "office products & supplies": [
    "Pack Size",
    "Dimensions",
    "Material",
    "Ink Color",
    "Brand",
  ],
  trousers: ["Fabric", "Fit", "Waist Rise", "Pattern", "Length", "Care Instructions"],
  "co ord set": ["Fabric", "Fit", "Pattern", "Sleeve Length", "Neck Type", "Occasion"],
  accessories: ["Material", "Type", "Pattern", "Closure", "Occasion"],
  default: ["Material", "Model", "Type", "Weight", "Dimensions"],
};

export interface CategoryAttributeConfig {
  hasColors: boolean;
  colorsLabel: string;
  hasGender: boolean;
  genderLabel: string;
  hasSizeList: boolean;
  sizeLabel: string;
  defaultAttributes: Array<{ attributeName: string; attributeValue: string }>;
  suggestedAttributes: string[];
}

export const CATEGORY_ATTRIBUTE_CONFIGS: Record<string, CategoryAttributeConfig> = {
  clothing: {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Size List",
    defaultAttributes: [],
    suggestedAttributes: [
      "Fabric",
      "Fit",
      "Pattern",
      "Sleeve Length",
      "Neck Type",
      "Occasion",
      "Length",
      "Waist Rise",
    ],
  },
  "clothing & apparel": {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Size List",
    defaultAttributes: [],
    suggestedAttributes: [
      "Fabric",
      "Fit",
      "Pattern",
      "Sleeve Length",
      "Neck Type",
      "Occasion",
      "Length",
      "Waist Rise",
    ],
  },
  trousers: {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Waist Size",
    defaultAttributes: [],
    suggestedAttributes: ["Fabric", "Fit", "Waist Rise", "Pattern", "Length", "Care Instructions"],
  },
  "co ord set": {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Size List",
    defaultAttributes: [],
    suggestedAttributes: ["Fabric", "Fit", "Pattern", "Sleeve Length", "Neck Type", "Occasion"],
  },
  footwear: {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Shoe Size (UK/IN)",
    defaultAttributes: [],
    suggestedAttributes: [
      "Upper Material",
      "Sole Material",
      "Closure Type",
      "Toe Shape",
      "Heel Type",
      "Occasion",
    ],
  },
  "footwear & shoes": {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Shoe Size (UK/IN)",
    defaultAttributes: [],
    suggestedAttributes: [
      "Upper Material",
      "Sole Material",
      "Closure Type",
      "Toe Shape",
      "Heel Type",
      "Occasion",
    ],
  },
  electronics: {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Storage", attributeValue: "" },
      { attributeName: "RAM", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Model Name",
      "Battery Capacity",
      "Screen Size",
      "Connectivity",
      "Processor",
      "Warranty",
    ],
  },
  "electronics & gadgets": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Storage", attributeValue: "" },
      { attributeName: "RAM", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Model Name",
      "Battery Capacity",
      "Screen Size",
      "Connectivity",
      "Processor",
      "Warranty",
    ],
  },
  accessories: {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Size",
    defaultAttributes: [],
    suggestedAttributes: ["Material", "Type", "Pattern", "Closure", "Occasion"],
  },
  "bags & luggage": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Capacity", attributeValue: "" },
      { attributeName: "Material", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Type",
      "Compartments",
      "Water Resistance",
      "Closure",
      "Dimensions",
      "Warranty",
    ],
  },
  "bags, wallets & luggage": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Capacity", attributeValue: "" },
      { attributeName: "Material", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Type",
      "Compartments",
      "Water Resistance",
      "Closure",
      "Dimensions",
      "Warranty",
    ],
  },
  "jewelry & watches": {
    hasColors: true,
    colorsLabel: "Color / Finish",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Material", attributeValue: "" },
      { attributeName: "Dial Colour", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Strap Material",
      "Display Type",
      "Water Resistance",
      "Plating",
      "Occasion",
    ],
  },
  "jewellery & watches": {
    hasColors: true,
    colorsLabel: "Color / Finish",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Material", attributeValue: "" },
      { attributeName: "Dial Colour", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Strap Material",
      "Display Type",
      "Water Resistance",
      "Plating",
      "Occasion",
    ],
  },
  "home & kitchen": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Material", attributeValue: "" },
      { attributeName: "Dimensions", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Capacity",
      "Pattern",
      "Thread Count",
      "Care Instructions",
    ],
  },
  "beauty & personal care": {
    hasColors: true,
    colorsLabel: "Shade / Color",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Volume", attributeValue: "" },
      { attributeName: "Skin Type", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Form",
      "Fragrance",
      "Benefits",
      "SPF",
      "Finish",
    ],
  },
  "health & wellness": {
    hasColors: false,
    colorsLabel: "",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Form", attributeValue: "" },
      { attributeName: "Net Quantity", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Flavour",
      "Diet Type",
      "Dosage",
      "Shelf Life",
    ],
  },
  "sports & fitness": {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Size",
    defaultAttributes: [
      { attributeName: "Sport Type", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Material",
      "Weight",
      "Resistance",
      "Skill Level",
    ],
  },
  "sports, fitness & outdoors": {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Size",
    defaultAttributes: [
      { attributeName: "Sport Type", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Material",
      "Weight",
      "Resistance",
      "Skill Level",
    ],
  },
  "toys & games": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Age Group", attributeValue: "" },
      { attributeName: "Material", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Skillset",
      "Battery Operated",
      "Pieces Count",
      "Character",
    ],
  },
  "baby & kids": {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Age / Size",
    defaultAttributes: [
      { attributeName: "Age Group", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Fabric",
      "Material",
      "Pattern",
      "Closure",
      "Safety Standard",
    ],
  },
  "baby & kids care": {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Age / Size",
    defaultAttributes: [
      { attributeName: "Age Group", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Fabric",
      "Material",
      "Pattern",
      "Closure",
      "Safety Standard",
    ],
  },
  "books & stationery": {
    hasColors: false,
    colorsLabel: "",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Format", attributeValue: "" },
      { attributeName: "Language", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Author",
      "Publisher",
      "Number of Pages",
      "Ruling Type",
    ],
  },
  "grocery & gourmet": {
    hasColors: false,
    colorsLabel: "",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Weight", attributeValue: "" },
      { attributeName: "Diet Type", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Flavour",
      "Package Type",
      "Shelf Life",
    ],
  },
  "grocery & gourmet foods": {
    hasColors: false,
    colorsLabel: "",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Weight", attributeValue: "" },
      { attributeName: "Diet Type", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Flavour",
      "Package Type",
      "Shelf Life",
    ],
  },
  "automotive & tools": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Vehicle Compatibility", attributeValue: "" },
      { attributeName: "Material", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Model Year",
      "Part Number",
      "Position",
      "Warranty",
    ],
  },
  "automotive & accessories": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Vehicle Compatibility", attributeValue: "" },
      { attributeName: "Material", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Model Year",
      "Part Number",
      "Position",
      "Warranty",
    ],
  },
  "office products": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Pack Size", attributeValue: "" },
      { attributeName: "Dimensions", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Material",
      "Brand",
      "Ink Color",
    ],
  },
  "office products & supplies": {
    hasColors: true,
    colorsLabel: "Color",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Pack Size", attributeValue: "" },
      { attributeName: "Dimensions", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Material",
      "Brand",
      "Ink Color",
    ],
  },
  "pet supplies": {
    hasColors: false,
    colorsLabel: "",
    hasGender: false,
    genderLabel: "",
    hasSizeList: false,
    sizeLabel: "",
    defaultAttributes: [
      { attributeName: "Pet Type", attributeValue: "" },
      { attributeName: "Life Stage", attributeValue: "" },
    ],
    suggestedAttributes: [
      "Breed Size",
      "Flavour",
      "Net Weight",
      "Material",
    ],
  },
  default: {
    hasColors: true,
    colorsLabel: "Colors",
    hasGender: true,
    genderLabel: "Gender",
    hasSizeList: true,
    sizeLabel: "Size List",
    defaultAttributes: [],
    suggestedAttributes: ["Material", "Model", "Type", "Weight", "Dimensions"],
  },
};

export const getCategoryAttributeConfig = (category?: string): CategoryAttributeConfig => {
  if (!category) return CATEGORY_ATTRIBUTE_CONFIGS.clothing;
  const trimmed = category.trim().toLowerCase();
  if (CATEGORY_ATTRIBUTE_CONFIGS[trimmed]) {
    return CATEGORY_ATTRIBUTE_CONFIGS[trimmed];
  }

  // Normalization matches across marketplace names & variants
  if (
    trimmed.includes("cloth") ||
    trimmed.includes("apparel") ||
    trimmed.includes("trouser") ||
    trimmed.includes("co ord") ||
    trimmed.includes("co-ord") ||
    trimmed.includes("fashion") ||
    trimmed.includes("dress") ||
    trimmed.includes("wear") ||
    trimmed.includes("shirt") ||
    trimmed.includes("top") ||
    trimmed.includes("kurti") ||
    trimmed.includes("kurta") ||
    trimmed.includes("saree") ||
    trimmed.includes("lehenga") ||
    trimmed.includes("jean") ||
    trimmed.includes("pant") ||
    trimmed.includes("jogger") ||
    trimmed.includes("cargo") ||
    trimmed.includes("short") ||
    trimmed.includes("skirt") ||
    trimmed.includes("palazzo") ||
    trimmed.includes("legging") ||
    trimmed.includes("jumpsuit") ||
    trimmed.includes("romper") ||
    trimmed.includes("jacket") ||
    trimmed.includes("hoodie") ||
    trimmed.includes("sweat") ||
    trimmed.includes("cardigan") ||
    trimmed.includes("blazer") ||
    trimmed.includes("coat") ||
    trimmed.includes("ethnic") ||
    trimmed.includes("track")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS.clothing;
  }
  if (
    trimmed.includes("footwear") ||
    trimmed.includes("shoe") ||
    trimmed.includes("sandal") ||
    trimmed.includes("sneaker")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS.footwear;
  }
  if (
    trimmed.includes("electron") ||
    trimmed.includes("mobile") ||
    trimmed.includes("gadget")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS.electronics;
  }
  if (
    trimmed.includes("bag") ||
    trimmed.includes("luggage") ||
    trimmed.includes("backpack") ||
    trimmed.includes("wallet")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS["bags & luggage"];
  }
  if (trimmed.includes("jewel") || trimmed.includes("watch")) {
    return CATEGORY_ATTRIBUTE_CONFIGS["jewelry & watches"];
  }
  if (
    trimmed.includes("beaut") ||
    trimmed.includes("personal care") ||
    trimmed.includes("makeup") ||
    trimmed.includes("skin")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS["beauty & personal care"];
  }
  if (trimmed.includes("home") || trimmed.includes("kitchen")) {
    return CATEGORY_ATTRIBUTE_CONFIGS["home & kitchen"];
  }
  if (
    trimmed.includes("sport") ||
    trimmed.includes("fitness") ||
    trimmed.includes("gym")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS["sports & fitness"];
  }
  if (
    trimmed.includes("baby") ||
    trimmed.includes("kid") ||
    trimmed.includes("infant")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS["baby & kids"];
  }
  if (trimmed.includes("toy") || trimmed.includes("game")) {
    return CATEGORY_ATTRIBUTE_CONFIGS["toys & games"];
  }
  if (
    trimmed.includes("health") ||
    trimmed.includes("wellness") ||
    trimmed.includes("ayurved")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS["health & wellness"];
  }
  if (
    trimmed.includes("grocer") ||
    trimmed.includes("gourmet") ||
    trimmed.includes("food")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS["grocery & gourmet"];
  }
  if (trimmed.includes("book") || trimmed.includes("station")) {
    return CATEGORY_ATTRIBUTE_CONFIGS["books & stationery"];
  }
  if (
    trimmed.includes("auto") ||
    trimmed.includes("car") ||
    trimmed.includes("bike") ||
    trimmed.includes("tool")
  ) {
    return CATEGORY_ATTRIBUTE_CONFIGS["automotive & tools"];
  }
  if (trimmed.includes("pet")) {
    return CATEGORY_ATTRIBUTE_CONFIGS["pet supplies"];
  }
  if (trimmed.includes("office")) {
    return CATEGORY_ATTRIBUTE_CONFIGS["office products"];
  }

  return CATEGORY_ATTRIBUTE_CONFIGS.default;
};

export const getCategorySuggestedAttributes = (category?: string): string[] => {
  const config = getCategoryAttributeConfig(category);
  return config.suggestedAttributes;
};

export const getAttributePlaceholder = (attributeName: string): string => {
  const lower = (attributeName || "").trim().toLowerCase();
  if (lower.includes("storage") || lower.includes("rom")) return "e.g. 64GB, 128GB, 256GB, 512GB, 1TB";
  if (lower.includes("ram") || lower.includes("memory")) return "e.g. 4GB, 6GB, 8GB, 12GB, 16GB";
  if (lower.includes("weight")) return "e.g. 250g, 500g, 1kg, 2kg, 5kg";
  if (lower.includes("flavour") || lower.includes("flavor")) return "e.g. Salted, Chocolate, Vanilla, Masala";
  if (lower.includes("volume") || lower.includes("capacity")) return "e.g. 30ml, 50ml, 100ml, 20L, 30L";
  if (lower.includes("skin type")) return "e.g. All Skin Types, Dry, Oily, Sensitive, Combination";
  if (lower.includes("hair type")) return "e.g. All Hair Types, Frizzy, Damaged, Normal";
  if (lower.includes("diet")) return "e.g. Vegetarian, Non-Vegetarian, Vegan, Gluten-Free";
  if (lower.includes("fabric") || lower.includes("upper material")) return "e.g. 100% Cotton, Rayon, Synthetic Leather, Mesh, Canvas";
  if (lower.includes("material") || lower.includes("metal")) return "e.g. Stainless Steel, Brass, Ceramic, ABS Plastic, Wood";
  if (lower.includes("sole")) return "e.g. Rubber, EVA, TPR, Phylon, Leather";
  if (lower.includes("closure")) return "e.g. Lace-Up, Slip-On, Velcro, Zipper, Buckle";
  if (lower.includes("toe")) return "e.g. Round Toe, Pointed Toe, Square Toe";
  if (lower.includes("heel")) return "e.g. Flat, Block Heel, Wedge, Platform";
  if (lower.includes("fit")) return "e.g. Slim Fit, Regular Fit, Relaxed Fit, Oversized";
  if (lower.includes("pattern")) return "e.g. Solid, Striped, Printed, Checked, Floral";
  if (lower.includes("sleeve")) return "e.g. Full Sleeve, Half Sleeve, Sleeveless, 3/4th Sleeve";
  if (lower.includes("neck") || lower.includes("collar")) return "e.g. Round Neck, Polo Collar, V-Neck, Mandarin Collar";
  if (lower.includes("strap")) return "e.g. Genuine Leather, Stainless Steel Mesh, Silicone";
  if (lower.includes("dial")) return "e.g. Black Dial, Blue Dial, White Dial, Analog, Digital";
  if (lower.includes("water resistance")) return "e.g. 30m / 3 ATM, 50m / 5 ATM, Water Resistant";
  if (lower.includes("format")) return "e.g. Paperback, Hardcover, Spiral Bound";
  if (lower.includes("language")) return "e.g. English, Hindi, Sanskrit";
  if (lower.includes("age")) return "e.g. 0-6 Months, 1-3 Years, 3-6 Years, 8+ Years";
  if (lower.includes("model")) return "e.g. Series X, Pro Max, 2024 Edition";
  if (lower.includes("battery")) return "e.g. 5000 mAh, 4500 mAh, 6000 mAh";
  if (lower.includes("screen")) return "e.g. 6.1 inch, 6.7 inch, 15.6 inch";
  if (lower.includes("connectivity")) return "e.g. 5G, Wi-Fi 6, Bluetooth 5.3, USB-C";
  if (lower.includes("processor")) return "e.g. Snapdragon, Apple A-Series, Intel i5/i7";
  if (lower.includes("warranty")) return "e.g. 1 Year Brand Warranty";
  if (lower.includes("dimension")) return "e.g. 45x30x18 cm, King Size, A4";
  if (lower.includes("pack") || lower.includes("quantity")) return "e.g. Pack of 1, Pack of 5, 60 Capsules";
  if (lower.includes("sport")) return "e.g. Gym & Training, Yoga, Running, Cricket";
  if (lower.includes("vehicle")) return "e.g. Universal, Royal Enfield, Swift, Two-Wheeler";
  if (lower.includes("shelf life")) return "e.g. 6 Months, 12 Months, 24 Months";
  if (lower.includes("spf")) return "e.g. SPF 30, SPF 50 PA+++";
  if (lower.includes("form")) return "e.g. Serum, Cream, Gel, Capsule, Powder, Liquid";
  if (lower.includes("fragrance")) return "e.g. Unscented, Citrus, Floral, Rose, Vanilla";
  return `Enter ${attributeName} value(s), e.g. Cotton, Silk, 128GB...`;
};
