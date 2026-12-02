import { connection } from "next/server";
import { getLaptopTakeoutSnapshot } from "@/lib/server/prod-laptop-takeout";

export async function GET() {
  await connection();
  if (process.env.IW_DATA_SOURCE !== "prod") {
    return Response.json({ error: "Nguồn dữ liệu production chưa được bật." }, { status: 404 });
  }
  try {
    return Response.json(await getLaptopTakeoutSnapshot(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Không tải được dữ liệu Take-out Laptop. Vui lòng thử lại." }, { status: 500 });
  }
}
