import { Prisma } from "@prisma/client";

export async function upsertCustomerFromOrder(
  tx: Prisma.TransactionClient,
  customerName: string | null,
  customerPhone: string | null,
  grandTotal: number,
  isCompleted: boolean
) {
  const phone = (customerPhone ?? "").trim();
  const name = (customerName ?? "").trim();

  if (!phone) return;

  const existing = await tx.customer.findUnique({ where: { phone } });
  if (existing) {
    await tx.customer.update({
      where: { id: existing.id },
      data: {
        ...(name ? { name } : {}),
        ...(isCompleted
          ? {
              visitCount: { increment: 1 },
              totalSpent: { increment: grandTotal },
              lastVisitAt: new Date(),
            }
          : {}),
      },
    });
  } else {
    await tx.customer.create({
      data: {
        name: name || "Guest",
        phone,
        visitCount: isCompleted ? 1 : 0,
        totalSpent: isCompleted ? grandTotal : 0,
        lastVisitAt: new Date(),
      },
    });
  }
}
