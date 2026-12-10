import { prisma } from "./db.js";

async function main() {
  console.log("Пацієнтів:", await prisma.patients.count());
  await prisma.$disconnect();
}

main();