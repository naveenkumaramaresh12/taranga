import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const TARANGA_CATEGORIES = [
  { name: "Soups", sortOrder: 1, kotStation: "KITCHEN" },
  { name: "Salads", sortOrder: 2, kotStation: "KITCHEN" },
  { name: "Starters & Appetizers", sortOrder: 3, kotStation: "KITCHEN" },
  { name: "Wraps", sortOrder: 4, kotStation: "KITCHEN" },
  { name: "Momos", sortOrder: 5, kotStation: "KITCHEN" },
  { name: "Pastas", sortOrder: 6, kotStation: "KITCHEN" },
  { name: "Toasts", sortOrder: 7, kotStation: "KITCHEN" },
  { name: "Smoothies", sortOrder: 8, kotStation: "BEVERAGE" },
  { name: "Smoothie Bowls", sortOrder: 9, kotStation: "BEVERAGE" },
  { name: "Desserts", sortOrder: 10, kotStation: "KITCHEN" },
  { name: "Hot Beverages", sortOrder: 11, kotStation: "BEVERAGE" },
  { name: "Cold Beverages", sortOrder: 12, kotStation: "BEVERAGE" },
  { name: "Ice Creams", sortOrder: 13, kotStation: "KITCHEN" },
];

export const TARANGA_MENU_ITEMS = [
  // 01. Soups
  { name: "Mushroom Cappuccino Soup", shortCode: "MCS", category: "Soups", price: 149, foodType: "VEG" },
  { name: "Broccoli Almond Soup", shortCode: "BAS", category: "Soups", price: 169, foodType: "VEG" },
  // 01b. Salads
  { name: "Caesar Salad", shortCode: "CSL", category: "Salads", price: 149, foodType: "VEG" },
  { name: "Corn Pineapple Salad", shortCode: "CPS", category: "Salads", price: 159, foodType: "VEG" },
  { name: "Greek Salad", shortCode: "GSL", category: "Salads", price: 169, foodType: "VEG" },
  // 02. Starters & Appetizers
  { name: "Classic Salted Fries", shortCode: "CSF", category: "Starters & Appetizers", price: 149, foodType: "VEG" },
  { name: "Chilly Garlic Pops", shortCode: "CGP", category: "Starters & Appetizers", price: 149, foodType: "VEG" },
  { name: "Aloo Tikki", shortCode: "ATK", category: "Starters & Appetizers", price: 159, foodType: "VEG" },
  { name: "Potato Wedges", shortCode: "PWD", category: "Starters & Appetizers", price: 169, foodType: "VEG" },
  { name: "Peri Peri Fries", shortCode: "PPF", category: "Starters & Appetizers", price: 179, foodType: "VEG" },
  { name: "Loaded Cheese Fries", shortCode: "LCF", category: "Starters & Appetizers", price: 219, foodType: "VEG" },
  { name: "Spanish Cheese Balls", shortCode: "SCB", category: "Starters & Appetizers", price: 229, foodType: "VEG" },
  { name: "Tex Mex Nachos", shortCode: "TMN", category: "Starters & Appetizers", price: 239, foodType: "VEG" },
  // 04. Wraps
  { name: "Veg Wrap", shortCode: "VWR", category: "Wraps", price: 139, foodType: "VEG" },
  { name: "Paneer Wrap", shortCode: "PWR", category: "Wraps", price: 169, foodType: "VEG" },
  // 04b. Momos
  { name: "Veg Kurkure Momos", shortCode: "VKM", category: "Momos", price: 129, foodType: "VEG" },
  { name: "Corn Cheese Momos", shortCode: "CCM", category: "Momos", price: 139, foodType: "VEG" },
  { name: "Paneer Tikka Momos", shortCode: "PTM", category: "Momos", price: 139, foodType: "VEG" },
  // 05. Pastas
  { name: "Aglio e Olio", shortCode: "AEO", category: "Pastas", price: 259, foodType: "VEG" },
  { name: "Penne Alfredo", shortCode: "PAF", category: "Pastas", price: 259, foodType: "VEG" },
  { name: "Penne Arrabbiata", shortCode: "PAR", category: "Pastas", price: 269, foodType: "VEG" },
  { name: "Mac n Cheese", shortCode: "MNC", category: "Pastas", price: 289, foodType: "VEG" },
  { name: "Spaghetti Creamy Mushroom", shortCode: "SCM", category: "Pastas", price: 299, foodType: "VEG" },
  { name: "Indonesian Curry Pasta", shortCode: "ICP", category: "Pastas", price: 319, foodType: "VEG" },
  // 06. Toasts
  { name: "Garlic Bread", shortCode: "GBR", category: "Toasts", price: 149, foodType: "VEG" },
  { name: "Cheese Garlic Bread", shortCode: "CGB", category: "Toasts", price: 179, foodType: "VEG" },
  { name: "Chilli Cheese Toast", shortCode: "CCT", category: "Toasts", price: 199, foodType: "VEG" },
  { name: "Mushroom Bruschetta", shortCode: "MBR", category: "Toasts", price: 219, foodType: "VEG" },
  { name: "Butter Corn Toast", shortCode: "BCT", category: "Toasts", price: 189, foodType: "VEG" },
  // 07. Smoothies
  { name: "Apple Banana Smoothie", shortCode: "ABS", category: "Smoothies", price: 139, foodType: "VEG" },
  { name: "Strawberry Banana Smoothie", shortCode: "SBS", category: "Smoothies", price: 149, foodType: "VEG" },
  // 07b. Smoothie Bowls
  { name: "Apple Banana Bowl", shortCode: "ABB", category: "Smoothie Bowls", price: 189, foodType: "VEG" },
  { name: "Strawberry Smoothie Bowl", shortCode: "SSB", category: "Smoothie Bowls", price: 199, foodType: "VEG" },
  // 08. Desserts
  { name: "Fruit Bowl", shortCode: "FBL", category: "Desserts", price: 109, foodType: "VEG" },
  { name: "Fruit Bowl with Ice Cream", shortCode: "FBI", category: "Desserts", price: 149, foodType: "VEG" },
  { name: "Walnut Fudge Brownie", shortCode: "WFB", category: "Desserts", price: 169, foodType: "VEG" },
  { name: "Dry Fruit Fudge Brownie", shortCode: "DFB", category: "Desserts", price: 189, foodType: "VEG" },
  { name: "Walnut Fudge Brownie with Ice Cream", shortCode: "WBI", category: "Desserts", price: 199, foodType: "VEG" },
  { name: "Dry Fruit Fudge Brownie with Ice Cream", shortCode: "DBI", category: "Desserts", price: 219, foodType: "VEG" },
  // 09. Hot Beverages
  { name: "Tea", shortCode: "TEA", category: "Hot Beverages", price: 30, foodType: "VEG" },
  { name: "Jaggery Tea", shortCode: "JGT", category: "Hot Beverages", price: 35, foodType: "VEG" },
  { name: "Black Coffee", shortCode: "BLC", category: "Hot Beverages", price: 35, foodType: "VEG" },
  { name: "Lime Tea", shortCode: "LMT", category: "Hot Beverages", price: 35, foodType: "VEG" },
  { name: "Coffee", shortCode: "COF", category: "Hot Beverages", price: 40, foodType: "VEG" },
  { name: "Badam Milk (Hot)", shortCode: "BMH", category: "Hot Beverages", price: 40, foodType: "VEG" },
  { name: "Jaggery Coffee", shortCode: "JGC", category: "Hot Beverages", price: 45, foodType: "VEG" },
  { name: "Malgudi Special Coffee", shortCode: "MSC", category: "Hot Beverages", price: 50, foodType: "VEG" },
  // 10. Cold Beverages
  { name: "Badam Milk (Cold)", shortCode: "BMC", category: "Cold Beverages", price: 60, foodType: "VEG" },
  { name: "Virgin Mojito", shortCode: "VMJ", category: "Cold Beverages", price: 129, foodType: "VEG" },
  { name: "Raspberry", shortCode: "RSP", category: "Cold Beverages", price: 139, foodType: "VEG" },
  { name: "Watermelon", shortCode: "WTM", category: "Cold Beverages", price: 139, foodType: "VEG" },
  { name: "Blue Curacao", shortCode: "BLR", category: "Cold Beverages", price: 149, foodType: "VEG" },
  { name: "Cold Coffee", shortCode: "CCF", category: "Cold Beverages", price: 149, foodType: "VEG" },
  // 11. Ice Creams
  { name: "Vanilla Ice Cream", shortCode: "VIC", category: "Ice Creams", price: 89, foodType: "VEG" },
  { name: "Strawberry Ice Cream", shortCode: "SIC", category: "Ice Creams", price: 99, foodType: "VEG" },
  { name: "Belgian Chocolate Ice Cream", shortCode: "BIC", category: "Ice Creams", price: 109, foodType: "VEG" },
  { name: "Irish Coffee Ice Cream", shortCode: "IIC", category: "Ice Creams", price: 109, foodType: "VEG" },
  { name: "Sitaphala Ice Cream", shortCode: "SFC", category: "Ice Creams", price: 109, foodType: "VEG" },
  { name: "Ananas Ice Cream", shortCode: "AIC", category: "Ice Creams", price: 109, foodType: "VEG" },
  { name: "Chikku Almond Ice Cream", shortCode: "CAC", category: "Ice Creams", price: 119, foodType: "VEG" },
];

async function main() {
  console.log("Seeding Taranga Cafe Mysuru POS database...");

  await prisma.cafeSettings.upsert({
    where: { id: 1 },
    update: {
      cafeName: "Taranga Cafe",
      tagline: "Global flavours | Local stories",
    },
    create: {
      id: 1,
      cafeName: "Taranga Cafe",
      tagline: "Global flavours | Local stories",
      address: "Mysuru, Karnataka",
      phone: "+91 98765 43210",
      gstin: "29AABCT1234F1Z5",
      fssai: "11223344556677",
      upiId: "tarangacafe@okaxis",
      receiptFooter: "Thank you for visiting Taranga Cafe! Global flavours | Local stories",
      defaultTaxPercent: 5.0,
      gstMode: "EXCLUSIVE",
      tableCount: 12,
      receiptWidth: "80mm",
      openingCash: 2500.0,
    },
  });

  // Clear old sample menu items & categories to keep exact Taranga Mysuru menu order
  await prisma.menuItem.deleteMany({});
  await prisma.category.deleteMany({});

  const catMap: Record<string, number> = {};
  for (const cat of TARANGA_CATEGORIES) {
    const created = await prisma.category.create({
      data: {
        name: cat.name,
        sortOrder: cat.sortOrder,
        kotStation: cat.kotStation,
        isActive: true,
      },
    });
    catMap[cat.name] = created.id;
  }

  for (const item of TARANGA_MENU_ITEMS) {
    await prisma.menuItem.create({
      data: {
        name: item.name,
        shortCode: item.shortCode,
        categoryId: catMap[item.category],
        price: item.price,
        taxPercent: 5,
        foodType: item.foodType,
        isAvailable: true,
      },
    });
  }

  // Ensure sample inventory items exist
  const inventoryData = [
    { name: "Arabica Coffee Beans", unit: "kg", currentStock: 8.5, lowStockThreshold: 3.0, costPerUnit: 680 },
    { name: "Full Cream Milk", unit: "L", currentStock: 22.0, lowStockThreshold: 10.0, costPerUnit: 64 },
    { name: "Refined Sugar", unit: "kg", currentStock: 12.0, lowStockThreshold: 4.0, costPerUnit: 48 },
    { name: "Paper Cups (250ml)", unit: "pcs", currentStock: 45, lowStockThreshold: 100, costPerUnit: 2.5 },
    { name: "Fresh Malai Paneer", unit: "kg", currentStock: 1.5, lowStockThreshold: 2.0, costPerUnit: 390 },
    { name: "Artisan Sandwich Bread", unit: "pcs", currentStock: 24, lowStockThreshold: 8, costPerUnit: 45 },
    { name: "Frozen French Fries", unit: "kg", currentStock: 6.5, lowStockThreshold: 2.5, costPerUnit: 165 },
    { name: "Walnut Brownie Portions", unit: "pcs", currentStock: 16, lowStockThreshold: 6, costPerUnit: 55 },
  ];

  for (const inv of inventoryData) {
    await prisma.inventoryItem.upsert({
      where: { name: inv.name },
      update: {},
      create: inv,
    });
  }

  console.log(`Seeded ${TARANGA_CATEGORIES.length} categories and ${TARANGA_MENU_ITEMS.length} menu items!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
