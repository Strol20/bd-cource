import { prisma } from "./db";

async function main() {
  console.log("Пацієнтів:", await prisma.patients.count());
  await prisma.$disconnect();
}

main();