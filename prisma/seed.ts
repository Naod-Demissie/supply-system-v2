import "dotenv/config";
import { Prisma, PrismaClient, Role } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { hashPassword } from "better-auth/crypto";
import { BRAND } from "../src/config/brand";
import { DEFAULT_ETHIOPIA_TAX_BRACKETS } from "../src/lib/staff/payroll";

const adapter = new PrismaNeon({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const FOOD_CATEGORIES = [
  { slug: "cooking-oils", name: "Cooking Oils & Fats", nameAm: "ዘይት እና ቅቤ" },
  { slug: "grains-flour", name: "Grains, Rice & Flour", nameAm: "እህል እና ዱቄት" },
  { slug: "pasta-noodles", name: "Pasta & Macaroni", nameAm: "ፓስታ እና ማካሮኒ" },
  { slug: "dairy-beverages", name: "Dairy & Beverages", nameAm: "ወተት እና መጠጦች" },
  { slug: "canned-sauces", name: "Canned Goods & Sauces", nameAm: "የታሸጉ ምግቦች" },
];

async function main() {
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

  const existingBank = await prisma.bankAccount.findFirst({
    where: { name: "CBE Main Operating Account" },
  });
  if (!existingBank) {
    await prisma.bankAccount.create({
      data: {
        name: "CBE Main Operating Account",
        bankName: "Commercial Bank of Ethiopia",
        accountNumber: "1000123456789",
        type: "BANK",
        showOnStorefront: true,
      },
    });
  }

  const bracketCount = await prisma.taxBracket.count();
  if (bracketCount === 0) {
    await prisma.taxBracket.createMany({
      data: DEFAULT_ETHIOPIA_TAX_BRACKETS.map((b) => ({
        minAmount: new Prisma.Decimal(b.minAmount),
        maxAmount: b.maxAmount != null ? new Prisma.Decimal(b.maxAmount) : null,
        rate: new Prisma.Decimal(b.rate),
        deduction: new Prisma.Decimal(b.deduction),
      })),
    });
  }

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

  for (let i = 0; i < FOOD_CATEGORIES.length; i++) {
    const c = FOOD_CATEGORIES[i];
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: {
        slug: c.slug,
        name: c.name,
        nameAm: c.nameAm,
        sortOrder: i + 1,
        isActive: true,
      },
    });
  }

  const leaveDefaults = [
    { name: "Annual Leave", shortCode: "AL", color: "#2F6B3F", isPaid: true, annualEntitlementDays: 16 },
    { name: "Sick Leave", shortCode: "SL", color: "#C8372D", isPaid: true, annualEntitlementDays: 15 },
    { name: "Unpaid Leave", shortCode: "UL", color: "#6B7280", isPaid: false, annualEntitlementDays: 30 },
  ];
  for (const lt of leaveDefaults) {
    await prisma.leaveType.upsert({
      where: { name: lt.name },
      update: {},
      create: lt,
    });
  }

  const PRODUCTS = [
    {
      slug: "tena-sunflower-oil-5l",
      name: "Tena Pure Sunflower Oil 5L",
      nameAm: "ጤና ንጹህ የሱፍ ዘይት 5 ሊትር",
      brandName: "Tena",
      categorySlug: "cooking-oils",
      imageUrl: "/assets/products/tena-sunflower-oil-5l.png",
      size: "5L",
      manufacturer: "Addis Modjo Edible Oil Complex",
      countryOfOrigin: "Ethiopia",
      baseUnitName: "Bottle",
      basePrice: "1450.00",
      packUnitName: "Carton (4x5L)",
      packFactor: 4,
      packPrice: "5600.00",
      description: "100% pure refined sunflower cooking oil in a 5-liter food-grade bottle, ideal for restaurants, hotels, and retail.",
      descriptionAm: "ለምግብ ቤቶች፣ ሆቴሎች እና ችርቻሮ ንግድ ተስማሚ የሆነ 100% ንጹህ የሱፍ ዘይት 5 ሊትር።",
    },
    {
      slug: "basmati-rice-25kg",
      name: "Royal Basmati Long Grain Rice 25kg",
      nameAm: "ሮያል ባስማቲ ረጅም ሩዝ 25 ኪ.ግ",
      brandName: "Royal",
      categorySlug: "grains-flour",
      imageUrl: "/assets/products/royal-basmati-rice-25kg.jpg",
      size: "25kg",
      manufacturer: "Royal Foods",
      countryOfOrigin: "India",
      baseUnitName: "Sack",
      basePrice: "3850.00",
      packUnitName: "Quintal (4x25kg)",
      packFactor: 4,
      packPrice: "15200.00",
      description: "Aromatic extra-long grain aged Basmati rice packed in a 25kg woven polypropylene sack.",
      descriptionAm: "ጥራት ያለው ረጅም ባስማቲ ሩዝ በ25 ኪሎ ግራም ጆንያ።",
    },
    {
      slug: "guna-spaghetti-500g",
      name: "Guna Spaghetti 500g",
      nameAm: "ጉና ስፓጌቲ 500 ግራም",
      brandName: "Guna",
      categorySlug: "pasta-noodles",
      imageUrl: "/assets/products/guna-spaghetti-500g.jpg",
      size: "500g",
      manufacturer: "Guna Food Complex",
      countryOfOrigin: "Ethiopia",
      baseUnitName: "Pack",
      basePrice: "78.00",
      packUnitName: "Carton (20x500g)",
      packFactor: 20,
      packPrice: "1500.00",
      description: "Durum wheat semolina spaghetti, 500g retail pack. Available in wholesale cartons of 20 packs.",
      descriptionAm: "ከጥራት ያለው ስንዴ የተዘጋጀ 500 ግራም ስፓጌቲ (በካርቶን 20 ፍሬ)።",
    },
    {
      slug: "nido-milk-powder-2-5kg",
      name: "Nido Full Cream Milk Powder 2.5kg",
      nameAm: "ኒዶ ሙሉ ክሬም የወተት ዱቄት 2.5 ኪ.ግ",
      brandName: "Nestlé Nido",
      categorySlug: "dairy-beverages",
      imageUrl: "/assets/products/nido-milk-powder-2-5kg.jpg",
      size: "2.5kg",
      manufacturer: "Nestlé",
      countryOfOrigin: "Netherlands",
      baseUnitName: "Tin",
      basePrice: "3400.00",
      packUnitName: "Carton (6x2.5kg)",
      packFactor: 6,
      packPrice: "20100.00",
      description: "Fortified instant full cream milk powder in a 2.5kg sealed metal tin.",
      descriptionAm: "በቪታሚን የበለጸገ 2.5 ኪሎ ግራም ኒዶ የወተት ዱቄት።",
    },
    {
      slug: "ambo-water-500ml",
      name: "Ambo Sparkling Mineral Water 500ml",
      nameAm: "አምቦ የማዕድን ውሃ 500 ሚ.ሊ",
      brandName: "Ambo",
      categorySlug: "dairy-beverages",
      imageUrl: "/assets/products/ambo-water-500ml.jpg",
      size: "500ml",
      manufacturer: "Ambo Mineral Water S.C.",
      countryOfOrigin: "Ethiopia",
      baseUnitName: "Bottle",
      basePrice: "25.00",
      packUnitName: "Crate (24x500ml)",
      packFactor: 24,
      packPrice: "560.00",
      description: "Naturally carbonated Ethiopian mineral water from the Ambo highlands, 500ml bottle.",
      descriptionAm: "ተፈጥሯዊ የአምቦ የማዕድን ውሃ 500 ሚ.ሊ (በሳጥን 24 ጠርሙስ)።",
    },
    {
      slug: "salsa-tomato-paste-400g",
      name: "Salsa Concentrated Tomato Paste 400g",
      nameAm: "ሳልሳ የቲማቲም ድልህ 400 ግራም",
      brandName: "Salsa",
      categorySlug: "canned-sauces",
      imageUrl: "/assets/products/salsa-tomato-paste-400g.jpg",
      size: "400g",
      manufacturer: "Upper Awash Agro Industry",
      countryOfOrigin: "Ethiopia",
      baseUnitName: "Tin",
      basePrice: "115.00",
      packUnitName: "Carton (24x400g)",
      packFactor: 24,
      packPrice: "2680.00",
      description: "Double-concentrated rich tomato paste (28-30% Brix) in a 400g easy-open tin.",
      descriptionAm: "ወፍራም የቲማቲም ድልህ 400 ግራም ቆርቆሮ (በካርቶን 24 ፍሬ)።",
    },
    {
      slug: "chefs-choice-palm-oil-20l",
      name: "Chef's Choice Palm Cooking Oil 20L",
      nameAm: "ሼፍስ ቾይስ የምግብ ዘይት 20 ሊትር",
      brandName: "Chef's Choice",
      categorySlug: "cooking-oils",
      imageUrl: "/assets/products/palm-cooking-oil-20l.jpg",
      size: "20L",
      manufacturer: "Wilmar Edible Oils",
      countryOfOrigin: "Malaysia",
      baseUnitName: "Jerrycan",
      basePrice: "4800.00",
      packUnitName: "Pallet (20x20L)",
      packFactor: 20,
      packPrice: "94000.00",
      description: "High-stability refined palm olein cooking oil in a 20-liter heavy-duty jerrycan, built for commercial kitchens and bakeries.",
      descriptionAm: "ለሆቴሎች፣ ዳቦ ቤቶች እና ሬስቶራንቶች ተስማሚ የሆነ 20 ሊትር የምግብ ዘይት።",
    },
    {
      slug: "wheat-flour-50kg",
      name: "Refined White Wheat Flour 50kg",
      nameAm: "ንጹህ ነጭ የስንዴ ዱቄት 50 ኪ.ግ",
      brandName: "kaliti",
      categorySlug: "grains-flour",
      imageUrl: "/assets/products/wheat-flour-50kg.jpg",
      size: "50kg",
      manufacturer: "Kaliti Food S.C.",
      countryOfOrigin: "Ethiopia",
      baseUnitName: "Sack",
      basePrice: "4200.00",
      packUnitName: "Quintal (2x50kg)",
      packFactor: 2,
      packPrice: "8300.00",
      description: "Fine-milled 1st grade white wheat flour in a 50kg sack, ideal for bread, injera blends, and pastry production.",
      descriptionAm: "ለዳቦ እና ኬክ መጋገሪያ የሚሆን አንደኛ ደረጃ ነጭ የስንዴ ዱቄት 50 ኪሎ ግራም።",
    },
    {
      slug: "macaroni-elbow-500g",
      name: "Koka Elbow Macaroni 500g",
      nameAm: "ኮካ ማካሮኒ 500 ግራም",
      brandName: "Koka",
      categorySlug: "pasta-noodles",
      imageUrl: "/assets/products/elbow-macaroni-500g.png",
      size: "500g",
      manufacturer: "Koka Food Complex",
      countryOfOrigin: "Ethiopia",
      baseUnitName: "Pack",
      basePrice: "75.00",
      packUnitName: "Carton (20x500g)",
      packFactor: 20,
      packPrice: "1450.00",
      description: "Firm-cooking durum wheat elbow macaroni in 500g retail packs, packed 20 per wholesale carton.",
      descriptionAm: "ጥራት ያለው 500 ግራም ማካሮኒ (በካርቶን 20 ፍሬ)።",
    },
    {
      slug: "red-kidney-beans-400g",
      name: "Canned Red Kidney Beans 400g",
      nameAm: "የታሸገ ቀይ ቦሎቄ 400 ግራም",
      brandName: "Aba",
      categorySlug: "canned-sauces",
      imageUrl: "/assets/products/red-kidney-beans-400g.jpg",
      size: "400g",
      manufacturer: "Aba Agro Processing",
      countryOfOrigin: "Ethiopia",
      baseUnitName: "Tin",
      basePrice: "95.00",
      packUnitName: "Carton (24x400g)",
      packFactor: 24,
      packPrice: "2200.00",
      description: "Ready-to-serve red kidney beans in brine, 400g tin can, packed 24 tins per carton.",
      descriptionAm: "ለምግብ ዝግጁ የሆነ የታሸገ ቀይ ቦሎቄ 400 ግራም (በካርቶን 24 ፍሬ)።",
    },
  ];

  for (const p of PRODUCTS) {
    const category = await prisma.category.findUnique({ where: { slug: p.categorySlug } });
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        nameAm: p.nameAm,
        brandName: p.brandName,
        sku: null,
        imageUrl: p.imageUrl,
        categoryId: category?.id ?? null,
        size: p.size,
        manufacturer: p.manufacturer,
        countryOfOrigin: p.countryOfOrigin,
        baseUnitName: p.baseUnitName,
        description: p.description,
        descriptionAm: p.descriptionAm,
        isPublished: true,
        isActive: true,
      },
      create: {
        slug: p.slug,
        name: p.name,
        nameAm: p.nameAm,
        brandName: p.brandName,
        imageUrl: p.imageUrl,
        categoryId: category?.id ?? null,
        size: p.size,
        manufacturer: p.manufacturer,
        countryOfOrigin: p.countryOfOrigin,
        baseUnitName: p.baseUnitName,
        description: p.description,
        descriptionAm: p.descriptionAm,
        isPublished: true,
        isActive: true,
      },
    });

    const existingImg = await prisma.productImage.findFirst({ where: { productId: product.id } });
    if (!existingImg) {
      await prisma.productImage.create({
        data: { productId: product.id, url: p.imageUrl, sortOrder: 0 },
      });
    }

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

    await prisma.productUnit.upsert({
      where: { productId_name: { productId: product.id, name: p.packUnitName } },
      update: { defaultPrice: new Prisma.Decimal(p.packPrice), factor: p.packFactor },
      create: {
        productId: product.id,
        name: p.packUnitName,
        factor: p.packFactor,
        isBase: false,
        defaultPrice: new Prisma.Decimal(p.packPrice),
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

  const DEFAULT_PASSWORD = "Password123!";
  const hashedPassword = await hashPassword(DEFAULT_PASSWORD);
  const DEFAULT_USERS: Array<{
    email: string;
    name: string;
    role: Role;
    phone?: string;
    jobTitle?: string;
    basicSalary?: string;
    allowances?: string;
  }> = [
    { email: "superadmin@supply.et", name: "System Admin", role: Role.SYSTEM_ADMIN },
    { email: "admin@supply.et", name: "System Admin", role: Role.ADMIN, jobTitle: "Admin" },
    {
      email: "accountant@supply.et",
      name: "Chief Accountant",
      role: Role.ACCOUNTANT,
      jobTitle: "Accountant",
    },
    {
      email: "storekeeper@supply.et",
      name: "Warehouse Storekeeper",
      role: Role.STORE_KEEPER,
      jobTitle: "Store Keeper",
      phone: "+251911223311",
    },
    {
      email: "sales@supply.et",
      name: "Sales Representative",
      role: Role.SALES,
      phone: "+251911223300",
      jobTitle: "Field Sales Representative",
      basicSalary: "15000.00",
      allowances: "2000.00",
    },
    {
      email: "customer@supply.et",
      name: "Demo Customer",
      role: Role.CUSTOMER,
      phone: "+251911000001",
    },
  ];

  let seedActorId: string | null = null;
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

    if (u.role === Role.SYSTEM_ADMIN) {
      seedActorId = user.id;
    }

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

      if (!seedActorId) {
        throw new Error("The System Admin seed account must be created before staff profiles.");
      }

      const employeeNameParts = u.name.trim().split(/\s+/);
      const employeeNumber =
        u.role === Role.SALES
          ? "EMP-001"
          : `SEED-${u.role.replace(/_/g, "").slice(0, 6)}-${user.id.slice(-6).toUpperCase()}`;
      const employee = await prisma.employee.upsert({
        where: { userId: user.id },
        update: {
          warehouseId: whMain.id,
          employeeNumber,
          firstName: employeeNameParts[0],
          lastName: employeeNameParts.slice(1).join(" ") || employeeNameParts[0],
          phone: u.phone,
          email: u.email,
          jobTitle: u.jobTitle ?? u.role,
          hireDate: new Date("2026-01-01T00:00:00.000Z"),
          isActive: true,
        },
        create: {
          warehouseId: whMain.id,
          userId: user.id,
          employeeNumber,
          firstName: employeeNameParts[0],
          lastName: employeeNameParts.slice(1).join(" ") || employeeNameParts[0],
          phone: u.phone,
          email: u.email,
          jobTitle: u.jobTitle ?? u.role,
          hireDate: new Date("2026-01-01T00:00:00.000Z"),
          isActive: true,
          basicSalary: new Prisma.Decimal(u.basicSalary ?? "0.00"),
          allowances: new Prisma.Decimal(u.allowances ?? "0.00"),
        },
      });

      const existingSalaryHistory = await prisma.salaryHistory.findFirst({
        where: { employeeId: employee.id },
        select: { id: true },
      });
      if (!existingSalaryHistory) {
        await prisma.salaryHistory.create({
          data: {
            employeeId: employee.id,
            effectiveDate: employee.hireDate,
            oldBasicSalary: null,
            newBasicSalary: employee.basicSalary,
            oldAllowances: null,
            newAllowances: employee.allowances,
            changedById: seedActorId,
          },
        });
      }

      if (u.role === Role.SALES) {
        await prisma.salesProfile.upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id },
        });

        const existingVan = await prisma.warehouse.findUnique({
          where: { ownerUserId: user.id },
          select: { id: true },
        });
        if (!existingVan) {
          await prisma.warehouse.create({
            data: {
              code: `VAN-${user.id.slice(-6).toUpperCase()}`,
              name: `Van — ${u.name}`,
              kind: "VAN",
              region: "Addis Ababa",
              ownerUserId: user.id,
              isActive: true,
            },
          });
        }
      }
    }
  }

  // 1. Demo Supplier
  let supplier = await prisma.supplier.findFirst({
    where: { name: "Ethiopian Grain & Food Trading Enterprise" },
  });
  if (!supplier) {
    supplier = await prisma.supplier.create({
      data: {
        name: "Ethiopian Grain & Food Trading Enterprise",
        contactPerson: "Ato Tadesse Kebede",
        phone: "+251911223344",
        email: "info@egfte.gov.et",
        tin: "0012345678",
        address: "Addis Ababa, Arada",
        paymentTermsDays: 30,
        isActive: true,
      },
    });
  }

  // 2. Demo Customer for customer@supply.et
  const customerUser = await prisma.user.findUnique({
    where: { email: "customer@supply.et" },
    select: { id: true },
  });
  if (customerUser) {
    let customer = await prisma.customer.findUnique({
      where: { userId: customerUser.id },
    });
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          code: "CUS-001",
          businessName: "Bole Gourmet Restaurant",
          businessType: "RESTAURANT",
          contactPerson: "Demo Customer",
          phone: "+251911000001",
          email: "customer@supply.et",
          tin: "0012345678",
          source: "ONLINE",
          userId: customerUser.id,
          creditEnabled: true,
          creditLimit: new Prisma.Decimal("50000.00"),
          creditTermsDays: 30,
          balance: new Prisma.Decimal("0.00"),
          lat: 8.998,
          lng: 38.785,
        },
      });
      await prisma.customerAddress.create({
        data: {
          customerId: customer.id,
          label: "Main Restaurant",
          recipientName: "Demo Customer",
          phone: "+251911000001",
          region: "Addis Ababa",
          city: "Addis Ababa",
          subcity: "Bole",
          streetAddress: "Cameroon Street, Next to Edna Mall",
          isDefault: true,
        },
      });
    }
  }

  // 3. Demo Employee for sales@supply.et
  const salesUser = await prisma.user.findUnique({
    where: { email: "sales@supply.et" },
    select: { id: true },
  });
  if (salesUser) {
    let emp = await prisma.employee.findUnique({
      where: { userId: salesUser.id },
    });
    if (!emp) {
      emp = await prisma.employee.create({
        data: {
          userId: salesUser.id,
          warehouseId: whMain.id,
          employeeNumber: "EMP-001",
          firstName: "Abebe",
          lastName: "Kebede",
          jobTitle: "Field Sales Representative",
          phone: "+251911223300",
          email: "sales@supply.et",
          hireDate: new Date("2026-01-01"),
          basicSalary: new Prisma.Decimal("15000.00"),
          allowances: new Prisma.Decimal("2000.00"),
          isActive: true,
        },
      });
    }

    // 4. Active FieldDay for sales rep
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const existingFieldDay = await prisma.fieldDay.findFirst({
      where: { userId: salesUser.id, status: "ACTIVE" },
    });
    if (!existingFieldDay) {
      await prisma.fieldDay.create({
        data: {
          userId: salesUser.id,
          date: today,
          checkInAt: new Date(),
          checkInLat: 9.032,
          checkInLng: 38.742,
          status: "ACTIVE",
        },
      });
    }

    // 5. Demo SalarySlip for testing payslip generation
    const existingSlip = await prisma.salarySlip.findFirst({
      where: { employeeId: emp.id },
    });
    if (!existingSlip) {
      await prisma.salarySlip.create({
        data: {
          employeeId: emp.id,
          periodStart: new Date("2026-10-01"),
          periodEnd: new Date("2026-10-30"),
          basicSalarySnapshot: new Prisma.Decimal("15000.00"),
          allowancesSnapshot: new Prisma.Decimal("2000.00"),
          commission: new Prisma.Decimal("1500.00"),
          grossPay: new Prisma.Decimal("18500.00"),
          payrollDaysBasis: new Prisma.Decimal("30.0"),
          unpaidLeaveDays: new Prisma.Decimal("0.0"),
          absentDays: new Prisma.Decimal("0.0"),
          unpaidDayDeduction: new Prisma.Decimal("0.00"),
          incomeTax: new Prisma.Decimal("4975.00"),
          pensionEmployee: new Prisma.Decimal("1050.00"),
          pensionEmployer: new Prisma.Decimal("1650.00"),
          otherDeductions: new Prisma.Decimal("0.00"),
          netPay: new Prisma.Decimal("12475.00"),
          status: "PAID",
          paidAt: new Date(),
        },
      });
    }
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
