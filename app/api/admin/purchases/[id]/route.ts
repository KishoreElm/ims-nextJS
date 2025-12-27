import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma"; // use your existing prisma export

const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authHeader = request.headers.get("authorization") ?? request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "");
    try { jwt.verify(token, JWT_SECRET); } catch (e) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = params.id;
    const purchase = await prisma.purchase.findUnique({
      where: { id },
      include: {
        item: { select: { id: true, name: true, unitType: true } },
        serialNumbers: { select: { serial: true } },
      },
    });

    if (!purchase) return NextResponse.json({ error: "Purchase not found" }, { status: 404 });

    // Convert serialNumbers relation to a simple array for client
    const serials = purchase.serialNumbers.map((s) => s.serial);

    // Prisma Decimal fields are returned as Decimal objects/strings — normalize to strings
    return NextResponse.json({
      id: purchase.id,
      itemId: purchase.itemId,
      vendor: purchase.vendor,
      billNumber: purchase.billNumber,
      poNumber: purchase.poNumber,
      quantity: String(purchase.quantity),
      unitType: purchase.unitType,
      amount: String(purchase.amount),
      taxRate: purchase.taxRate,
      date: purchase.date.toISOString(),
      createdAt: purchase.createdAt.toISOString(),
      updatedAt: purchase.updatedAt.toISOString(),
      serialNumbers: serials,
      item: purchase.item ?? null,
    });
  } catch (err) {
    console.error("GET /api/admin/purchases/[id] error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authHeader = request.headers.get("authorization") ?? request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "");
    try { jwt.verify(token, JWT_SECRET); } catch (e) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = params.id;
    const body = await request.json();

    // Validate / sanitize allowed fields
    const allowed: any = {};
    if (typeof body.vendor === "string") allowed.vendor = body.vendor;
    if (typeof body.billNumber === "string") allowed.billNumber = body.billNumber;
    if (typeof body.poNumber === "string") allowed.poNumber = body.poNumber;
    if (body.quantity !== undefined) allowed.quantity = body.quantity; // expect numeric/string
    if (typeof body.unitType === "string") allowed.unitType = body.unitType;
    if (body.amount !== undefined) allowed.amount = body.amount;
    if (typeof body.taxRate === "number" || typeof body.taxRate === "string") allowed.taxRate = Number(body.taxRate);
    if (body.itemId) allowed.itemId = body.itemId;
    if (body.date) {
      allowed.date = new Date(body.date);
    }

    // serialNumbers expected as string[]
    const serialNumbers: string[] = Array.isArray(body.serialNumbers) ? body.serialNumbers.map((s:any) => String(s).trim()).filter(Boolean) : [];

    // Use transaction: update purchase, replace serials
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.purchase.update({
        where: { id },
        data: {
          ...allowed,
          // ensure amount/quantity are stored as Decimal: Prisma accepts string or number for Decimal
        },
      });

      // Replace serial numbers — delete old then create new
      await tx.purchaseSerialNumber.deleteMany({ where: { purchaseId: id } });
      if (serialNumbers.length > 0) {
        const createManyData = serialNumbers.map((s) => ({ purchaseId: id, serial: s }));
        await tx.purchaseSerialNumber.createMany({ data: createManyData });
      }

      return u;
    });

    // Return updated purchase (normalize decimals & date)
    const result = await prisma.purchase.findUnique({
      where: { id: updated.id },
      include: {
        serialNumbers: { select: { serial: true } },
        item: { select: { id: true, name: true, unitType: true } },
      },
    });

    return NextResponse.json({
      ...result,
      quantity: String(result?.quantity ?? ""),
      amount: String(result?.amount ?? ""),
      date: result?.date.toISOString(),
      serialNumbers: result?.serialNumbers.map((s) => s.serial) ?? [],
    });
  } catch (err: any) {
    console.error("PATCH /api/admin/purchases/[id] error:", err);
    // Prisma not found
    if (err?.code === "P2025") {
      return NextResponse.json({ error: "Purchase not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Update failed", details: String(err) }, { status: 500 });
  }
}
