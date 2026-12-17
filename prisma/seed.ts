import "dotenv/config";
import { Prisma, PrismaClient, Role } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { hashPassword } from "better-auth/crypto";
import { BRAND } from "../src/config/brand";

const adapter = new PrismaNeon({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const CATEGORIES = [
  { slug: "condiments-sauces", name: "Condiments & Sauces" },
  { slug: "tomato-products", name: "Tomato Products" },
  { slug: "vinegar-essentials", name: "Vinegar & Cooking Essentials" },
  { slug: "baking-food-colors", name: "Baking & Food Colors" },
  { slug: "syrups-beverages", name: "Syrups & Beverages" },
  { slug: "coffee", name: "Coffee" },
];

const BLOB_BASE = "https://gc1m0amc9g8dxity.public.blob.vercel-storage.com/products";

const PRODUCTS = [
  {
    slug: "ketchup-9g",
    name: "Ketchup 9g",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/ketchup-bottle.webp`,
    size: "9g",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "pcs",
    basePrice: "5.00",
    description:
      "Rich and tangy tomato ketchup made from ripe tomatoes in convenient single-serve 9g sachets, ideal for fast food, restaurants, cafes, and takeaway service.",
  },
  {
    slug: "ketchup-340g",
    name: "Ketchup 340g",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/ketchup-bottle.webp`,
    size: "340g",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "145.00",
    description:
      "Rich and tangy tomato ketchup made from ripe tomatoes, perfect for dipping, burgers, fries, and all your favorite dishes.",
  },
  {
    slug: "ketchup-2kg",
    name: "Ketchup 2kg",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/ketchup-2l.webp`,
    size: "2kg",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "480.00",
    description:
      "Smooth and tangy tomato sauce in a 2kg foodservice pack, perfect for burgers, fries, sandwiches, and snacks. Adds a classic sweet and savory flavor to every bite.",
  },
  {
    slug: "ketchup-5kg",
    name: "Ketchup 5kg",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/ketchup-2l.webp`,
    size: "5kg",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "1100.00",
    description:
      "Premium 5kg bulk tomato ketchup produced by Dachi Manufacturing PLC with rich tomato flavor and quality ingredients, ideal for restaurants, catering, and commercial kitchens.",
  },
  {
    slug: "vinto",
    name: "Vinto",
    brandName: "Vinto",
    categorySlug: "syrups-beverages",
    imageUrl: `${BLOB_BASE}/vinto-cordial.webp`,
    size: "710ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "260.00",
    description:
      "Refreshing, sweet mixed-fruit drink concentrate cordial made from high-quality fruit extracts, perfect for mixing with cold water, soda, or layered fruit juices.",
  },
  {
    slug: "vinegar",
    name: "Vinegar",
    brandName: "Dachi",
    categorySlug: "vinegar-essentials",
    imageUrl: `${BLOB_BASE}/vinegar.webp`,
    size: "500ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "95.00",
    description:
      "Sharp and tangy food vinegar with consistent acidity, perfect for pickling, cooking, dressings, and marinades. Adds flavor and enhances the taste of any dish.",
  },
  {
    slug: "mustard-8-oz",
    name: "Mustard 8 oz",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/mustard.webp`,
    size: "8 oz",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "130.00",
    description:
      "Mustard is a tangy, flavorful condiment made from mustard seeds, adding a sharp kick and rich aroma to sandwiches, sauces, marinades, and a wide variety of dishes.",
  },
  {
    slug: "mustard-14-oz",
    name: "Mustard 14 oz",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/mustard.webp`,
    size: "14 oz",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "195.00",
    description:
      "Premium mustard produced by Dachi Manufacturing PLC with rich flavor and quality ingredients in a 14 oz bottle, ideal for sandwiches, restaurants, fast food, and households.",
  },
  {
    slug: "mustard-2kg",
    name: "Mustard 2kg",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/mustard-bulk.webp`,
    size: "2kg",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "520.00",
    description:
      "Smooth and tangy mustard in a 2kg bulk pack with a sharp, distinctive flavor, perfect for sandwiches, dressings, marinades, and commercial foodservice.",
  },
  {
    slug: "food-color-yellow",
    name: "Food Color Yellow",
    brandName: "Dachi",
    categorySlug: "baking-food-colors",
    imageUrl: `${BLOB_BASE}/food-colors.webp`,
    size: "30ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "65.00",
    description:
      "Vibrant yellow food coloring produced by Dachi Manufacturing PLC, ideal for cakes, desserts, beverages, pastries, and confectionery with safe and consistent coloring quality.",
  },
  {
    slug: "food-color-red",
    name: "Food Color Red",
    brandName: "Dachi",
    categorySlug: "baking-food-colors",
    imageUrl: `${BLOB_BASE}/food-colors.webp`,
    size: "30ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "65.00",
    description:
      "Vibrant red food coloring produced by Dachi Manufacturing PLC, ideal for cakes, desserts, beverages, pastries, and confectionery with safe and consistent coloring quality.",
  },
  {
    slug: "food-color-blue",
    name: "Food Color Blue",
    brandName: "Dachi",
    categorySlug: "baking-food-colors",
    imageUrl: `${BLOB_BASE}/food-colors.webp`,
    size: "30ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "65.00",
    description:
      "Vibrant blue food coloring produced by Dachi Manufacturing PLC, ideal for cakes, desserts, beverages, pastries, and confectionery with safe and consistent coloring quality.",
  },
  {
    slug: "food-color-green",
    name: "Food Color Green",
    brandName: "Dachi",
    categorySlug: "baking-food-colors",
    imageUrl: `${BLOB_BASE}/food-colors.webp`,
    size: "30ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "65.00",
    description:
      "Vibrant green food coloring produced by Dachi Manufacturing PLC, ideal for cakes, desserts, beverages, pastries, and confectionery with safe and consistent coloring quality.",
  },
  {
    slug: "tomato-paste-70-gm",
    name: "Tomato paste 70 gm",
    brandName: "Dachi",
    categorySlug: "tomato-products",
    imageUrl: `${BLOB_BASE}/tomato-paste.webp`,
    size: "70g",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "35.00",
    description:
      "Thick, concentrated tomato paste made from ripe tomatoes cooked and blended for rich flavor and deep red color in a handy 70g tin, ideal for sauces, soups, and stews.",
  },
  {
    slug: "tomato-paste-400-gm",
    name: "Tomato paste 400 gm",
    brandName: "Dachi",
    categorySlug: "tomato-products",
    imageUrl: `${BLOB_BASE}/tomato-paste.webp`,
    size: "400g",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "125.00",
    description:
      "High-quality concentrated tomato paste in a 400g tin made from ripe tomatoes, delivering rich flavor, deep red color, and thick texture for sauces, soups, and cooked dishes.",
  },
  {
    slug: "tomato-paste-850-gm",
    name: "Tomato paste 850 gm",
    brandName: "Dachi",
    categorySlug: "tomato-products",
    imageUrl: `${BLOB_BASE}/tomato-paste.webp`,
    size: "850g",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "245.00",
    description:
      "High-quality concentrated tomato paste in an 850g family and catering tin, made from ripe tomatoes to enhance the taste, color, and texture of sauces, soups, and stews.",
  },
  {
    slug: "apple-cider-vinegar",
    name: "Apple Cider Vinegar",
    brandName: "Dachi",
    categorySlug: "vinegar-essentials",
    imageUrl: `${BLOB_BASE}/apple-cider-vinegar.webp`,
    size: "500ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "180.00",
    description:
      "Natural, tangy vinegar made from fermented apples, perfect for dressings, marinades, and healthy drinks. Adds a zesty flavor and wholesome benefits to meals.",
  },
  {
    slug: "vanilla-essence",
    name: "Vanilla Essence",
    brandName: "Dachi",
    categorySlug: "baking-food-colors",
    imageUrl: `${BLOB_BASE}/vanilla-essence.webp`,
    size: "100ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "140.00",
    description:
      "A natural, aromatic extract with a rich vanilla flavor, perfect for enhancing the taste of cakes, desserts, pastries, and beverages. Adds depth and sweetness to any recipe.",
  },
  {
    slug: "pancake-syrup",
    name: "Pancake Syrup",
    brandName: "Dachi",
    categorySlug: "syrups-beverages",
    imageUrl: `${BLOB_BASE}/pancake-syrup.webp`,
    size: "500ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "230.00",
    description:
      "Sweet and smooth syrup, perfect for pouring over pancakes, waffles, and breakfast treats. Adds rich flavor and delicious sweetness to every bite.",
  },
  {
    slug: "chocolate-syrup",
    name: "Chocolate Syrup",
    brandName: "Dachi",
    categorySlug: "syrups-beverages",
    imageUrl: `${BLOB_BASE}/chocolate-syrup.webp`,
    size: "500ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "250.00",
    description:
      "Smooth and rich chocolate-flavored syrup with rich cocoa flavor and smooth texture, perfect for milkshakes, desserts, pancakes, coffee, and ice cream.",
  },
  {
    slug: "strawberry-syrup",
    name: "Strawberry Syrup",
    brandName: "Dachi",
    categorySlug: "syrups-beverages",
    imageUrl: `${BLOB_BASE}/strawberry-syrup.webp`,
    size: "500ml",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "240.00",
    description:
      "Sweet and fruity syrup made with rich strawberry flavor—perfect for desserts, pancakes, waffles, milkshakes, ice cream, and beverages.",
  },
  {
    slug: "mayonnaise-8-oz",
    name: "Mayonnaise 8 oz",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/mayonnaise.webp`,
    size: "8 oz",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "160.00",
    description:
      "Creamy and smooth regular mayonnaise made from high-quality ingredients with a rich, tangy flavor in an 8 oz jar. Perfect for sandwiches, salads, burgers, and dips.",
  },
  {
    slug: "mayonnaise-16-oz",
    name: "Mayonnaise 16 oz",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/mayonnaise.webp`,
    size: "16 oz",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "285.00",
    description:
      "Creamy and smooth regular mayonnaise made from high-quality ingredients with a rich, tangy flavor in a 16 oz jar. Perfect for sandwiches, salads, burgers, and dips.",
  },
  {
    slug: "mayonnaise-32-oz",
    name: "Mayonnaise 32 oz",
    brandName: "Dachi",
    categorySlug: "condiments-sauces",
    imageUrl: `${BLOB_BASE}/mayonnaise-bulk.webp`,
    size: "32 oz",
    manufacturer: "Dachi Manufacturing PLC",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "PCS",
    basePrice: "510.00",
    description:
      "Smooth and creamy mayonnaise in a 32 oz family and foodservice pack, perfect for sandwiches, salads, dips, and dressings with a rich, refined flavor.",
  },
  {
    slug: "karmachii-coffee",
    name: "Karmachii Coffee",
    brandName: "Karmachii",
    categorySlug: "coffee",
    imageUrl: `${BLOB_BASE}/karmachii-coffee.jpg`,
    size: "1kg",
    manufacturer: "Karmachii Coffee",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "KG",
    basePrice: "950.00",
    description:
      "Single-origin Ethiopian specialty coffee from the Karmachi micro-region in Bench Sheko (Gesha), prized for bright citrus acidity, floral aroma, and sweet tropical fruit notes.",
  },
  {
    slug: "karmachii-coffee-bulk",
    name: "Karmachii Coffee bulk",
    brandName: "Karmachii",
    categorySlug: "coffee",
    imageUrl: `${BLOB_BASE}/karmachii-coffee.jpg`,
    size: "Bulk",
    manufacturer: "Karmachii Coffee",
    countryOfOrigin: "Ethiopia",
    baseUnitName: "KG",
    basePrice: "880.00",
    description:
      "Wholesale bulk Ethiopian specialty coffee from Karmachi (Bench Sheko, Gesha), ideal for cafes, hotels, restaurants, and commercial roasters.",
  },
];

async function cleanDatabase() {
  // Clean all transactional and catalog tables while preserving Users, Sessions, Accounts, Settings, and WH-MAIN
  await prisma.notificationLog.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.expenseType.deleteMany();
  await prisma.salarySlip.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.leaveApplication.deleteMany();
  await prisma.leaveType.deleteMany();
  await prisma.salaryHistory.deleteMany();
  await prisma.employee.deleteMany();

  await prisma.dayClose.deleteMany();
  await prisma.discrepancyRecord.deleteMany();
  await prisma.stockReturnItem.deleteMany();
  await prisma.stockReturn.deleteMany();
  await prisma.stockIssueItem.deleteMany();
  await prisma.stockIssue.deleteMany();
  await prisma.stockRequestItem.deleteMany();
  await prisma.stockRequest.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.locationPing.deleteMany();
  await prisma.fieldDay.deleteMany();
  await prisma.cashRemittance.deleteMany();

  await prisma.customerPaymentAllocation.deleteMany();
  await prisma.customerPayment.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.salesOrderItem.deleteMany();
  await prisma.salesOrder.deleteMany();
  await prisma.customerAddress.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.salesProfile.deleteMany();
  await prisma.route.deleteMany();
  await prisma.territory.deleteMany();

  await prisma.supplierPayment.deleteMany();
  await prisma.supplierInvoice.deleteMany();
  await prisma.goodsReceiptItem.deleteMany();
  await prisma.goodsReceipt.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.supplier.deleteMany();

  await prisma.stockCountLine.deleteMany();
  await prisma.stockCount.deleteMany();
  await prisma.stockTransferItem.deleteMany();
  await prisma.stockTransfer.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.stockBatch.deleteMany();
  await prisma.priceHistory.deleteMany();
  await prisma.warehouseProduct.deleteMany();
  await prisma.productUnit.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();

  await prisma.bankAccount.deleteMany();
  await prisma.taxBracket.deleteMany();
  await prisma.documentSequence.deleteMany();

  // Keep only the single main warehouse
  await prisma.userWarehouse.deleteMany({
    where: { warehouse: { code: { not: "WH-MAIN" } } },
  });
  await prisma.warehouse.deleteMany({
    where: { code: { not: "WH-MAIN" } },
  });
}

async function main() {
  await cleanDatabase();

  await prisma.setting.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      companyName: BRAND.name,
      companyNameAm: BRAND.nameAm,
      tin: "0000000000",
      phone: BRAND.contact.phone,
      email: BRAND.contact.email,
      address: BRAND.contact.address,
      storefrontTagline: BRAND.tagline,
      storefrontTaglineAm: BRAND.taglineAm,
    },
  });

  const whMain = await prisma.warehouse.upsert({
    where: { code: "WH-MAIN" },
    update: {},
    create: {
      code: "WH-MAIN",
      name: "Central Distribution Warehouse",
      kind: "WAREHOUSE",
      region: "Addis Ababa",
      zone: "Akaki Kality",
      isActive: true,
    },
  });

  const DEFAULT_PASSWORD = "Password123!";
  const hashedPassword = await hashPassword(DEFAULT_PASSWORD);
  const DEFAULT_USERS: Array<{
    email: string;
    name: string;
    role: Role;
    phone?: string;
  }> = [
    { email: "superadmin@supply.et", name: "System Admin", role: Role.SYSTEM_ADMIN },
    { email: "admin@supply.et", name: "System Admin", role: Role.ADMIN },
    { email: "accountant@supply.et", name: "Chief Accountant", role: Role.ACCOUNTANT },
    {
      email: "storekeeper@supply.et",
      name: "Warehouse Storekeeper",
      role: Role.STORE_KEEPER,
      phone: "+251911223311",
    },
    {
      email: "sales@supply.et",
      name: "Sales Representative",
      role: Role.SALES,
      phone: "+251911223300",
    },
    {
      email: "customer@supply.et",
      name: "Demo Customer",
      role: Role.CUSTOMER,
      phone: "+251911000001",
    },
  ];

  for (const u of DEFAULT_USERS) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        phone: u.phone,
        role: u.role,
        emailVerified: true,
        isActive: true,
        locale: "en",
        calendarPref: "ETHIOPIAN",
        banned: false,
        banReason: null,
        banExpires: null,
      },
      create: {
        email: u.email,
        name: u.name,
        phone: u.phone,
        role: u.role,
        emailVerified: true,
        isActive: true,
        locale: "en",
        calendarPref: "ETHIOPIAN",
      },
      select: { id: true },
    });

    const existingAccount = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    });
    if (!existingAccount) {
      await prisma.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: hashedPassword,
        },
      });
    } else {
      await prisma.account.update({
        where: { id: existingAccount.id },
        data: { password: hashedPassword },
      });
    }

    if (u.role !== Role.SYSTEM_ADMIN && u.role !== Role.CUSTOMER) {
      await prisma.userWarehouse.upsert({
        where: {
          userId_warehouseId: { userId: user.id, warehouseId: whMain.id },
        },
        update: {},
        create: { userId: user.id, warehouseId: whMain.id },
      });
    }

    if (u.role === Role.CUSTOMER) {
      const customerPhone = u.phone ?? "+251911000001";
      const customer = await prisma.customer.upsert({
        where: { userId: user.id },
        update: {
          businessName: u.name,
          contactPerson: u.name,
          phone: customerPhone,
          email: u.email,
        },
        create: {
          code: "CUS-DEMO-001",
          businessName: u.name,
          contactPerson: u.name,
          phone: customerPhone,
          email: u.email,
          source: "ONLINE",
          userId: user.id,
        },
        select: { id: true },
      });

      const existingAddress = await prisma.customerAddress.findFirst({
        where: { customerId: customer.id },
        select: { id: true },
      });
      if (!existingAddress) {
        await prisma.customerAddress.create({
          data: {
            customerId: customer.id,
            label: "Main Branch",
            recipientName: u.name,
            phone: customerPhone,
            region: "Addis Ababa",
            city: "Addis Ababa",
            subcity: "Bole",
            streetAddress: "Bole Medhanialem, Demo Street",
            isDefault: true,
          },
        });
      }
    }
  }

  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, sortOrder: i + 1, isActive: true },
      create: {
        slug: c.slug,
        name: c.name,
        sortOrder: i + 1,
        isActive: true,
      },
    });
  }

  for (const p of PRODUCTS) {
    const category = await prisma.category.findUnique({ where: { slug: p.categorySlug } });
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        brandName: p.brandName,
        sku: null,
        imageUrl: p.imageUrl,
        categoryId: category?.id ?? null,
        size: p.size,
        manufacturer: p.manufacturer,
        countryOfOrigin: p.countryOfOrigin,
        baseUnitName: p.baseUnitName,
        description: p.description,
        isPublished: true,
        isActive: true,
      },
      create: {
        slug: p.slug,
        name: p.name,
        brandName: p.brandName,
        imageUrl: p.imageUrl,
        categoryId: category?.id ?? null,
        size: p.size,
        manufacturer: p.manufacturer,
        countryOfOrigin: p.countryOfOrigin,
        baseUnitName: p.baseUnitName,
        description: p.description,
        isPublished: true,
        isActive: true,
      },
    });

    await prisma.productImage.create({
      data: { productId: product.id, url: p.imageUrl, sortOrder: 0 },
    });

    await prisma.productUnit.upsert({
      where: { productId_name: { productId: product.id, name: p.baseUnitName } },
      update: { defaultPrice: new Prisma.Decimal(p.basePrice) },
      create: {
        productId: product.id,
        name: p.baseUnitName,
        factor: 1,
        isBase: true,
        defaultPrice: new Prisma.Decimal(p.basePrice),
      },
    });

    await prisma.warehouseProduct.upsert({
      where: { warehouseId_productId: { warehouseId: whMain.id, productId: product.id } },
      update: { isListed: true },
      create: {
        warehouseId: whMain.id,
        productId: product.id,
        reorderLevel: 10,
        isListed: true,
      },
    });
  }

  console.log(`Seed completed: 1 warehouse, ${CATEGORIES.length} categories, ${PRODUCTS.length} products.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
