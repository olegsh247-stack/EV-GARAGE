import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { query } from "@/lib/pg";
import { jsonError } from "@/lib/apiError";

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function serializeSnapshot(value: unknown): string | null {
  if (!isJsonObject(value)) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await query<{
      id: string;
      input_snapshot: JsonObject;
      currency_snapshot: JsonObject;
      result_snapshot: JsonObject;
      created_at: Date;
    }>(
      `SELECT id, input_snapshot, currency_snapshot, result_snapshot, created_at
       FROM import_calculations
       ORDER BY created_at DESC
       LIMIT 20`,
    );

    return NextResponse.json({
      calculations: result.rows.map((row) => ({
        id: row.id,
        inputSnapshot: row.input_snapshot,
        currencySnapshot: row.currency_snapshot,
        resultSnapshot: row.result_snapshot,
        createdAt: row.created_at,
      })),
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return jsonError(error, "import-calculator-history");
  }
}

export async function POST(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json() as JsonObject;
    const inputSnapshot = serializeSnapshot(body.inputSnapshot);
    const currencySnapshot = serializeSnapshot(body.currencySnapshot);
    const resultSnapshot = serializeSnapshot(body.resultSnapshot);

    if (!inputSnapshot || !currencySnapshot || !resultSnapshot) {
      return NextResponse.json(
        { error: "inputSnapshot, currencySnapshot and resultSnapshot must be JSON objects" },
        { status: 400 },
      );
    }

    const currencySnapshotObject = body.currencySnapshot as JsonObject;
    const rateSnapshots = isJsonObject(currencySnapshotObject.current) && isJsonObject(currencySnapshotObject.customs)
      ? [currencySnapshotObject.current, currencySnapshotObject.customs]
      : [currencySnapshotObject];
    const validRateSnapshots = rateSnapshots.every((snapshot) => {
      if (!isJsonObject(snapshot)) return false;
      const rates = snapshot.rates;
      if (!isJsonObject(rates)) return false;
      if (
        typeof snapshot.rateDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.rateDate) ||
        typeof snapshot.fetchedAt !== "string" ||
        Number.isNaN(Date.parse(snapshot.fetchedAt))
      ) return false;
      return ["CNY", "USD", "EUR"].every((code) => {
        const rate = rates[code];
        return isJsonObject(rate) && Number.isFinite(rate.rubPerUnit) && Number(rate.rubPerUnit) > 0;
      });
    });
    if (!validRateSnapshots) {
      return NextResponse.json({ error: "currencySnapshot must contain valid CBR rate snapshots" }, { status: 400 });
    }

    const saved = await query<{ id: string; created_at: Date }>(
      `INSERT INTO import_calculations
         (input_snapshot, currency_snapshot, result_snapshot)
       VALUES ($1::jsonb, $2::jsonb, $3::jsonb)
       RETURNING id, created_at`,
      [inputSnapshot, currencySnapshot, resultSnapshot],
    );
    const row = saved.rows[0];

    return NextResponse.json({
      ok: true,
      calculation: { id: row.id, createdAt: row.created_at },
    }, { status: 201 });
  } catch (error) {
    return jsonError(error, "import-calculator-save");
  }
}
