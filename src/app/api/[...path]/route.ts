import { ready } from "@/server/db";
import { handle } from "@/server/routes";

async function serve(req: Request): Promise<Response> {
  try {
    await ready();
  } catch (e) {
    console.error("[alpha] database start-up failed:", e);
    return Response.json({ error: "The database is not reachable right now. Please try again shortly." }, { status: 503 });
  }
  return handle(req);
}

export { serve as GET, serve as POST, serve as PUT, serve as DELETE };
