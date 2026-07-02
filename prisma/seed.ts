import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// 18 อำเภอจังหวัดกาฬสินธุ์
const DISTRICTS = [
  "เมืองกาฬสินธุ์", "นามน", "กมลาไสย", "ร่องคำ", "กุฉินารายณ์",
  "เขาวง", "ยางตลาด", "ห้วยเม็ก", "สหัสขันธ์", "คำม่วง",
  "ท่าคันโท", "หนองกุงศรี", "สมเด็จ", "ห้วยผึ้ง", "สามชัย",
  "นาคู", "ดอนจาน", "ฆ้องชัย",
];

// หมวดหมู่สินค้า OTOP (iconName = lucide-react)
const CATEGORIES = [
  { name: "อาหารและของกิน", slug: "food", iconName: "UtensilsCrossed" },
  { name: "เครื่องดื่ม", slug: "beverage", iconName: "CupSoda" },
  { name: "ผ้าและเครื่องแต่งกาย", slug: "textile", iconName: "Shirt" },
  { name: "ของใช้และของตกแต่ง", slug: "decor", iconName: "Home" },
  { name: "สมุนไพรที่ไม่ใช่อาหาร", slug: "herb", iconName: "Leaf" },
  { name: "เครื่องประดับและหัตถกรรม", slug: "craft", iconName: "Gem" },
  { name: "ความงามและสุขภาพ", slug: "beauty", iconName: "Sparkles" },
  { name: "สินค้าเกษตร", slug: "agriculture", iconName: "Wheat" },
];

function slugify(s: string) {
  return s.replace(/\s+/g, "-").toLowerCase();
}

async function main() {
  console.log("🌱 เริ่ม seed ข้อมูล...");

  // --- โซน/อำเภอ ---
  for (let i = 0; i < DISTRICTS.length; i++) {
    const name = DISTRICTS[i];
    await prisma.zone.upsert({
      where: { name },
      update: { sortOrder: i },
      create: { name, slug: `zone-${i + 1}`, sortOrder: i },
    });
  }
  console.log(`✓ โซน ${DISTRICTS.length} อำเภอ`);

  // --- หมวดหมู่ ---
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, iconName: c.iconName, sortOrder: i },
      create: { ...c, sortOrder: i },
    });
  }
  console.log(`✓ หมวดหมู่ ${CATEGORIES.length} หมวด`);

  // --- ผู้ดูแลระบบ ---
  const adminPass = await bcrypt.hash("admin1234", 10);
  await prisma.user.upsert({
    where: { phone: "0800000000" },
    update: {},
    create: {
      phone: "0800000000",
      name: "ผู้ดูแลระบบ OHK",
      role: "ADMIN",
      passwordHash: adminPass,
      phoneVerified: new Date(),
    },
  });
  console.log("✓ แอดมิน — phone: 0800000000 / pass: admin1234");

  // --- ร้านตัวอย่าง + สินค้า ---
  const muangZone = await prisma.zone.findUniqueOrThrow({ where: { name: "เมืองกาฬสินธุ์" } });
  const foodCat = await prisma.category.findUniqueOrThrow({ where: { slug: "food" } });

  const sellerPass = await bcrypt.hash("seller1234", 10);
  const seller = await prisma.user.upsert({
    where: { phone: "0811111111" },
    update: {},
    create: {
      phone: "0811111111",
      name: "แม่ทองคำ",
      role: "SELLER",
      passwordHash: sellerPass,
      phoneVerified: new Date(),
    },
  });

  const shop = await prisma.shop.upsert({
    where: { ownerId: seller.id },
    update: {},
    create: {
      ownerId: seller.id,
      name: "ร้านแม่ทองคำ OTOP",
      slug: "mae-thongkham",
      description: "ของกินพื้นเมืองกาฬสินธุ์ ทำสด ส่งตรงจากครัว",
      zoneId: muangZone.id,
      status: "APPROVED",
      isOtopCertified: true,
    },
  });

  const sampleProducts = [
    { name: "ข้าวเหนียวเขาวง 5 กก.", price: 18000, stock: 100 },
    { name: "แหนมเนือง สูตรโบราณ", price: 12000, stock: 100 },
    { name: "น้ำพริกปลาร้าทรงเครื่อง", price: 6500, stock: 100 },
  ];
  for (const p of sampleProducts) {
    await prisma.product.upsert({
      where: { slug: slugify(p.name) },
      update: { stock: p.stock },
      create: {
        shopId: shop.id,
        categoryId: foodCat.id,
        name: p.name,
        slug: slugify(p.name),
        description: `${p.name} — สินค้า OTOP คุณภาพจากร้านแม่ทองคำ`,
        status: "ACTIVE",
        basePrice: p.price,
        stock: p.stock,
      },
    });
  }
  console.log(`✓ ร้านตัวอย่าง + สินค้า ${sampleProducts.length} รายการ`);

  // --- กระเป๋าเงินร้าน ---
  await prisma.wallet.upsert({
    where: { shopId: shop.id },
    update: {},
    create: { shopId: shop.id },
  });

  console.log("🎉 seed เสร็จสมบูรณ์");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
